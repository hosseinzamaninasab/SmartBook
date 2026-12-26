import assert from 'node:assert/strict';
import {zip} from './archive-fixtures.mjs';
export async function persianOcrChecks(page) {
  const png=await page.evaluate(async()=>{
    await document.fonts.load('50px Vazirmatn');
    const c=document.createElement('canvas');c.width=980;c.height=520;
    const cx=c.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,c.width,c.height);
    cx.fillStyle='#000';cx.font='50px Vazirmatn';cx.direction='rtl';cx.textAlign='right';
    cx.fillText('سلام دنیا',900,140);
    cx.fillText('این یک کتاب است',900,270);
    cx.fillText('مطالعه کتاب',900,400);
    return c.toDataURL('image/png').split(',')[1];
  });
  const cbz=zip({'page01.png':Buffer.from(png,'base64')});
  await page.locator('#import-file').setInputFiles({name:'Synthetic Persian.cbz',buffer:cbz,mimeType:'application/zip'});
  await page.locator('#import-layout').selectOption('study');
  await page.locator('#source-language').selectOption('fa');
  await page.locator('#import-target').selectOption('en');
  await page.locator('#import-language .primary').click();
  await page.locator('#notice').filter({hasText:'Import complete.'}).waitFor();
  await page.locator('#process').click();
  await page.locator('.hit[aria-label="سلام"]').waitFor({timeout:60000});
  await page.locator('.hit[aria-label="سلام"]').click();
  await page.locator('#term').filter({hasText:'سلام'}).waitFor();
  assert.equal(await page.locator('#term').textContent(),'سلام');
  console.log('Persian OCR: bundled model recognized and selected synthetic Persian text offline');
}
