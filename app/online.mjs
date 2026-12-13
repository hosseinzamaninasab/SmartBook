import {change} from './storage.mjs';
import {bookLanguage} from './languages.mjs';

export async function fetchTranslation(text, language, fetcher = fetch) {
  if (!text.trim() || new TextEncoder().encode(text).length > 500) {
    throw new Error('متن برای ترجمهٔ آنلاین طولانی است. بخش کوتاه‌تری انتخاب کنید.');
  }
  const url = new URL('https://api.mymemory.translated.net/get');
  url.search = new URLSearchParams({q: text, langpair: bookLanguage(language) + '|fa'});
  let payload;
  try {
    const response = await fetcher(url, {credentials: 'omit', cache: 'no-store',
      referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(12000)});
    payload = await response.json();
    if (!response.ok && response.status !== 429) throw new Error();
  } catch {
    throw new Error('ارتباط با سرویس ترجمه برقرار نشد. اینترنت را بررسی کنید و دوباره بزنید.');
  }
  if (Number(payload.responseStatus) === 429) {
    throw new Error('سهمیهٔ سرویس ترجمه تمام شده است. بعداً دوباره امتحان کنید.');
  }
  const result = payload.responseData?.translatedText?.trim();
  if (Number(payload.responseStatus) !== 200 || !result || !/\p{Script=Arabic}/u.test(result)) {
    throw new Error('سرویس ترجمه برای این انتخاب پاسخ فارسی نداد. متن تشخیص‌داده‌شده را بررسی کنید.');
  }
  return result;
}

export async function translateAndCache(book, selected) {
  const text = selected.mode === 'word'
    ? selected.original.replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu, '') : selected.original;
  const meaning = await fetchTranslation(text, book.language);
  const key = [book.key, selected.batch];
  await change('batches', key, old => {
    const result = {paragraph: '', words: [], sentences: [], ...old?.result};
    const field = selected.mode === 'word' ? 'words' : 'sentences';
    const index = selected.mode === 'word' ? selected.w : selected.si;
    const values = Array.isArray(result[field]) ? [...result[field]] : [];
    while (values.length <= index) values.push(null);
    values[index] = meaning;
    result[field] = values;
    return {key, book: book.key, id: selected.batch, result, updated: Date.now()};
  });
  return {original: selected.original, meaning, label: 'ترجمهٔ آنلاین · MyMemory'};
}
