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
    const {nativeComicStats}=await import(local('./native-comic-ocr.mjs'));
    const {createSessionTranslationCache,createTranslationConnection,translateParts}=await import(local('./online.mjs'));
    let requests=0,heads=0;
    const cache=createSessionTranslationCache();
    const warm=createTranslationConnection(async (url,options)=>{
      if(url==='https://api.mymemory.translated.net/get'&&options.method==='HEAD'&&!options.body)heads++;
      return new Response(null);
    });
    await warm.warm();await warm.warm();
    const mocked=async()=>{requests++;await new Promise(r=>setTimeout(r,200));return Response.json({responseStatus:200,responseData:{translatedText:'کتاب'}});};
    const coldStart=performance.now();
    const firstTranslation=await translateParts(['Book'],'en','fa',null,null,mocked,cache);
    const coldTranslationMs=Math.round(performance.now()-coldStart);
    const warmStart=performance.now();
    const repeatedTranslation=await translateParts(['Book'],'en','fa',null,null,mocked,cache);
    const repeatedTranslationMs=Math.round(performance.now()-warmStart);
    cache.clear();
    const cacheWorks=heads===1&&requests===1&&firstTranslation==='کتاب'&&repeatedTranslation==='کتاب'&&cache.size()===0;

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
    // Closed black speech balloon with white condensed three-line text.
    ctx.fillStyle='#777';ctx.fillRect(0,9000,800,550);
    ctx.fillStyle='#080808';ctx.beginPath();
    for(const [x,y] of [[225,9140],[400,9070],[575,9140],[575,9320],[400,9390],[225,9320]])ctx.lineTo(x,y);
    ctx.closePath();ctx.fill();
    ctx.fillStyle='#fff';ctx.font='bold 30px sans-serif';
    for(const [text,y] of [['WAIT FOR ME',9195],['THE DOOR IS',9237],['OPEN NOW!',9279]])ctx.fillText(text,400,y);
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
    const reads=[],baseline=[];
    const examples=[[422,'HELLO WORLD'],[7786,"I'M READY NOW"],[11190,'ANOTHER LEVEL'],[9225,'WAIT FOR ME THE DOOR IS OPEN NOW']];
    for(const [y,expected] of examples.slice(0,3)){
      const point={x:.5,y:y/15000,width:390,height:390*15000/800,scale:1};
      const began=performance.now();
      const result=await ocrJob(pg,()=>{},'en-comic',scanAround(point,false,true),point,false).promise;
      const hit=nearestWord(result,point,'en-comic',14);
      baseline.push({expected,selected:hit?result.groups[hit.g].words.map(w=>w[0]).join(' '):'',ms:Math.round(performance.now()-began)});
    }
    const beforePersian=nativeOcrStats();
    releaseNativeOcr();
    for(const [y,expected] of examples){
      const point={x:.5,y:y/15000,width:390,height:390*15000/800,scale:1};
      const began=performance.now();
      const result=await ocrJob(pg,()=>{},'en-comic',scanAround(point,false,true),point).promise;
      const hit=nearestWord(result,point,'en-comic',14);
      const selected=hit?result.groups[hit.g].words.map(word=>word[0]).join(' '):'';
      reads.push({expected,selected,method:result.method,ms:Math.round(performance.now()-began),stats:nativeComicStats()});
    }
    // The actual mobile app must override Android's green popup; exercise the
    // real select, all selectable palettes, and the navigation button location.
    const settings=document.querySelector('#settings');settings.click();
    const select=document.querySelector('#interface-language'),menu=document.querySelector('#native-select-menu');
    const root=document.documentElement;
    const originalPalette=root.dataset.palette,originalDark=root.classList.contains('dark');
    const themes=[];
    for(const palette of ['emerald','terracotta','neon','amber','ocean','plum']){
      root.dataset.palette=palette;
      for(const dark of [false,true]){
        root.classList.toggle('dark',dark);select.click();
        const option=menu.querySelector('.native-select-option');
        const style=getComputedStyle(option);
        const probe=document.createElement('span');probe.style.backgroundColor='var(--wash)';document.body.append(probe);
        const matches=style.backgroundColor===getComputedStyle(probe).backgroundColor;probe.remove();
        themes.push(menu.open&&matches&&menu.querySelectorAll('.native-select-option').length===10);
        menu.close();await new Promise(r=>setTimeout(r,25));
      }
    }
    root.dataset.palette=originalPalette;root.classList.toggle('dark',originalDark);
    select.click();menu.querySelectorAll('.native-select-option')[1].click();
    const changeWorks=select.value==='fa'&&root.lang.startsWith('fa');
    await new Promise(r=>setTimeout(r,25));
    select.click();menu.querySelectorAll('.native-select-option')[0].click();
    const backLocated=!!document.querySelector('.head-actions #comic-return');
    document.querySelector('#preferences').close();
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
    window.__bwSmokeText=JSON.stringify({openMs,reads,baseline,themes,changeWorks,backLocated,cacheWorks,coldTranslationMs,repeatedTranslationMs,persian:faText,persianMs:Math.round(performance.now()-persianStart),beforePersian,stats});
    window.__bwSmoke=Boolean(info.version==='2.3.0-beta.4' && staged.written===3 && model.ok &&
      isSecureContext && cacheWorks && stored.value==='ok' && !navigator.serviceWorker?.controller &&
      size.width===800 && size.height===15000 &&
      /HELLO WORLD/i.test(reads[0].selected) && /I['’]M READY NOW/i.test(reads[1].selected) &&
      !/GO/i.test(reads[1].selected) && /ANOTHER LEVEL/i.test(reads[2].selected) &&
      /WAIT FOR ME THE DOOR IS OPEN NOW/i.test(reads[3].selected) && reads[3].method==='eng-comic-ocr-v8' && reads[3].stats.isolated &&
      reads.slice(0,3).filter(r=>r.method==='eng-comic-ocr-v8').length>=2 && themes.every(Boolean) && changeWorks && backLocated &&
      faText.includes('سلام') && beforePersian.created===1 && beforePersian.reused===2);
  }catch(e){window.__bwSmoke=false;window.__bwSmokeError=String(e);}
  finally{if(pdf)await pdf.destroy().catch(()=>{});}
})();
true;
