import assert from 'node:assert/strict';
// Single image-only PDF created from original synthetic pixels, never a real book.
export function imagePdf(jpeg,w,h){
  const stream=Buffer.from('q '+w+' 0 0 '+h+' 0 0 cm /Im0 Do Q\n');
  const obj=[
    Buffer.from('<< /Type /Catalog /Pages 2 0 R >>'),
    Buffer.from('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'),
    Buffer.from('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+w+' '+h+'] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>'),
    Buffer.concat([Buffer.from('<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n'),jpeg,Buffer.from('\nendstream')]),
    Buffer.concat([Buffer.from('<< /Length '+stream.length+' >>\nstream\n'),stream,Buffer.from('endstream')])
  ];
  const chunks=[Buffer.from('%PDF-1.4\n')],offsets=[0];let cursor=chunks[0].length;
  for(let i=0;i<obj.length;i++){
    offsets.push(cursor);const part=Buffer.concat([Buffer.from((i+1)+' 0 obj\n'),obj[i],Buffer.from('\nendobj\n')]);chunks.push(part);cursor+=part.length;
  }
  chunks.push(Buffer.from('xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+cursor+'\n%%EOF\n'));
  return Buffer.concat(chunks);
}
export async function webtoonChecks(page){
  const source=await page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=800;c.height=15000;
    const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
    ctx.font='bold 34px sans-serif';ctx.textAlign='center';ctx.fillStyle='#111';
    for (const y of [435,14300])ctx.fillText('HELLO WORLD',400,y);
    // Liberation Sans italic is a regression case: the OCR engine can read
    // the short first line correctly but report only ~66 confidence.
    ctx.font='italic bold 35px "Liberation Sans", sans-serif';
    for(const [text,y] of [["I'M",7758],['READY',7800],['NOW!',7842]])ctx.fillText(text,400,y);
    ctx.font='bold 25px sans-serif';ctx.fillText('GO!',660,7804);
    ctx.fillStyle='#007caa';ctx.fillRect(0,180,800,20);
    return c.toDataURL('image/jpeg',.97).split(',')[1];
  });
  const pdf=imagePdf(Buffer.from(source,'base64'),800,15000);
  await page.locator('#import-file').setInputFiles({name:'Synthetic long strip.pdf',buffer:pdf,mimeType:'application/pdf'});
  await page.locator('#import-layout').waitFor();
  assert.equal(await page.locator('#import-layout').inputValue(),'webtoon');
  assert.equal(await page.locator('#source-language').inputValue(),'en-comic');
  await page.locator('#import-language .primary').click();
  await page.locator('#comic-deck .page-tile canvas').first().waitFor({timeout:30000});
  const first=await page.locator('#comic-deck .page-tile canvas').first().evaluate(c=>[c.width,c.height]);
  assert.ok(first[0]>=800&&first[1]<=1200,'source-width bands '+first);
  const marker=await page.locator('#comic-deck .page-tile canvas').first().evaluate(c=>{
    const d=c.getContext('2d').getImageData(Math.floor(c.width/2),Math.floor(190*c.width/800),1,1).data;
    return [...d];
  });
  assert.ok(marker[2]>130&&marker[0]<50&&marker[1]>90,'source stripe is visible '+marker);
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>document.querySelector('.comic-page')?.getBoundingClientRect().width<390);
  await page.locator('#comic-deck .page-tile canvas').first().waitFor({timeout:30000});
  assert.ok(await page.locator('#comic-deck .page-tile canvas').first().evaluate(c=>c.width>=800));
  await page.evaluate(()=>{
    const scroll=document.querySelector('#scroll'),frame=document.querySelector('.comic-page');
    scroll.scrollTop=frame.getBoundingClientRect().height*(7800/15000)-300;
  });
  // Wait for the band at the middle of the source, not a stale first-page canvas.
  await page.waitForFunction(()=>{
    const root=document.querySelector('#scroll').getBoundingClientRect();
    return [...document.querySelectorAll('.page-tile canvas')].some(c=>{const r=c.getBoundingClientRect();return r.top<root.top+320&&r.bottom>root.top+240;});
  },undefined,{timeout:30000});
  const point=await page.locator('.comic-page').evaluate(frame=>{
    const r=frame.getBoundingClientRect();return {x:r.left+r.width*.5,y:r.top+r.height*(7786/15000)};
  });
  // Clicking the bubble automatically enters study at the same source position.
  await page.mouse.click(point.x,point.y);
  await page.locator('#sheet[data-page="1"] .page-tile canvas').first().waitFor({timeout:30000});
  await page.locator('#term').filter({hasText:/READY/i}).waitFor({timeout:60000});
  await page.locator('[data-mode=paragraph]').click();
  await page.locator('#term').filter({hasText:/I['’]M READY NOW!/i}).waitFor({timeout:15000});
  assert.ok(!/GO!?/i.test(await page.locator('#term').textContent()),'adjacent bubble excluded');
  await page.locator('#comic-return').click();
  await page.locator('#comic-deck .page-tile canvas').first().waitFor({timeout:30000});
  assert.ok(await page.evaluate(()=>document.querySelector('#scroll').scrollTop>1000),'reading position returned');
  assert.ok(await page.locator('#comic-deck .page-tile canvas').count()<=6,'bounded resident tiles');
  assert.equal(await page.evaluate(async()=>{const {get,storedPdf}=await import('./storage.mjs');const {sha256}=await import('./packages.mjs');const key=(await get('prefs','active')).value;const source=await storedPdf(key);return await sha256(source.toBlob?await source.toBlob():source)===key;}),true);
  await page.setViewportSize({width:1366,height:900});
  console.log('long image-only PDF: auto layout, HiDPI bands, complete three-line bubble on a mobile tap, neighboring bubble excluded, position, source integrity passed');
}
