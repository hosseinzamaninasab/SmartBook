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
