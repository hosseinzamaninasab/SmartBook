const englishToken = /^[^\p{L}\p{N}]*([A-Za-z]+(?:[’'-][A-Za-z]+)*|[0-9]+)[^\p{L}\p{N}]*$/u;

export function comicWords(words, width, height, region = false, anchoredLine = false, tentative = false) {
  const maxHeight = Math.min(width, height) * (region ? .85 : .12);
  const candidates = words.flatMap(word => {
    const {text, bbox: {x0,y0,x1,y1}, confidence} = word;
    const token = text.trim().match(englishToken)?.[1];
    if (!token || confidence < (tentative && anchoredLine ? 48 : 65)) return [];
    const w = x1-x0, h = y1-y0;
    const size = token.replace(/[’'-]/gu, '').length;
    if (w <= 0 || h <= 0 || h > maxHeight || w > width * .88 || w > h * size * 1.65) return [];
    return [{word, size}];
  });
  const supported = candidates.length >= 2 && candidates.some(({size}) => size >= 3);
  return candidates.filter(({word, size}) =>
    supported || (anchoredLine && word.confidence >= (tentative ? 48 : 72)) ||
    (region || size >= 3) && word.confidence >= 82).map(({word}) => word);
}

export function boostComicContrast(context, width, height) {
  const pixels = context.getImageData(0, 0, width, height);
  for (let i=0; i<pixels.data.length; i+=4) {
    const luma = .299 * pixels.data[i] + .587 * pixels.data[i+1] + .114 * pixels.data[i+2];
    const value = luma > 145 ? 255 : 0;
    pixels.data[i] = pixels.data[i+1] = pixels.data[i+2] = value;
  }
  context.putImageData(pixels, 0, 0);
}

export function comicTextScore(groups) {
  return groups.flatMap(group => group.words).reduce((score, word) => score + word[5], 0);
}

function splitComicRows(groups, aspect) {
  return groups.flatMap(group=>{
    const rows=[];
    for (const word of [...group.words].sort((a,b)=>a[2]-b[2]||a[1]-b[1])) {
      const cy=word[2]+word[4]/2;
      const row=rows.find(r=>Math.abs(r.cy-cy)<Math.max(r.h,word[4])*.42);
      if(row) row.words.push(word);
      else rows.push({cy,h:word[4],words:[word]});
    }
    return rows.flatMap(row=>{
      const chunks=[];let run=[];
      for(const word of row.words.sort((a,b)=>a[1]-b[1])){
        const previous=run.at(-1);
        // PSM 6 can return two bubbles on the same line. Whitespace wider
        // than a few printed glyphs is not part of a continuous speech line.
        if(previous && word[1]-previous[1]-previous[3]>Math.max(previous[4],word[4],row.h)*aspect*2.6){
          chunks.push({...group,words:run});run=[];
        }
        run.push(word);
      }
      if(run.length)chunks.push({...group,words:run});
      return chunks;
    });
  });
}

export function joinComicParagraphs(groups, aspect=1) {
  // Compare edge rows, not the extent of a whole multi-line paragraph.
  // A shorter line may be centred over the next one, and two independent
  // bubbles can share a y coordinate without belonging to the same block.
  const edges = words => {
    const top = Math.min(...words.map(word => word[2]));
    const bottom = Math.max(...words.map(word => word[2]+word[4]));
    const edge = upper => {
      const at = words.filter(word => upper
        ? word[2]-top<=word[4]*.45
        : bottom-word[2]-word[4]<=word[4]*.45);
      const left=Math.min(...at.map(word=>word[1])), right=Math.max(...at.map(word=>word[1]+word[3]));
      const heights=at.map(word=>word[4]).sort((a,b)=>a-b);
      return {left,right,top:Math.min(...at.map(word=>word[2])),
        bottom:Math.max(...at.map(word=>word[2]+word[4])),lineHeight:heights[Math.floor(heights.length/2)]};
    };
    return {first:edge(true),last:edge(false)};
  };
  const joined=[];
  const ordered=splitComicRows(groups,aspect).filter(g=>g.words.length).map(group=>({group,...edges(group.words)}))
    .sort((a,b)=>a.first.top-b.first.top || a.first.left-b.first.left);
  for (const {group,first,last} of ordered) {
    let closest, score=Infinity;
    for (const candidate of joined) {
      const previous=candidate.last;
      const gap=first.top-previous.bottom;
      const h=Math.max(first.lineHeight,previous.lineHeight);
      if(gap<-.15*Math.min(first.lineHeight,previous.lineHeight) || gap>.95*h ||
        first.lineHeight<previous.lineHeight*.65 || first.lineHeight>previous.lineHeight*1.55) continue;
      const w=first.right-first.left,pw=previous.right-previous.left;
      const common=Math.min(first.right,previous.right)-Math.max(first.left,previous.left);
      const center=Math.abs((first.left+first.right-previous.left-previous.right)/2);
      const centeredShort=Math.min(w,pw)<Math.max(w,pw)*.65 &&
        common>=Math.min(w,pw)*.8 && center<=Math.max(w,pw)*.18;
      const strongAlignment=common>=Math.min(w,pw)*.8 && center<=Math.max(w,pw)*.15;
      if(common<=Math.min(w,pw)*.55 || gap>h*(centeredShort?.95:strongAlignment?.83:.65)) continue;
      const distance=gap/h+center/Math.max(w,pw)*.5;
      if(distance<score){closest=candidate;score=distance;}
    }
    if(closest){closest.group.words.push(...group.words);closest.last=last;}
    else joined.push({group:{...group,words:[...group.words]},last});
  }
  return joined.map(row=>row.group);
}

export function comicPageRegions(width, height) {
  const ratio = height / width;
  if (ratio <= 2.2) return [undefined];
  const count = Math.min(128, Math.ceil(ratio / 1.65));
  const step = 1 / count, overlap = step * .12;
  return Array.from({length:count}, (_, index) => {
    const y = Math.max(0, index * step - overlap);
    const bottom = Math.min(1, (index + 1) * step + overlap);
    return {x:0, y, w:1, h:bottom-y};
  });
}

export function comicDetailRegion(groups) {
  if (groups.length !== 1) return null;
  const {words} = groups[0];
  if (words.length < 2 || words.length > 6 || words.some(word => word[5] < 80)) return null;
  const left = Math.min(...words.map(word => word[1]));
  const top = Math.min(...words.map(word => word[2]));
  const right = Math.max(...words.map(word => word[1] + word[3]));
  const bottom = Math.max(...words.map(word => word[2] + word[4]));
  const lineHeight = bottom - top;
  if (lineHeight <= 0 || lineHeight > .07) return null;
  const x = Math.max(0, left - (right - left) * .1);
  const y = Math.max(0, top - lineHeight * 2.25);
  return {x, y, w:Math.min(1, right + (right-left)*.1)-x, h:Math.min(1, bottom+lineHeight*.65)-y};
}

function samePosition(a, b) {
  const width = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]);
  const height = Math.min(a[2] + a[4], b[2] + b[4]) - Math.max(a[2], b[2]);
  return width >= .6 * Math.max(a[3], b[3]) && height >= .6 * Math.max(a[4], b[4]);
}

export function sameComicWord(a, b) {
  const normalize = word => word[0].replace(/[^a-z0-9]/gi, '').toLowerCase();
  return samePosition(a,b) && normalize(a) === normalize(b);
}

// Some clean, narrow contractions receive surprisingly low Tesseract scores
// (especially with italic raster fonts). Rescue only a short line supported by
// the independent ink-row detector, and only when two recognition passes
// agree on the *same* text and location. Keep the measured confidence.
export function recoverShortLine(passes) {
  const candidates=passes.flatMap((groups,pass)=>groups.flatMap(g=>g.words.map(word=>({word,pass}))));
  const normalize=word=>word[0].normalize('NFC').replace(/[’‘]/gu,"'").toLowerCase();
  const best=candidates.filter(({word,pass})=>{
    if(word[5]<60 || word[0].replace(/[^a-z0-9]/gi,'').length>4)return false;
    return candidates.some(other=>other.pass!==pass && other.word[5]>=48 &&
      normalize(word)===normalize(other.word) && samePosition(word,other.word));
  }).sort((a,b)=>b.word[5]-a.word[5]);
  const words=[];
  for(const {word} of best)if(!words.some(old=>samePosition(old,word)))words.push(word);
  words.sort((a,b)=>a[1]-b[1]);
  return words.length?[{kind:'paragraph',words}]:[];
}

export function mergeComicRegions(previous, detected) {
  if (!previous.length) return detected;
  // Shared text appears in both scans when it crosses a tile boundary.
  return previous.concat(detected.flatMap(group => {
    const words = group.words.filter(word => !previous.some(old => old.words.some(prior => samePosition(prior,word))));
    return words.length ? [{...group, words}] : [];
  }));
}
