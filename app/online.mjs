import {usableTranslation} from './translation-quality.mjs';
import {change} from './storage.mjs';
import {bookLanguage, targetLanguage, translationId} from './languages.mjs';

export async function fetchTranslation(text, language, target = 'en', fetcher = fetch, signal) {
  if (!text.trim() || new TextEncoder().encode(text).length > 500) {
    throw new Error('Text is too long. Select a shorter passage.');
  }
  const source = bookLanguage(language);
  const destination = targetLanguage(target);
  if (source === destination) throw new Error('Source and target are the same. Choose another language.');
  const url = new URL('https://api.mymemory.translated.net/get');
  url.search = new URLSearchParams({q: text, langpair: source + '|' + destination});
  let payload;
  const request = new AbortController();
  const cancel = () => request.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener('abort', cancel, {once:true});
  const timeout = setTimeout(cancel, 12000);
  try {
    const response = await fetcher(url, {credentials: 'omit', cache: 'no-store',
      referrerPolicy: 'no-referrer', signal: request.signal});
    payload = await response.json();
    if (!response.ok && response.status !== 429) throw new Error();
  } catch {
    throw new Error('Could not reach the translation service. Check your connection and try again.');
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', cancel);
  }
  if (Number(payload.responseStatus) === 429) {
    throw new Error('Translation limit reached. Try again later.');
  }
  const result = typeof payload.responseData?.translatedText === 'string' && payload.responseData.translatedText.trim();
  if (Number(payload.responseStatus) !== 200 || !usableTranslation(result, text, destination)) {
    throw new Error('No translation returned. Check the recognized text.');
  }
  return result;
}

export async function translateAndCache(book, selected, target, signal) {
  const text = selected.mode === 'word'
    ? selected.original.replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu, '') : selected.original;
  const meaning = await fetchTranslation(text, book.language, target, fetch, signal);
  if (signal?.aborted) throw new DOMException('Translation cancelled', 'AbortError');
  const id = translationId(selected.batch, target);
  const key = [book.key, id];
  await change('batches', key, old => {
    const result = {paragraph: '', words: [], sentences: [], ...old?.result};
    if (selected.mode === 'paragraph') {
      result.paragraph = meaning;
      return {key, book: book.key, id, result, updated: Date.now()};
    }
    const field = selected.mode === 'word' ? 'words' : 'sentences';
    const index = selected.mode === 'word' ? selected.w : selected.si;
    const values = Array.isArray(result[field]) ? [...result[field]] : [];
    while (values.length <= index) values.push(null);
    values[index] = meaning;
    result[field] = values;
    return {key, book: book.key, id, result, updated: Date.now()};
  });
  return {original: selected.original, meaning, label: 'Online · MyMemory'};
}
