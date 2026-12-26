import assert from 'node:assert/strict';
import {zip} from './archive-fixtures.mjs';
export async function comicChecks(page) {
  // Synthetic artwork only, with portrait, landscape and long-strip pages.
  const images=await page.evaluate(()=>{
    const make=(w,h,seed)=>{
      const c=document.createElement('canvas');c.width=w;c.height=h;
      const x=c.getContext('2d');x.fillStyle='#efe5c4';x.fillRect(0,0,w,h);
      for(let y=20;y<h-20;y+=Math.max(100,Math.min(500,h/4))){
        x.fillStyle=['#486672','#8f4439','#66794d','#654f79'][seed%4];x.fillRect(15,y,w-30,Math.min(h-y-15,200));
        x.fillStyle='#fff';x.font='bold 30px sans-serif';x.fillText('DEMO '+seed,28,y+50);
      }
      return c.toDataURL('image/png').split(',')[1];
    };
    return [make(480,720,1),make(900,480,2),make(480,2200,3)];
  });
  const files={};
  for(let n=1;n<=26;n++)files[(n<=13?'Chapter 1/':'Chapter 2/')+String(n).padStart(2,'0')+'.png']=Buffer.from(images[n===4?1:n>=9?2:0],'base64');
  const buffer=zip(files);
  await page.locator('#import-file').setInputFiles({name:'Synthetic comic.cbz',buffer,mimeType:'application/zip'});
  await page.locator('#import-layout').waitFor();
  assert.equal(await page.locator('#import-layout').inputValue(),'manga');
  await page.locator('#import-language .primary').click();
  await page.locator('#comic-deck .comic-page[data-page="1"] canvas').waitFor();
  assert.equal(await page.locator('#comic-deck').getAttribute('data-direction'),'rtl');
  assert.equal(await page.locator('#sheet').isVisible(),false);
  await page.locator('#scroll').focus();await page.keyboard.press('ArrowLeft');
  await page.locator('#comic-deck .comic-page[data-page="2"] canvas').waitFor();
  await page.locator('#comic-layout-open').click();
  await page.locator('#comic-mode').selectOption('spread');
  await page.locator('#comic-apply').click();
  await page.locator('#comic-deck .comic-page[data-page="3"] canvas').waitFor();
  if(process.env.COMIC_DESKTOP_SCREENSHOT)await page.screenshot({path:process.env.COMIC_DESKTOP_SCREENSHOT});
  assert.equal(await page.locator('#comic-deck').getAttribute('data-pair'),'2');
  assert.equal(await page.locator('#comic-deck').evaluate(e=>getComputedStyle(e).flexDirection),'row-reverse');
  await page.locator('#next').click();
  await page.locator('#comic-deck .comic-page[data-page="4"] canvas').waitFor();
  assert.equal(await page.locator('#comic-deck .comic-page').count(),1);
  await page.locator('#next').click();
  await page.locator('#comic-deck .comic-page[data-page="6"] canvas').waitFor();
  await page.locator('#prev').click();
  await page.locator('#comic-deck .comic-page[data-page="4"] canvas').waitFor();
  await page.locator('#next').click();
  await page.locator('#comic-deck .comic-page[data-page="6"] canvas').waitFor();
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>document.querySelector('#comic-deck').dataset.pair==='1');
  await page.locator('#comic-deck .comic-page[data-page="5"] canvas').waitFor();
  assert.equal(await page.locator('#comic-deck .comic-page').count(),1);
  await page.locator('#comic-layout-open').click();
  if(process.env.COMIC_SETTINGS_SCREENSHOT)await page.screenshot({path:process.env.COMIC_SETTINGS_SCREENSHOT});
  await page.locator('[data-comic-preset="webtoon"]').click();
  await page.locator('#comic-deck[data-mode="strip"] canvas').first().waitFor();
  await page.locator('#page').fill('12');await page.locator('#page').press('Enter');
  try { await page.locator('#comic-deck .comic-page[data-page="12"] canvas').waitFor({timeout:15000}); } catch(e) { console.error('jump state',await page.evaluate(()=>({page:document.querySelector('#page').value,notice:document.querySelector('#notice').textContent,mode:document.querySelector('#comic-deck').dataset.mode,children:[...document.querySelectorAll('.comic-page')].map(f=>[f.dataset.page,!!f.querySelector('canvas'),Math.round(f.getBoundingClientRect().top)]),scroll:document.querySelector('#scroll').scrollTop}))); throw e; }
  await page.waitForFunction(()=>document.querySelector('#page').value==='12');
  await page.evaluate(()=>{
    const sc=document.querySelector('#scroll'),f=document.querySelector('.comic-page[data-page="12"]');
    sc.scrollTop+=f.getBoundingClientRect().height*.33;
  });
  await page.waitForFunction(async()=>{
    const s=await import('./storage.mjs'),id=(await s.get('prefs','active')).value,book=await s.get('books',id);
    return book.progress?.page===12&&book.progress?.offset>.25&&book.progress?.offset<.5;
  });
  assert.ok(await page.locator('#comic-deck .comic-page').count()<=21);
  assert.ok(await page.locator('#comic-deck canvas').count()<=7);
  await page.locator('#comic-bookmark').click();
  await page.locator('#comic-bookmark[aria-pressed="true"]').waitFor();
  await page.reload();
  await page.locator('#comic-deck[data-mode="strip"] .comic-page[data-page="12"] canvas').waitFor();
  await page.locator('#comic-bookmark[aria-pressed="true"]').waitFor();
  const offset=await page.evaluate(()=>{
    const a=document.querySelector('#scroll').getBoundingClientRect(),b=document.querySelector('.comic-page[data-page="12"]').getBoundingClientRect();
    return (a.top-b.top)/b.height;
  });
  assert.ok(offset>.2&&offset<.52,'restored strip position: '+offset);
  assert.equal(await page.evaluate(async()=>{
    const s=await import('./storage.mjs'),p=await import('./packages.mjs'),id=(await s.get('prefs','active')).value;
    const book=await s.get('books',id),data=await p.readPackage(await p.exportBook(book));
    return data.book.comic.mode==='strip'&&data.book.comic.bookmarks.includes(12)&&data.book.toc.length===2&&data.backup.progress.offset>.2;
  }),true);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'mobile root overflow');
  if(process.env.COMIC_SCREENSHOT)await page.screenshot({path:process.env.COMIC_SCREENSHOT});
  await page.locator('#full').click();
  await page.locator('html.comic-immersive').waitFor();
  assert.equal(await page.locator('#comic-tools').isVisible(),false);
  await page.locator('#comic-exit-focus').click();
  await page.locator('#comic-tools').waitFor();
  await page.locator('#comic-study').click();
  await page.locator('#sheet[data-page="12"] canvas').waitFor();
  assert.equal(await page.locator('#comic-deck').isVisible(),false);
  await page.setViewportSize({width:1366,height:900});
  console.log('comic layouts, wide spread, reading order, small screen, strip restore, bookmarks, backup and Study passed');
}
