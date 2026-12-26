import {usableTranslation} from './translation-quality.mjs';
import {change} from './storage.mjs';
import {bookLanguage, targetLanguage, translationId, translationSource, providerLanguage} from './languages.mjs';

export async function fetchTranslation(text, language, target = 'en', fetcher = fetch, signal) {
  if (!text.trim() || new TextEncoder().encode(text).length > 500) {
    throw new Error('Text is too long. Select a shorter passage.');
  }
  const source = translationSource(language);
  const destination = targetLanguage(target);
  if (source === destination) throw new Error('Source and target are the same. Choose another language.');
  const url = new URL('https://api.mymemory.translated.net/get');
  url.search = new URLSearchParams({q: text, langpair: providerLanguage(source) + '|' + providerLanguage(destination)});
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

const size = text => new TextEncoder().encode(text).length;
const tooLong = 'Text is too long. Select a shorter passage.';

export function requestParts(selected, language) {
  const text = selected.mode === 'word'
    ? selected.original.replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu, '') : selected.original;
  if (size(text) <= 500) return [text];
  if (selected.mode === 'word' || size(text) > 4000) throw new Error(tooLong);
  const source = bookLanguage(language);
  const parts = [];
  let current = '';
  function add(unit) {
    if (size(unit) > 500) throw new Error(tooLong);
    if (size(current + unit) > 500) {
      parts.push(current.trim());
      current = '';
    }
    current += unit;
  }
  const split = granularity => new Intl.Segmenter(source, {granularity});
  const sentences = typeof Intl.Segmenter === 'function' ? split('sentence').segment(text) : [{segment:text}];
  for (const {segment} of sentences) {
    if (size(segment) <= 500) add(segment);
    else if (typeof Intl.Segmenter === 'function') {
      for (const word of split('word').segment(segment)) add(word.segment);
    } else {
      for (const token of segment.split(/(\s+)/u)) add(token);
    }
  }
  if (current.trim()) parts.push(current.trim());
  if (parts.length > 8 || parts.some(p => !p)) throw new Error(tooLong);
  return parts;
}

export async function translateParts(parts, language, target, signal, progress, fetcher = fetch) {
  const results = [];
  for (const part of parts) {
    if (signal?.aborted) throw new DOMException('Translation cancelled', 'AbortError');
    if (!/\p{L}/u.test(part)) {
      results.push(part);
      continue;
    }
    progress?.(results.length + 1, parts.length);
    results.push(await fetchTranslation(part, language, target, fetcher, signal));
  }
  return results.join(target === 'ja' ? '' : ' ');
}

export async function translateOnline(book, selected, target, signal, progress, saveOffline = false) {
  const meaning = await translateParts(requestParts(selected, book.language), book.language, target, signal, progress);
  if (signal?.aborted) throw new DOMException('Translation cancelled', 'AbortError');
  if (!saveOffline) return {original: selected.original, meaning, label: 'Online · MyMemory'};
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

// Explicit preparation always writes the result for offline reading.
export function translateAndCache(book, selected, target, signal, progress) {
  return translateOnline(book, selected, target, signal, progress, true);
}
