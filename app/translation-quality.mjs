const scripts = {
  ar: /\p{Script=Arabic}/u,
  fr: /\p{Script=Latin}/u,
  fa: /\p{Script=Arabic}/u,
  ru: /\p{Script=Cyrillic}/u,
  ko: /[\p{Script=Hangul}\p{Script=Han}]/u,
  zh: /\p{Script=Han}/u,
  'zh-trad': /\p{Script=Han}/u,
  ja: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u,
  en: /\p{Script=Latin}/u,
  de: /\p{Script=Latin}/u
};

export function usableTranslation(value, original, target) {
  const meaning = typeof value === 'string' ? value : value?.meaning;
  if (typeof meaning !== 'string' || !meaning.trim()) return false;
  return !/\p{L}/u.test(original) || Boolean(scripts[target]?.test(meaning));
}

// Compare digit groups independently of numeral script and word order.
// A difference is a prompt for the reader, never an automatic correction.
export function numbersDiffer(source, translation) {
  function digits(text) {
    const normalized = text.normalize('NFKC').replace(/[٠-٩۰-۹]/gu, c => String(c.charCodeAt(0) & 15));
    return (normalized.match(/\d+/g) || []).sort().join('|');
  }
  return Boolean(translation) && digits(source) !== digits(translation);
}

// Confidence is a recognition signal, not a probability that the translation is correct.
export function scanSummary(data) {
  let total=0, uncertain=0;
  for (const group of data?.groups || []) for (const word of group.words) {
    if (!/\p{L}/u.test(word[0]) || !Number.isFinite(word[5])) continue;
    total++;
    if (word[5]<75) uncertain++;
  }
  return {total,uncertain,review:total>0 && uncertain/total>=.25};
}
