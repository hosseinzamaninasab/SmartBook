import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {chromium} from 'playwright';
import {imagePdf} from './webtoon-browser.mjs';

const roots={candidate:resolve('work/android-web')};
if(process.env.BW_ANDROID_BASELINE)roots.baseline=resolve(process.env.BW_ANDROID_BASELINE);
const mime={'.js':'text/javascript','.mjs':'text/javascript','.ttf':'font/ttf','.css':'text/css','.html':'text/html'};
const requests=[];
const server=createServer(async(req,res)=>{
  try{
    const [,which,...segments]=new URL(req.url,'http://127.0.0.1').pathname.split('/');
    const root=roots[which], file=resolve(root,segments.join('/')||'probe.html');
    if(!root||!file.startsWith(root+sep))throw Error('not found');
    if(file.endsWith('/probe.html'))return res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><meta charset="utf-8"><title>OCR test</title>');
    const bytes=await readFile(file);requests.push({which,path:segments.join('/')});
    res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'}).end(bytes);
  }catch{res.writeHead(404).end();}
});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
const browser=await chromium.launch(process.env.BW_CHROMIUM?{executablePath:process.env.BW_CHROMIUM,args:['--no-sandbox']}:{});
try{
  const origin='http://127.0.0.1:'+server.address().port;
  const samples={};
  for(const name of Object.keys(roots)){
    const ctx=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2.5,isMobile:true,hasTouch:true,serviceWorkers:'block'});
    await ctx.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
    await ctx.addInitScript(()=>{globalThis.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'android'};});
    const page=await ctx.newPage();
    await page.goto(origin+'/'+name+'/probe.html');
    const pdfBase64=await page.evaluate(()=>{
      const c=document.createElement('canvas');c.width=800;c.height=15000;
      const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);
      ctx.font='bold 34px sans-serif';ctx.textAlign='center';ctx.fillStyle='#111';
      for(const y of [435,14300])ctx.fillText('HELLO WORLD',400,y);
      ctx.font='italic bold 35px "Liberation Sans", sans-serif';
      for(const [text,y] of [["I'M",7758],['READY',7800],['NOW!',7842]])ctx.fillText(text,400,y);
      ctx.font='bold 25px sans-serif';ctx.fillText('GO!',660,7804);
      ctx.fillStyle='#333';ctx.font='bold 28px sans-serif';ctx.fillText('ANOTHER LEVEL',400,11200);
      return c.toDataURL('image/jpeg',.97).split(',')[1];
    });
    const data=imagePdf(Buffer.from(pdfBase64,'base64'),800,15000).toString('base64');
    if(process.env.BW_CPU_THROTTLE){
      const cdp=await ctx.newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:Number(process.env.BW_CPU_THROTTLE)});
    }
    const result=await page.evaluate(async data=>{
      const pdfApi=await import(new URL('pdf.mjs',location.href));
      const {scanAround,nearestWord}=await import(new URL('hit-test.mjs',location.href));
      const blob=new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'application/pdf'});
      const started=performance.now(),pdf=await pdfApi.openPdf(blob),pg=await pdf.getPage(1),openMs=performance.now()-started;
      const source=pg.getViewport({scale:1}),results=[];
      for(const {y,expected} of [{y:422,expected:'HELLO WORLD'},{y:7786,expected:"I'M READY NOW"},{y:11190,expected:'ANOTHER LEVEL'}]){
        const point={x:.5,y:y/15000,width:390,height:390*15000/800,scale:1};
        const region=scanAround(point,false,true),start=performance.now();
        const result=await pdfApi.ocrJob(pg,()=>{},'en-comic',region,point).promise;
        const hit=nearestWord(result,point,'en-comic',14);
        const selected=hit?result.groups[hit.g].words.map(w=>w[0]).join(' '):'';
        results.push({expected,selected,all:result.groups.map(g=>g.words.map(w=>w[0]).join(' ')),ms:Math.round(performance.now()-start)});
      }
      const pool=pdfApi.nativeOcrStats?.();
      pdfApi.releaseNativeOcr?.();await pdf.destroy();
      return {source,openMs:Math.round(openMs),results,pool};
    },data);
    samples[name]=result;
    console.log(name,JSON.stringify(result));
    assert.equal(result.source.width,800);assert.equal(result.source.height,15000);
    if(name==='candidate'){
      assert.match(result.results[0].selected,/HELLO WORLD/i);
      assert.match(result.results[1].selected,/I['’]M READY NOW/i);
      assert.doesNotMatch(result.results[1].selected,/GO/i);
      assert.match(result.results[2].selected,/ANOTHER LEVEL/i);
      assert.equal(result.pool.created,1);
      assert.equal(result.pool.reused,2);
      assert.ok(requests.some(r=>r.which===name&&r.path==='vendor/tesseract-core-simd-lstm.wasm.js'),'SIMD core was requested');
    }
    await ctx.close();
  }
  if(samples.baseline){
    const sum=sample=>sample.results.reduce((n,r)=>n+r.ms,0);
    console.log('Three-tap benchmark, milliseconds:',JSON.stringify({
      baseline:sum(samples.baseline),candidate:sum(samples.candidate),
      speedup:Number((sum(samples.baseline)/sum(samples.candidate)).toFixed(2))
    }));
  }
}finally{await browser.close();server.close();}
