window.__bwSmoke=null;
(async()=>{
  let pdf;
  try {
    const local=path=>new URL(path,location.href).href;
    const plugin=Capacitor.Plugins.BookWormNative;
    const info=await plugin.info();
    const file=await plugin.beginExport({filename:'smoke.txt',mimeType:'text/plain',size:3});
    const staged=await plugin.appendExport({token:file.token,offset:0,base64:'YWJj'});
    await plugin.cancelExport({token:file.token});
    const model=await fetch(local('./vendor/eng.traineddata'));
    const storage=await import(local('./storage.mjs'));
    await storage.put('prefs',{key:'android-smoke',value:'ok'});
    const stored=await storage.get('prefs','android-smoke');
    await storage.remove('prefs','android-smoke');
    const {ocrJob,openPdf,nativeOcrStats,releaseNativeOcr}=await import(local('./pdf.mjs'));
    const {scanAround,nearestWord}=await import(local('./hit-test.mjs'));
    await document.fonts.load('50px Vazirmatn');
    const canvas=document.createElement('canvas');
    canvas.width=800;canvas.height=15000;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,800,15000);
    ctx.textAlign='center';ctx.fillStyle='#111';ctx.font='bold 34px sans-serif';
    ctx.fillText('HELLO WORLD',400,435);
    ctx.font='italic bold 35px sans-serif';
    for(const [text,y] of [["I'M",7758],['READY',7800],['NOW!',7842]])ctx.fillText(text,400,y);
    ctx.font='bold 25px sans-serif';ctx.fillText('GO!',660,7804);
    ctx.fillStyle='#333';ctx.font='bold 28px sans-serif';ctx.fillText('ANOTHER LEVEL',400,11200);
    const jpeg=Uint8Array.from(atob(canvas.toDataURL('image/jpeg',.97).split(',')[1]),c=>c.charCodeAt(0));
    canvas.width=canvas.height=0;
    // A real, image-only PDF with the same tall dimensions as the reported file.
    const enc=new TextEncoder(),w=800,h=15000;
    const stream=enc.encode('q '+w+' 0 0 '+h+' 0 0 cm /Im0 Do Q\n');
    const objects=[
      [enc.encode('<< /Type /Catalog /Pages 2 0 R >>')],
      [enc.encode('<< /Type /Pages /Kids [3 0 R] /Count 1 >>')],
      [enc.encode('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+w+' '+h+'] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>')],
      [enc.encode('<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n'),jpeg,enc.encode('\nendstream')],
      [enc.encode('<< /Length '+stream.length+' >>\nstream\n'),stream,enc.encode('endstream')]
    ];
    const chunks=[enc.encode('%PDF-1.4\n')],offsets=[0];let cursor=chunks[0].length;
    for(let i=0;i<objects.length;i++){
      offsets.push(cursor);const parts=[enc.encode((i+1)+' 0 obj\n'),...objects[i],enc.encode('\nendobj\n')];
      chunks.push(...parts);cursor+=parts.reduce((sum,part)=>sum+part.length,0);
    }
    chunks.push(enc.encode('xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+cursor+'\n%%EOF\n'));
    const started=performance.now();
    pdf=await openPdf(new Blob(chunks,{type:'application/pdf'}));const pg=await pdf.getPage(1);
    const size=pg.getViewport({scale:1}),openMs=Math.round(performance.now()-started);
    const reads=[];
    for(const [y,expected] of [[422,'HELLO WORLD'],[7786,"I'M READY NOW"],[11190,'ANOTHER LEVEL']]){
      const point={x:.5,y:y/15000,width:390,height:390*15000/800,scale:1};
      const began=performance.now();
      const result=await ocrJob(pg,()=>{},'en-comic',scanAround(point,false,true),point).promise;
      const hit=nearestWord(result,point,'en-comic',14);
      const selected=hit?result.groups[hit.g].words.map(word=>word[0]).join(' '):'';
      reads.push({expected,selected,ms:Math.round(performance.now()-began)});
    }
    const beforePersian=nativeOcrStats();
    await pdf.destroy();pdf=null;
    const pageFor={pageNumber:1,getViewport:({scale})=>({width:980*scale,height:520*scale}),render:({canvasContext:c,viewport:v})=>{
      const scale=v.width/980;c.fillStyle='#fff';c.fillRect(0,0,v.width,v.height);c.fillStyle='#000';
      c.font=(50*scale)+'px Vazirmatn';c.textAlign='right';c.direction='rtl';
      ['سلام دنیا','این یک کتاب است','مطالعه کتاب'].forEach((line,i)=>c.fillText(line,900*scale,(140+i*130)*scale));
      return {promise:Promise.resolve(),cancel(){}};
    }};
    const persianStart=performance.now(),fa=await ocrJob(pageFor,()=>{},'fa').promise;
    const faText=fa.groups.flatMap(g=>g.words.map(w=>w[0])).join(' ');
    const stats=nativeOcrStats();releaseNativeOcr();
    window.__bwSmokeText=JSON.stringify({openMs,reads,persian:faText,persianMs:Math.round(performance.now()-persianStart),beforePersian,stats});
    window.__bwSmoke=Boolean(info.version==='2.3.0-beta.2' && staged.written===3 && model.ok &&
      isSecureContext && stored.value==='ok' && !navigator.serviceWorker?.controller &&
      size.width===800 && size.height===15000 &&
      /HELLO WORLD/i.test(reads[0].selected) && /I['’]M READY NOW/i.test(reads[1].selected) &&
      !/GO/i.test(reads[1].selected) && /ANOTHER LEVEL/i.test(reads[2].selected) &&
      faText.includes('سلام') && beforePersian.created===1 && beforePersian.reused===2 && stats.created===2);
  }catch(e){window.__bwSmoke=false;window.__bwSmokeError=String(e);}
  finally{if(pdf)await pdf.destroy().catch(()=>{});}
})();
true;
