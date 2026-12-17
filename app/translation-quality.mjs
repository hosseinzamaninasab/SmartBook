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
