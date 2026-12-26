export const languages = Object.freeze({fr:'fra', ar:'ara', fa:'fas', de: 'deu', en: 'eng', 'en-comic': 'eng', ja: 'jpn', ru: 'rus', 'ja-vertical': 'jpn_vert', ko:'kor', zh:'chi_sim', 'zh-trad':'chi_tra'});
export const bookOcr = code => Object.hasOwn(languages, code) ? code : 'de';
export const bookLanguage = code => code === 'ja-vertical' ? 'ja' : code==='zh-trad'?'zh': code === 'en-comic' ? 'en' : bookOcr(code);
export const joinTokens = (tokens, language) => tokens.join(['ja','zh'].includes(language) ? '' : ' ');

export function japaneseWords(boxes, vertical = false, locale='ja') {
  return segmentJapanese([boxes], vertical,locale);
}

function segmentJapanese(lines, vertical, locale='ja') {
  const boxes = lines.flatMap((line, column) => line.map(box => [box, column]));
  if (typeof Intl.Segmenter !== 'function') return boxes.map(([box]) => box);
  const text = boxes.map(([box]) => box[0]).join('');
  let cursor = 0, offset = 0;
  return Array.from(new Intl.Segmenter(locale, {granularity: 'word'}).segment(text), ({segment, index}) => {
    const end = index + segment.length, byColumn = new Map();
    let confidence = 100;
    while (cursor < boxes.length && offset < end) {
      const [[word, x, y, w, h, score], column] = boxes[cursor];
      const next = offset + word.length;
      const start = Math.max(0, index - offset) / word.length;
      const finish = Math.min(1, (end - offset) / word.length);
      const part = vertical ? [x, y + h * start, x + w, y + h * finish]
        : [x + w * start, y, x + w * finish, y + h];
      const bounds = byColumn.get(column);
      byColumn.set(column, bounds ? union([bounds, part]) : part);
      confidence = Math.min(confidence, score);
      if (next > end) break;
      offset = next;
      cursor++;
    }
    const parts = [...byColumn.values()];
    // The primary box is the first fragment; the others share the same logical word.
    return [segment, ...rectangle(parts[0]), confidence,
      ...(parts.length > 1 ? [parts.slice(1).map(rectangle)] : [])];
  });
}

function union(boxes) {
  return [Math.min(...boxes.map(b => b[0])), Math.min(...boxes.map(b => b[1])),
    Math.max(...boxes.map(b => b[2])), Math.max(...boxes.map(b => b[3]))];
}

function rectangle([left, top, right, bottom]) {
  return [left, top, right - left, bottom - top];
}

export function verticalJapaneseGroups(lines) {
  const columns = lines.flatMap(line => {
    if (!line.length) return [];
    const words = [...line].sort((a,b) => a[2] - b[2]);
    const heights = words.map(word => word[4] / [...word[0]].length).sort((a,b) => a-b);
    const maxGap = heights[Math.floor(heights.length / 2)] * 2.5;
    const sections = [];
    let previous;
    for (const word of words) {
      if (!previous || word[2] - (previous[2] + previous[4]) > maxGap) sections.push([]);
      sections.at(-1).push(word);
      previous = word;
    }
    return sections.map(words => ({words, rect: union(words.map(([, x,y,w,h]) => [x,y,x+w,y+h]))}));
  }).sort((a,b) => b.rect[2] - a.rect[2]);
  const groups = [];
  for (const column of columns) {
    const [left, top, right, bottom] = column.rect;
    const group = groups.find(group => {
      const [oldLeft, oldTop, oldRight, oldBottom] = group.at(-1).rect;
      const width = Math.max(right-left, oldRight-oldLeft);
      const overlap = Math.min(bottom, oldBottom) - Math.max(top, oldTop);
      return (oldLeft+oldRight) - (left+right) > width &&
        oldLeft-right <= width * 1.5 &&
        overlap >= Math.min(bottom-top, oldBottom-oldTop) * .5;
    });
    if (group) group.push(column);
    else groups.push([column]);
  }
  return groups.map(group => ({
    kind:'paragraph',
    verticalJoined: typeof Intl.Segmenter === 'function',
    words: segmentJapanese(group.map(column => column.words), true)
  }));
}

export const targetNames = Object.freeze({en:'English',fa:'فارسی',de:'Deutsch',ja:'日本語',fr:'Français',ar:'العربية',ru:'Русский',ko:'한국어',zh:'简体中文','zh-trad':'繁體中文'});
export const languageOrder=Object.freeze(Object.keys(targetNames));
export const localeTag=code=>code==='zh-trad'?'zh-Hant':code==='zh'?'zh-Hans':code;
export const translationSource=code=>code==='zh-trad'?'zh-trad':bookLanguage(code);
export const providerLanguage=code=>code==='zh-trad'?'zh-TW':code==='zh'?'zh-CN':code;
export const targetLanguage = code => Object.hasOwn(targetNames, code) ? code : 'en';

// Unqualified IDs belong to the existing Persian data and backup format.
export const translationId = (id, target = 'fa') => target === 'fa' ? id : target + ':' + id;
