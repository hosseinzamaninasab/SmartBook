import test from 'node:test';
import assert from 'node:assert/strict';
import {isAndroidNative,androidPlugin,saveAndroidExport,exportChunkBytes,androidSpeechLocale,exportMime} from '../app/native-android.mjs';

test('Android detection does not change normal web reader',()=>{
  assert.equal(isAndroidNative({}),false);
  assert.equal(androidPlugin({}),undefined);
  const plugin={};
  assert.equal(androidPlugin({Capacitor:{isNativePlatform:()=>true,getPlatform:()=> 'android',Plugins:{BookWormNative:plugin}}}),plugin);
  assert.equal(isAndroidNative({Capacitor:{isNativePlatform:()=>true,getPlatform:()=> 'ios'}}),false);
});

test('Android export transfers every original byte in bounded chunks',async()=>{
  const original=new Uint8Array(exportChunkBytes*2+7);
  for(let i=0;i<original.length;i++)original[i]=i%251;
  const chunks=[];
  let current=0, finished=false;
  const plugin={
    async beginExport(args){assert.deepEqual(args,{filename:'test.smartbook',mimeType:'application/octet-stream',size:original.length});return {token:'demo'};},
    async appendExport({token,offset,base64}){assert.equal(token,'demo');assert.equal(offset,current);const bytes=Buffer.from(base64,'base64');assert.ok(bytes.length<=exportChunkBytes);current+=bytes.length;chunks.push(bytes);return {written:current};},
    async finishExport({token}){assert.equal(token,'demo');finished=true;return {saved:true};},
    async cancelExport(){assert.fail('should not cancel a valid export');}
  };
  const progress=[];
  assert.equal(await saveAndroidExport(new Blob([original]),'test.smartbook',plugin,(written,total)=>progress.push([written,total])),true);
  assert.equal(finished,true);
  assert.deepEqual(Buffer.concat(chunks),Buffer.from(original));
  assert.deepEqual(progress.at(-1),[original.length,original.length]);
});

test('Android export failure cancels staging and Android chooser cancellation returns false',async()=>{
  let cancelled=false;
  const invalid={beginExport:async()=>({token:'t'}),appendExport:async()=>({written:0}),cancelExport:async({token})=>{assert.equal(token,'t');cancelled=true;}};
  await assert.rejects(saveAndroidExport(new Blob(['a']),'x.txt',invalid),/did not match/);
  assert.equal(cancelled,true);
  const chooser={beginExport:async()=>({token:'t'}),appendExport:async()=>({written:1}),finishExport:async()=>({saved:false}),cancelExport:async()=>assert.fail('no second cancellation')};
  assert.equal(await saveAndroidExport(new Blob(['a']),'x.txt',chooser),false);
  assert.equal(exportMime(null,'EXPORT.CSV'),'text/csv');
  assert.equal(androidSpeechLocale('zh-trad'),'zh-TW');
  assert.equal(androidSpeechLocale('ja-vertical'),'ja-JP');
});

import {createWarmWorkerPool} from '../app/ocr-worker-pool.mjs';
test('native OCR pool reuses one same-language worker and routes progress only to current job',async()=>{
  const pool=createWarmWorkerPool({idleMs:5000});
  let created=0,terminated=0,logger;
  const make=async callback=>{created++;logger=callback;return {terminate:async()=>{terminated++;}}};
  const seen=[];
  const a=await pool.acquire('eng',make,x=>seen.push('a:'+x));logger(1);pool.release(a);
  logger(2); // an idle worker cannot route stale progress
  const b=await pool.acquire('eng',make,x=>seen.push('b:'+x));logger(3);
  assert.equal(a.worker,b.worker);assert.deepEqual(seen,['a:1','b:3']);
  pool.release(b);
  const c=await pool.acquire('fas',make,()=>{});assert.notEqual(c.worker,b.worker);
  assert.deepEqual(pool.stats(),{created:2,reused:1,idle:false});assert.equal(terminated,1);
  pool.release(c,false);assert.equal(terminated,2);pool.close();
});
test('native pool closes idle worker and does not cache a lease from before backgrounding',async()=>{
  let stopped=0;
  const pool=createWarmWorkerPool({idleMs:5000,maxUses:2});
  const create=async()=>({terminate:async()=>{stopped++;}});
  const a=await pool.acquire('eng',create,()=>{});pool.close();pool.release(a);
  assert.equal(stopped,1);assert.equal(pool.stats().idle,false);
  const b=await pool.acquire('eng',create,()=>{});pool.release(b);
  const c=await pool.acquire('eng',create,()=>{});pool.release(c);
  assert.equal(stopped,2);assert.equal(pool.stats().idle,false);
});
