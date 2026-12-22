import test from 'node:test';
import assert from 'node:assert/strict';
import {requestParts, translateParts} from '../app/online.mjs';
import {numbersDiffer} from '../app/translation-quality.mjs';

const parts = (original, language = 'en') => requestParts({mode:'paragraph',original}, language);

test('preserves sentences and bounds UTF-8 payloads', () => {
  const sentence = 'Read this passage '.repeat(16).trim() + '.';
  assert.deepEqual(parts(sentence+' '+sentence), [sentence,sentence]);
  const japanese = '図書館で本を読みました。'.repeat(50);
  const split = parts(japanese, 'ja-vertical');
  assert.equal(split.join(''),japanese);
  assert.ok(split.every(s => Buffer.byteLength(s)<=500 && s.endsWith('。')));
  const long = 'Bücher lesen '.repeat(100).trim();
  assert.equal(parts(long,'de').join(' '),long);
  assert.throws(()=>parts('a'.repeat(501)),/too long/);
  assert.throws(()=>parts('word '.repeat(820)),/too long/);
});

test('serial translation preserves order and stops after cancellation or quota failure', async () => {
  const seen = [];
  const mock = async url => {
    seen.push(url.searchParams.get('q'));
    return Response.json({responseStatus:200,responseData:{translatedText:'Buch'}});
  };
  assert.equal(await translateParts(['Book','42','Book'],'en','de',null,null,mock),'Buch 42 Buch');
  assert.deepEqual(seen,['Book','Book']);
  const controller = new AbortController();
  await assert.rejects(translateParts(['A','B'],'en','de',controller.signal,null,async url=>{
    controller.abort();
    return mock(url);
  }),{name:'AbortError'});
  assert.equal(seen.length,3);
  await assert.rejects(translateParts(['A','B'],'en','de',null,null,async () =>
    Response.json({responseStatus:429},{status:429})),/limit reached/);
});

test('number check allows Persian, Arabic and full-width equivalents and reordered values', () => {
  assert.equal(numbersDiffer('12, 3 and 42','۴۲ و ٣ و １２'),false);
  assert.equal(numbersDiffer('12 and 12','۱۲'),true);
  assert.equal(numbersDiffer('page 17','صفحه ۱۸'),true);
  assert.equal(numbersDiffer('page 17',null),false);
});

test('scan review excludes punctuation and missing confidence',async()=>{
  const {scanSummary}=await import('../app/translation-quality.mjs');
  assert.deepEqual(scanSummary({groups:[{words:[['?',0,0,0,0,1],['abc'],['本',0,0,0,0,40],['Go',0,0,0,0,95]]}]}),
    {total:2,uncertain:1,review:true});
});
