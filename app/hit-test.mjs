export function selectableWord(word, language, method) {
  const [text,,,width,,confidence] = word;
  if (!/[\p{L}\p{N}]/u.test(text)) return false;
  return language !== 'en' || method !== 'eng-ocr' || (confidence >= 75 && (text.length > 3 || width <= .24));
}

export function nearestWord(data, point, language, radius) {
  let nearest, limit = radius;
  data?.groups.forEach((group, g) => group.words.forEach((word, w) => {
    if (!selectableWord(word, language, data.method)) return;
    const [,left,top,width,height,,extra = []] = word;
    for (const [x,y,boxWidth,boxHeight] of [[left,top,width,height], ...extra]) {
      const dx = Math.max(x-point.x, 0, point.x-x-boxWidth) * point.width;
      const dy = Math.max(y-point.y, 0, point.y-y-boxHeight) * point.height;
      const distance = Math.hypot(dx,dy);
      if (distance < limit) {
        nearest = {g,w};
        limit = distance;
      }
    }
  }));
  return nearest;
}

export function scanAround(point, vertical) {
  const w = Math.min(1, (vertical ? 115 : 210) / point.width);
  const h = Math.min(1, (vertical ? 205 : 130) / point.height);
  const x = Math.max(0, Math.min(1-w, point.x-w/2));
  const y = Math.max(0, Math.min(1-h, point.y-h/2));
  return {x,y,w,h};
}
