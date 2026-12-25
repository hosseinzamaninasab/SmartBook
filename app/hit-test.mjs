export function selectableWord(word, language, method) {
  const [text,,,width,,confidence] = word;
  if (!/[\p{L}\p{N}]/u.test(text)) return false;
  return language !== 'en' || method !== 'eng-ocr' || (confidence >= 75 && (text.length > 3 || width <= .24));
}

export function nearestWord(data, point, language, radius) {
  let nearest, best = Infinity;
  const zoom = point.scale || 1;
  data?.groups.forEach((group, g) => group.words.forEach((word, w) => {
    if (!selectableWord(word, language, data.method)) return;
    const [,left,top,width,height,confidence,extra = []] = word;
    for (const [x,y,bw,bh] of [[left,top,width,height], ...extra]) {
      if (!(bw > 0 && bh > 0)) continue;
      const cx = Math.abs(point.x - x - bw/2), cy = Math.abs(point.y - y - bh/2);
      const dx = Math.max(0,cx-bw/2)*point.width*zoom;
      const dy = Math.max(0,cy-bh/2)*point.height*zoom;
      const vertical = language === 'ja-vertical';
      // A gap along the line is safer than jumping to the next row or column.
      const across = vertical ? dx : dy;
      const lineSize = (vertical ? bw*point.width : bh*point.height)*zoom;
      if (across > Math.max(2,lineSize*.35) || Math.hypot(dx,dy) > radius) continue;
      const distance = Math.hypot(vertical ? dy : dx,across*1.6);
      // Exact hits outrank near misses. Break overlaps by fit, then confidence.
      const score = (distance>1e-6 ? 10+distance : 0) +
        Math.min(1,Math.hypot(cx/bw,cy/bh)) + (100-(confidence ?? 80))*.003 +
        .08*Math.log1p(bw*bh*point.width*point.height);
      if (score < best) { nearest = {g,w}; best = score; }
    }
  }));
  return nearest;
}

export function scanAround(point, vertical, comic=false) {
  // A speech bubble can span half the image; don't cut long words at a tap.
  const w = Math.min(1, (vertical ? 115 : comic ? Math.max(360,point.width*.62) : 210) / point.width);
  const h = Math.min(1, (vertical ? 205 : comic ? Math.max(220,point.width*.32) : 130) / point.height);
  const x = Math.max(0, Math.min(1-w, point.x-w/2));
  const y = Math.max(0, Math.min(1-h, point.y-h/2));
  return {x,y,w,h};
}

// Keep corrections inside a single reading block, even on multi-panel pages.
export function adjacentWord(data, selected, language, step) {
  if (!selected || selected.mode !== 'word' || Math.abs(step)!==1) return;
  const words = data?.groups[selected.g]?.words;
  if (!words) return;
  for (let i=selected.w+step; i>=0 && i<words.length; i+=step) {
    if (selectableWord(words[i],language,data.method)) return {g:selected.g,w:i};
  }
}
