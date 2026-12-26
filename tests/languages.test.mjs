import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bookLanguage, japaneseWords, verticalJapaneseGroups} from '../app/languages.mjs';
import {lookup, selection} from '../app/translation.mjs';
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
  const meaning = await fetchTranslation('Доброе утро!', 'ru', 'fa', async (url, options) => {
    assert.equal(url.searchParams.get('langpair'), 'ru|fa');
    assert.equal(url.searchParams.get('q'), 'Доброе утро!');
    assert.equal(options.credentials, 'omit');
    return Response.json({responseStatus: 200, responseData: {translatedText: 'صبح بخیر!'}});
  });
  assert.equal(meaning, 'صبح بخیر!');
  assert.equal(await fetchTranslation('Guten Morgen!', 'de', 'en', async url => {
    assert.equal(url.searchParams.get('langpair'), 'de|en');
    return Response.json({responseStatus: 200, responseData: {translatedText: 'Good morning!'}});
  }), 'Good morning!');
  await assert.rejects(() => fetchTranslation('Buch', 'de', 'en', async () =>
    Response.json({responseStatus: 400})), /No translation returned/);
  await assert.rejects(() => fetchTranslation('Buch', 'de', 'de'), /are the same/);
  await assert.rejects(() => fetchTranslation('本'.repeat(200), 'ja'), /too long/);
});

test('Persian legacy translations and corrections do not leak across targets', async () => {
  const picked = await selection([{kind: 'paragraph', words: [box('Haus')]}], 1, 0, 0, 'word');
  const book = {language: 'de', instructions: {}, starter: {}, cells: {}, references: {}};
  const stored = {corrections: new Map([[picked.id, {meaning: 'خانه'}]]),
    batches: new Map([['en:' + picked.batch, {result: {words: ['house']}}]])};
  assert.equal((await lookup(book, picked, stored)).meaning, 'خانه');
  assert.equal((await lookup(book, picked, stored, 'en')).meaning, 'house');
  assert.equal((await lookup(book, picked, stored, 'ja')).missing, true);
  stored.corrections.set('en:' + picked.id, {meaning: 'home'});
  assert.equal((await lookup(book, picked, stored, 'en')).meaning, 'home');
});

test('vertical Japanese words are aligned top to bottom and use the Japanese API code', async () => {
  const words = japaneseWords([box('今日は晴れです。')], true);
  assert.equal(words[0][0], '今日');
  assert.equal(words[0][1], words[1][1]);
  assert.ok(words[0][2] < words[1][2]);
  assert.equal(bookLanguage('ja-vertical'), 'ja');
  await assert.rejects(() => fetchTranslation('今日は晴れです。', 'ja-vertical', 'en', async url => {
    assert.equal(url.searchParams.get('langpair'), 'ja|en');
    return Response.json({responseStatus:200, responseData:{translatedText:'今日は晴れです。'}});
  }), /No translation returned/);
});

test('area OCR replaces only text inside the selected bubble', async () => {
  const {mergeRegion} = await import('../app/ocr-region.mjs');
  const group = (...words) => ({kind: 'paragraph', words});
  const previous = {groups: [group(box('KEEP', .1, .1), box('MISREAD', .5, .2))]};
  const detected = {page: 1, method: 'eng-ocr', groups: [group(box('HELLO', .5, .2))]};
  const result = mergeRegion(previous, detected, {x: .45, y: .05, w: .4, h: .2});
  assert.deepEqual(result.groups.map(g => g.words.map(word => word[0])), [['KEEP'], ['HELLO']]);
  assert.equal(bookLanguage('en-comic'), 'en');
});

test('vertical OCR rejoins a word across columns with separate hit boxes', async () => {
  const column = (text, x, y) => Array.from(text, (ch, i) => [ch,x,y+.035*i,.035,.034,95]);
  const groups = verticalJapaneseGroups([
    column('私の学', .75, .12),
    column('校は東京にあります。明日も行きます。', .69, .12),
    column('別の話。', .22, .55)
  ]);
  assert.equal(groups.length, 2);
  const w = groups[0].words.findIndex(word => word[0] === '学校');
  assert.ok(w >= 0);
  assert.equal(groups[0].words[w][1], .75);
  assert.equal(groups[0].words[w][6][0][0], .69);
  assert.equal((await selection(groups, 1, 0, w, 'word', 'ja')).original, '学校');
  assert.equal((await selection(groups, 1, 0, w, 'sentence', 'ja')).original, '私の学校は東京にあります。');
  const {checkPage} = await import('../app/packages.mjs');
  assert.equal(checkPage({page:1,groups},1).groups.length, 2);
});

test('vertical OCR separates distant panels even when returned as one column', () => {
  const groups = verticalJapaneseGroups([
    [['そのために', .7,.12,.04,.16,95], ['深夜酒類提供', .7,.66,.04,.18,95]],
    [['世を忍ぶ', .64,.12,.04,.13,95], ['飲食店営業', .64,.66,.04,.17,95]]
  ]);
  assert.deepEqual(groups.map(g => g.words.map(word => word[0]).join('')),
    ['そのために世を忍ぶ', '深夜酒類提供飲食店営業']);
});

test('comic OCR rejects illustration-sized boxes and isolated short noise', async () => {
  const {comicWords} = await import('../app/comic-ocr.mjs');
  const word = (text,x0,y0,x1,y1,confidence) => ({text,bbox:{x0,y0,x1,y1},confidence});
  const real = [word('OF',50,210,75,231,96),word('COURSE...!',80,209,170,231,93)];
  assert.deepEqual(comicWords(real,590,700), real);
  assert.deepEqual(comicWords([word('Tg',30,318,580,511,84)],590,700), []);
  assert.deepEqual(comicWords([word('yy',6,507,241,630,72)],590,700), []);
  assert.deepEqual(comicWords([word('yy',6,507,20,525,90)],590,700), []);
});

test('wrong-script translation is rejected at fetch and when reading old cached records', async () => {
  await assert.rejects(() => fetchTranslation('yy','en','fa', async () =>
    Response.json({responseStatus:200,responseData:{translatedText:'yy'}})), /No translation returned/);
  const picked = await selection([{kind:'paragraph',words:[box('yy')]}],1,0,0,'word','en');
  const book = {language:'en-comic',instructions:{},starter:{},cells:{},references:{}};
  const stored = {corrections:new Map(),batches:new Map([[picked.batch,{result:{words:['yy'],sentences:['yy']}}]])};
  const answer = await lookup(book,picked,stored,'fa');
  assert.equal(answer.missing,true);
  assert.equal(answer.context,undefined);
});

test('comic line grouping joins close text blocks and stops at a panel gap', async () => {
  const {joinComicParagraphs} = await import('../app/comic-ocr.mjs');
  const group = (text,x,y,w,h) => ({kind:'paragraph',words:[[text,x,y,w,h,94]]});
  const first = group('A BIT TIRED SINCE I',.5,.20,.3,.03);
  const second = group('GOT INTO IT',.53,.237,.25,.03);
  const other = group('NEXT PANEL',.52,.62,.28,.03);
  const result = joinComicParagraphs([first,second,other]);
  assert.deepEqual(result.map(g=>g.words.map(word=>word[0])),
    [['A BIT TIRED SINCE I','GOT INTO IT'],['NEXT PANEL']]);
  assert.equal(first.words.length,1);
});

test('tap hit-testing tolerates small gaps and never picks a distant word', async () => {
  const {nearestWord, scanAround} = await import('../app/hit-test.mjs');
  const data = {method:'eng-comic-ocr-v3', groups:[{words:[
    ['Hello', .2,.2,.1,.04,90], ['world', .55,.2,.1,.04,90]
  ]}]};
  const point = {x:.312,y:.22,width:400,height:800};
  assert.deepEqual(nearestWord(data,point,'en-comic',7), {g:0,w:0});
  assert.equal(nearestWord(data,{...point,x:.43},'en-comic',7), undefined);
  const region = scanAround({...point,x:.99,y:.99},false);
  assert.ok(region.x + region.w <= 1 && region.y + region.h <= 1);
});

test('overlapping OCR boxes favor the precise word independent of layer order', async () => {
  const {nearestWord} = await import('../app/hit-test.mjs');
  const words = [['ART',.1,.1,.6,.35,68],['READ',.36,.25,.08,.05,95]];
  const tap = {x:.4,y:.275,width:390,height:810};
  for (const order of [words,words.slice().reverse()]) {
    const hit = nearestWord({groups:[{words:order}]},tap,'en-comic',7);
    assert.equal(order[hit.w][0],'READ');
  }
});

test('reject taps between lines and scale tolerance with pinch zoom', async () => {
  const {nearestWord} = await import('../app/hit-test.mjs');
  const data = {groups:[{words:[['Text',.1,.2,.1,.01,95],['Next',.1,.22,.1,.01,95]]}]};
  const tap = {x:.15,y:.215,width:400,height:1000};
  assert.equal(nearestWord(data,tap,'en',7),undefined);
  assert.deepEqual(nearestWord(data,{...tap,x:.21,y:.205},'en',7),{g:0,w:0});
  assert.equal(nearestWord(data,{...tap,x:.21,y:.205,scale:3},'en',7),undefined);
});

test('both fragments of a Japanese word select the same token without bridging columns',async()=>{
  const {nearestWord} = await import('../app/hit-test.mjs');
  const data={groups:[{words:[['学校',.8,.7,.04,.05,95,[[.7,.1,.04,.05]]]]}]};
  const hit=(x,y)=>nearestWord(data,{x,y,width:390,height:844},'ja-vertical',7);
  assert.deepEqual(hit(.82,.72),{g:0,w:0});
  assert.deepEqual(hit(.72,.12),{g:0,w:0});
  assert.equal(hit(.77,.4),undefined);
});

test('fine selection skips punctuation and stops at speech bubble boundaries', async()=>{
  const {adjacentWord} = await import('../app/hit-test.mjs');
  const data={groups:[{words:[box('Hello'),box(','),box('world')]},{words:[box('Separate')]}]};
  const selected={g:0,w:0,mode:'word'};
  assert.deepEqual(adjacentWord(data,selected,'en',1),{g:0,w:2});
  assert.equal(adjacentWord(data,{...selected,w:2},'en',1),undefined);
  assert.equal(adjacentWord(data,{...selected,mode:'sentence'},'en',1),undefined);
});

test('French and Arabic source and target languages keep their own IDs and scripts',async()=>{
  const {languages,targetLanguage}=await import('../app/languages.mjs');
  const {usableTranslation}=await import('../app/translation-quality.mjs');
  for(const [code,model,term] of [['fr','fra','École'],['ar','ara','مدرسة']]) {
    assert.equal(bookLanguage(code),code);
    assert.equal(targetLanguage(code),code);
    assert.equal(languages[code],model);
    assert.ok(usableTranslation(term,'School',code));
  }
});

import {languages as ocrModels,bookLanguage as sourceLanguage,joinTokens as combineTokens} from '../app/languages.mjs';
test('Korean and Chinese source language models and spacing',()=>{
  assert.equal(ocrModels.ko,'kor');assert.equal(ocrModels.zh,'chi_sim');assert.equal(ocrModels['zh-trad'],'chi_tra');
  assert.equal(sourceLanguage('zh-trad'),'zh');assert.equal(combineTokens(['今','天','。'],'zh'),'今天。');
  assert.equal(combineTokens(['안녕','친구'],'ko'),'안녕 친구');
});

test('language lists and MyMemory variants retain stable codes',async()=>{
  const {languageOrder,languages,translationSource,providerLanguage,targetLanguage}=await import('../app/languages.mjs');
  assert.deepEqual(languageOrder,['en','fa','de','ja','fr','ar','ru','ko','zh','zh-trad']);
  assert.equal(languages.fa,'fas');
  assert.equal(translationSource('zh-trad'),'zh-trad');
  assert.equal(providerLanguage('zh-trad'),'zh-TW');
  assert.equal(targetLanguage('ko'),'ko');
  assert.equal(await fetchTranslation('Good morning','en','zh-trad',async url=>{
    assert.equal(url.searchParams.get('langpair'),'en|zh-TW');
    return Response.json({responseStatus:200,responseData:{translatedText:'早安'}});
  }),'早安');
  assert.equal(await fetchTranslation('سلام','fa','ko',async url=>{
    assert.equal(url.searchParams.get('langpair'),'fa|ko');
    return Response.json({responseStatus:200,responseData:{translatedText:'안녕하세요'}});
  }),'안녕하세요');
});

test('comic OCR recovers short centered first lines while keeping adjacent bubbles separate', async()=>{
  const {comicWords,joinComicParagraphs}=await import('../app/comic-ocr.mjs');
  const short={text:"I'M",bbox:{x0:30,y0:10,x1:64,y1:37},confidence:78};
  assert.equal(comicWords([short],100,64,true).length,0);
  assert.deepEqual(comicWords([short],100,64,true,true),[short]);
  const group=(text,x,y,w,h)=>({kind:'paragraph',words:[[text,x,y,w,h,95]]});
  const first=group("I'M",.47,.10,.06,.029);
  const side=group('SEPARATE',.76,.12,.16,.029);
  const second=group('READY',.4,.149,.20,.027);
  const third=group('NOW!',.45,.182,.10,.028);
  const separate=group('ANOTHER BUBBLE',.39,.28,.22,.029);
  const groups=joinComicParagraphs([first,side,second,third,separate]);
  assert.deepEqual(groups.map(g=>g.words.map(w=>w[0])),[["I'M","READY","NOW!"],["SEPARATE"],["ANOTHER BUBBLE"]]);
});
