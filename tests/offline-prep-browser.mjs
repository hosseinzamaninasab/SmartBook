import assert from 'node:assert/strict';
import {epub} from './archive-fixtures.mjs';
export async function offlinePrepChecks(browser,url,open,networkOffline) {
  const ctx=await browser.newContext({viewport:{width:1100,height:800}});
  const page=await ctx.newPage();
  let calls=0, offlinePhase=false, offlineAttempts=0;
  page.on('request',request=>{
    if(offlinePhase && request.url().startsWith('https://api.mymemory.translated.net/'))offlineAttempts++;
  });
  await ctx.route('https://api.mymemory.translated.net/**',async route=>{
    calls++;
    if(offlinePhase)return route.abort('internetdisconnected');
    // Only synthetic fixture text reaches this mocked service.
    await route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},
      body:JSON.stringify({responseStatus:200,responseData:{translatedText:'ترجمه آزمایشی'}})});
  });
  try{
    await open(page);
    await page.locator('#settings').click();
    await page.locator('[data-settings-page=translation]').click();
    assert.equal(await page.locator('#online-permission').isChecked(),true);
    assert.equal(await page.locator('#save-offline-translations').isChecked(),false);
    await page.locator('#auto-ocr').uncheck();
    await page.locator('#preferences [data-close]').click();
    await page.locator('#import-file').setInputFiles({name:'Offline preparation.epub',buffer:epub,mimeType:'application/epub+zip'});
    await page.locator('#import-target').selectOption('fa');
    await page.locator('#import-language .primary').click();
    await page.locator('#notice').filter({hasText:'Import complete.'}).waitFor();
    await page.locator('.hit[aria-label="reader"]').click();
    await page.locator('#meaning').filter({hasText:'ترجمه آزمایشی'}).waitFor();
    assert.equal(calls,1,'word translates immediately by default');
    const batches=()=>page.evaluate(async()=> (await (await import('./storage.mjs')).all('batches')).length);
    assert.equal(await batches(),0,'word is not automatically stored');
    await Promise.all([page.waitForResponse(r=>r.url().startsWith('https://api.mymemory.translated.net/get')),page.locator('[data-mode=sentence]').click()]);
    await page.locator('#meaning').filter({hasText:'ترجمه آزمایشی'}).waitFor();
    assert.equal(calls,2,'sentence translates immediately');
    await Promise.all([page.waitForResponse(r=>r.url().startsWith('https://api.mymemory.translated.net/get')),page.locator('[data-mode=paragraph]').click()]);
    await page.locator('#meaning').filter({hasText:'ترجمه آزمایشی'}).waitFor();
    assert.equal(calls,3,'paragraph translates immediately without confirmation');
    assert.equal(await batches(),0,'paragraph is not automatically stored');
    await page.locator('#settings').click();
    await page.locator('[data-settings-page=translation]').click();
    await page.locator('#save-offline-translations').check();
    await page.locator('#preferences [data-close]').click();
    await Promise.all([page.waitForResponse(r=>r.url().startsWith('https://api.mymemory.translated.net/get')),page.locator('[data-mode=word]').click()]);
    await page.locator('#meaning').filter({hasText:'ترجمه آزمایشی'}).waitFor();
    assert.equal(calls,4,'translation still immediate when saving enabled');
    await page.waitForFunction(async()=> (await (await import('./storage.mjs')).all('batches')).length===1);
    assert.equal(await batches(),1,'future selected translation is stored');
    await page.reload();
    await page.locator('.hit[aria-label="reader"]').click();
    await page.locator('#meaning').filter({hasText:'ترجمه آزمایشی'}).waitFor();
    assert.equal(calls,4,'saved word reused across reload');
    await page.locator('#settings').click();
    await page.locator('[data-settings-page=translation]').click();
    assert.equal(await page.locator('#save-offline-translations').isChecked(),true);
    await page.locator('#save-offline-translations').uncheck();
    await page.locator('#online-permission').uncheck();
    await page.locator('#preferences [data-close]').click();
    const initialCalls=calls;
    await page.locator('#settings').click();
    await page.locator('[data-settings-page=translation]').click();
    assert.equal(await page.locator('#range-open').textContent(),'Prepare translations for offline reading');
    await page.locator('#range-open').click();
    await page.locator('#range-check').click();
    await page.locator('#range-send').waitFor();
    assert.equal(calls,initialCalls,'checking a range does not send text');
    await page.locator('#range-send').click();
    await page.locator('#range-status').filter({hasText:'Saved for offline reading'}).waitFor({timeout:45000});
    assert.ok(calls>initialCalls,'explicit confirmation requests translation');
    await page.locator('#range-dialog [data-close]').click();
    await page.locator('#settings').click();
    await page.locator('[data-settings-page=translation]').click();
    assert.equal(await page.locator('#online-permission').isChecked(),false,'range preparation does not toggle automatic translation');
    assert.equal(await page.locator('#save-offline-translations').isChecked(),false,'range preparation does not change save preference');
    await page.locator('#preferences [data-close]').click();
    const count=calls;
    offlinePhase=true;
    await networkOffline(ctx,true);
    // Firefox's Playwright request interception can prevent service-worker
    // navigations when native offline emulation is enabled, even though all
    // shell assets are cached. Stop interception only once the browser itself
    // is offline, and keep the request observer to detect any attempted API
    // call. WebKit's disconnected-origin simulation keeps the aborting route.
    if(!await page.evaluate(()=>navigator.onLine)){
      await ctx.unrouteAll({behavior:'wait'});
      assert.equal(await page.evaluate(()=>navigator.onLine),false);
    }
    await page.reload();
    await page.locator('#sheet[data-page="1"]').waitFor();
    await page.locator('#settings').click();
    await page.locator('[data-settings-page=reading]').click();
    await page.locator('button[data-view=both]').click();
    await page.locator('#page-fa').filter({hasText:'ترجمه آزمایشی'}).waitFor();
    assert.equal(calls,count);
    assert.equal(offlineAttempts,0,'offline restore made no new translation request');
    console.log('Tap word, sentence, paragraph auto-translated; no storage by default; opt-in saves, reload reuses; explicit range preparation works independently');
  } finally {await networkOffline(ctx,false);await ctx.close();}
}
