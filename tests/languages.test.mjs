import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bookLanguage, japaneseWords} from '../app/languages.mjs';
import {selection} from '../app/translation.mjs';
import {fetchTranslation} from '../app/online.mjs';

const box = (text, x = 0, width = .8) => [text, x, .1, width, .1, 100];

test('Japanese segmentation maps words to PDF boxes and keeps Japanese sentence punctuation', async () => {
  const words = japaneseWords([box('今日'), box('は晴れです。明日も晴れます。', .8, .2)]);
  const term = words.findIndex(word => word[0] === '晴れ');
  assert.ok(term > 0);
  assert.ok(words[term][1] > .8);
  const picked = await selection([{kind: 'paragraph', words}], 1, 0, term, 'sentence', 'ja');
  assert.equal(picked.original, '今日は晴れです。');
  assert.equal(picked.unit.sentences[1], '明日も晴れます。');
});

test('English and Russian sentence selection stays within sentence boundaries', async () => {
  for (const [language, first, second] of [
    ['en', 'Good morning!', 'Read this.'],
    ['ru', 'Доброе утро!', 'До встречи.']
  ]) {
    const words = (first + ' ' + second).split(' ').map(word => box(word));
    assert.equal((await selection([{kind: 'paragraph', words}], 1, 0, 1, 'sentence', language)).original, first);
  }
  assert.equal(bookLanguage(undefined), 'de');
});

test('online translation sends only selected text and rejects invalid responses', async () => {
  const meaning = await fetchTranslation('Доброе утро!', 'ru', async (url, options) => {
    assert.equal(url.searchParams.get('langpair'), 'ru|fa');
    assert.equal(url.searchParams.get('q'), 'Доброе утро!');
    assert.equal(options.credentials, 'omit');
    return Response.json({responseStatus: 200, responseData: {translatedText: 'صبح بخیر!'}});
  });
  assert.equal(meaning, 'صبح بخیر!');
  await assert.rejects(() => fetchTranslation('Book', 'en', async () =>
    Response.json({responseStatus: 200, responseData: {translatedText: 'Book'}})), /پاسخ فارسی/);
  await assert.rejects(() => fetchTranslation('本'.repeat(200), 'ja'), /طولانی/);
});
