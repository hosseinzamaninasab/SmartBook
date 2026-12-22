import test from 'node:test';
import assert from 'node:assert/strict';
import {chapterRange, runRange} from '../app/range.mjs';
import {termId,lookup,selection} from '../app/translation.mjs';

test('chapter selection never includes the following chapter',()=>{
  const book={pages:30,toc:[[4,'Start'],[12,'Next']]};
  assert.deepEqual(chapterRange(book,1),[1,3]);
  assert.deepEqual(chapterRange(book,11),[4,11]);
  assert.deepEqual(chapterRange(book,12),[12,30]);
});
test('stopping and restarting skips completed passages',async()=>{
  const plan={pages:[{n:2,items:[{count:1,pick:'a'},{count:1,pick:'b'}]}]};
  const seen=[];
  const job=new AbortController();
  const run=signal=>runRange(plan,{},'en',signal,()=>{},async(_,pick)=>{
    seen.push(pick);
    job.abort();
    return {meaning:'saved'};
  });
  await assert.rejects(run(job.signal),{name:'AbortError'});
  await run(new AbortController().signal);
  assert.deepEqual(seen,['a','b']);
});
test('glossary entries respect target, capitalization and more specific corrections',async()=>{
  const book={language:'de'};
  const pick=await selection([{words:[['Buch!']]}],1,0,0,'word');
  const id=await termId('Buch','en');
  const stored={corrections:new Map([[id,{meaning:'book'}]]),batches:new Map()};
  assert.equal((await lookup(book,pick,stored,'en')).meaning,'book');
  assert.notEqual(id,await termId('buch','en'));
  assert.notEqual(id,await termId('Buch','ru'));
  stored.corrections.set('en:'+pick.id,{meaning:'volume'});
  assert.equal((await lookup(book,pick,stored,'en')).meaning,'volume');
});
test('bilingual export preserves page order, missing sections and original text',async()=>{
  const {bilingualText}=await import('../app/range.mjs');
  const output=bilingualText({pages:[{n:2,items:[{pick:{original:'Un livre'},meaning:'كتاب'},{pick:{original:'Page'}}]},{n:3,items:[]}]});
  assert.match(output,/Page 2.*Un livre\nكتاب.*Translation unavailable.*Page 3.*No recognized text/s);
});
