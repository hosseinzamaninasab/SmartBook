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

export function mergeComicRegions(previous, detected) {
  if (!previous.length) return detected;
  // Shared text appears in both scans when it crosses a tile boundary.
  return previous.concat(detected.flatMap(group => {
    const words = group.words.filter(word => !previous.some(old => old.words.some(prior => samePosition(prior,word))));
    return words.length ? [{...group, words}] : [];
  }));
}
