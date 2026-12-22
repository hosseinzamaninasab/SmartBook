const scripts = {
  fa: /\p{Script=Arabic}/u,
  ru: /\p{Script=Cyrillic}/u,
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
