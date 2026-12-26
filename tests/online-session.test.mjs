import test from 'node:test';
import assert from 'node:assert/strict';
import {createSessionTranslationCache,createTranslationConnection,translateParts} from '../app/online.mjs';

test('warming sends only HEAD to the existing endpoint and never the document',async()=>{
 const calls=[];let now=0;
 const pool=createTranslationConnection(async (url,opts)=>{calls.push({url,opts});return new Response(null);},()=>now,45000);
 await pool.warm();await pool.warm();assert.equal(calls.length,1);
 assert.equal(calls[0].url,'https://api.mymemory.translated.net/get');
 assert.equal(calls[0].opts.method,'HEAD');assert.equal(calls[0].opts.credentials,'omit');
 assert.equal(calls[0].opts.body,undefined);
 now=46000;await pool.warm();assert.equal(calls.length,2);
});
test('session cache avoids repeat identical requests, is bounded, language-separated and expiring',async()=>{
 let time=0,count=0;
 const cache=createSessionTranslationCache(2,100,()=>time);
 const mock=async()=>{count++;return Response.json({responseStatus:200,responseData:{translatedText:'کتاب'}})};
 const run=(text,language='en')=>translateParts([text],language,'fa',null,null,mock,cache);
 assert.equal(await run('Book'),'کتاب');assert.equal(await run('Book'),'کتاب');assert.equal(count,1);
 await run('Book','de');assert.equal(count,2);await run('Door');assert.equal(cache.size(),2);
 await run('Book');assert.equal(count,4);
 time=101;await run('Book');assert.equal(count,5);cache.clear();assert.equal(cache.size(),0);
});
test('cancellation and invalidation never cache a stale result',async()=>{
 const cache=createSessionTranslationCache();
 const c=new AbortController();
 const mock=async()=>{c.abort();return Response.json({responseStatus:200,responseData:{translatedText:'کتاب'}})};
 await assert.rejects(translateParts(['Book'],'en','fa',c.signal,null,mock,cache),{name:'AbortError'});
 assert.equal(cache.size(),0);
 await translateParts(['Book'],'en','fa',null,null,async()=>{cache.clear();return Response.json({responseStatus:200,responseData:{translatedText:'کتاب'}})},cache);
 assert.equal(cache.size(),0);
});
