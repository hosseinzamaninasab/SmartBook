export const languages = Object.freeze({de: 'deu', en: 'eng', ja: 'jpn', ru: 'rus'});
export const bookLanguage = code => Object.hasOwn(languages, code) ? code : 'de';
export const joinTokens = (tokens, language) => tokens.join(language === 'ja' ? '' : ' ');

export function japaneseWords(boxes) {
  if (typeof Intl.Segmenter !== 'function') return boxes;
  const text = boxes.map(box => box[0]).join('');
  let cursor = 0, offset = 0;
  return Array.from(new Intl.Segmenter('ja', {granularity: 'word'}).segment(text), ({segment, index}) => {
    const end = index + segment.length, parts = [];
    while (cursor < boxes.length && offset < end) {
      const [word, x, y, w, h, confidence] = boxes[cursor];
      const next = offset + word.length;
      const left = Math.max(0, index - offset) / word.length;
      const right = Math.min(1, (end - offset) / word.length);
      parts.push([x + w * left, y, x + w * right, y + h, confidence]);
      if (next > end) break;
      offset = next;
      cursor++;
    }
    const x = Math.min(...parts.map(p => p[0])), y = Math.min(...parts.map(p => p[1]));
    return [segment, x, y, Math.max(...parts.map(p => p[2])) - x,
      Math.max(...parts.map(p => p[3])) - y, Math.min(...parts.map(p => p[4]))];
  });
}
