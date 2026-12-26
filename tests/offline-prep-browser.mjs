import assert from 'node:assert/strict';
import {epub} from './archive-fixtures.mjs';
export async function offlinePrepChecks(browser,url,open,networkOffline) {
  const ctx=await browser.newContext({viewport:{width:1100,height:800}});
  const page=await ctx.newPage();
  let calls=0;
  await ctx.route('https://api.mymemory.translated.net/**',async route=>{
    calls++;
    // Only synthetic fixture text reaches this mocked service.
    await route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},
      body:JSON.stringify({responseStatus:200,responseData:{translatedText:'ترجمه آزمایشی'}})});
  });
  try{
    await open(page);
    await page.locator('#settings').click();
    await page.locator('[data-settings-page=translation]').click();
    assert.equal(await page.locator('#online-permission').isChecked(),false);
    await page.locator('#auto-ocr').uncheck();
    await page.locator('#preferences [data-close]').click();
    await page.locator('#import-file').setInputFiles({name:'Offline preparation.epub',buffer:epub,mimeType:'application/epub+zip'});
    await page.locator('#import-target').selectOption('fa');
    await page.locator('#import-language .primary').click();
    await page.locator('#notice').filter({hasText:'Import complete.'}).waitFor();
    await page.locator('.hit[aria-label="reader"]').click();
    assert.equal(calls,0,'automatic online translation is off');
    await page.locator('#settings').click();
    await page.locator('[data-settings-page=translation]').click();
    assert.equal(await page.locator('#range-open').textContent(),'Prepare translations for offline reading');
    await page.locator('#range-open').click();
    await page.locator('#range-check').click();
    await page.locator('#range-send').waitFor();
    assert.equal(calls,0,'checking a range does not send text');
    await page.locator('#range-send').click();
    await page.locator('#range-status').filter({hasText:'Saved for offline reading'}).waitFor({timeout:45000});
    assert.ok(calls>0,'explicit confirmation requests translation');
    await page.locator('#range-dialog [data-close]').click();
    await page.locator('#settings').click();
    await page.locator('[data-settings-page=translation]').click();
    assert.equal(await page.locator('#online-permission').isChecked(),false,'range preparation does not toggle automatic translation');
    await page.locator('#preferences [data-close]').click();
    const count=calls;
    await networkOffline(ctx,true);
    await page.reload();
    await page.locator('#sheet[data-page="1"]').waitFor();
    await page.locator('#settings').click();
    await page.locator('[data-settings-page=reading]').click();
    await page.locator('button[data-view=both]').click();
    await page.locator('#page-fa').filter({hasText:'ترجمه آزمایشی'}).waitFor();
    assert.equal(calls,count);
    console.log('Offline preparation: local check, explicit synthetic translation, cache survives reload offline, automatic translation stays off');
  } finally {await networkOffline(ctx,false);await ctx.close();}
}
