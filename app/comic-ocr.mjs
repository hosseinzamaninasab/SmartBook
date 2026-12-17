const englishToken = /^[^\p{L}\p{N}]*([A-Za-z]+(?:[’'-][A-Za-z]+)*|[0-9]+)[^\p{L}\p{N}]*$/u;

export function comicWords(words, width, height, region = false) {
  const maxHeight = Math.min(width, height) * (region ? .85 : .12);
  const candidates = words.flatMap(word => {
    const {text, bbox: {x0,y0,x1,y1}, confidence} = word;
    const token = text.trim().match(englishToken)?.[1];
    if (!token || confidence < 65) return [];
    const w = x1-x0, h = y1-y0;
    const size = token.replace(/[’'-]/gu, '').length;
    if (w <= 0 || h <= 0 || h > maxHeight || w > width * .88 || w > h * size * 1.65) return [];
    return [{word, size}];
  });
  const supported = candidates.length >= 2 && candidates.some(({size}) => size >= 3);
  return candidates.filter(({word, size}) =>
    supported || (region || size >= 3) && word.confidence >= 82).map(({word}) => word);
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

export function joinComicParagraphs(groups) {
  const joined = [];
  let previous;
  for (const group of groups) {
    const {words} = group;
    const left = Math.min(...words.map(word => word[1]));
    const right = Math.max(...words.map(word => word[1] + word[3]));
    const top = Math.min(...words.map(word => word[2]));
    const bottom = Math.max(...words.map(word => word[2] + word[4]));
    const heights = words.map(word => word[4]).sort((a,b) => a-b);
    const lineHeight = heights[Math.floor(heights.length / 2)];
    const gap = previous ? top - previous.bottom : Infinity;
    const commonWidth = previous ? Math.min(right, previous.right) - Math.max(left, previous.left) : 0;
    if (previous && gap >= -lineHeight * .15 && gap <= lineHeight * .65 &&
        commonWidth > .55 * Math.min(right-left, previous.right-previous.left) &&
        lineHeight >= previous.lineHeight * .65 && lineHeight <= previous.lineHeight * 1.55) {
      joined.at(-1).words.push(...words);
    } else {
      joined.push({...group, words:[...words]});
    }
    previous = {left,right,bottom,lineHeight};
  }
  return joined;
}
