import assert from 'node:assert/strict';
import {EventEmitter,once} from 'node:events';
import {epub} from './archive-fixtures.mjs';
export async function offlinePrepChecks(browser,url,open,networkOffline, inPageMock=false) {
  const ctx=await browser.newContext({viewport:{width:1100,height:800}});
  const page=await ctx.newPage();
  let calls=0, offlinePhase=false, offlineAttempts=0, escapedRequests=0;
  const responses=new EventEmitter();
  function recordCall(){
    calls++;
    if(offlinePhase)offlineAttempts++;
    responses.emit('translation');
  }
  page.on('request',request=>{
    if(!request.url().startsWith('https://api.mymemory.translated.net/'))return;
    if(inPageMock)escapedRequests++;
    if(offlinePhase)offlineAttempts++;
  });
  const payload={responseStatus:200,responseData:{translatedText:'ترجمه آزمایشی'}};
  if(inPageMock){
    // WebKit does not route every cross-origin Fetch from service-worker
    // controlled pages through Playwright. Mock precisely this provider at
    // the JS Fetch boundary in the isolated test context; the server also
    // sets connect-src 'self' to guarantee no external network traffic.
    await ctx.exposeBinding('bookWormTestTranslation',(_source,request)=>{
      const target=new URL(request.url);
      assert.equal(target.origin,'https://api.mymemory.translated.net');
      assert.equal(target.pathname,'/get');
      assert.equal(request.method,'GET');
      assert.equal(request.credentials,'omit');
      assert.equal(request.cache,'no-store');
      assert.equal(request.referrerPolicy,'no-referrer');
      assert.equal(target.searchParams.get('langpair'),'en|fa');
      assert.ok(target.searchParams.get('q'));
      recordCall();
      return offlinePhase?null:payload;
    });
    await ctx.addInitScript(()=>{
      const nativeFetch=window.fetch.bind(window);
      window.fetch=async(input,init)=>{
        const target=new URL(input instanceof Request?input.url:String(input),location.href);
        if(target.origin!=='https://api.mymemory.translated.net')return nativeFetch(input,init);
        const r=new Request(input,init);
        if(r.signal.aborted)throw new DOMException('Aborted','AbortError');
        const reply=await window.bookWormTestTranslation({url:r.url,method:r.method,credentials:r.credentials,cache:r.cache,referrerPolicy:r.referrerPolicy});
        if(r.signal.aborted)throw new DOMException('Aborted','AbortError');
        if(!reply)throw new TypeError('Offline translation request');
        return new Response(JSON.stringify(reply),{status:200,headers:{'Content-Type':'application/json; charset=utf-8'}});
      };
    });
  }else await ctx.route('https://api.mymemory.translated.net/**',async route=>{
    recordCall();
    if(offlinePhase)return route.abort('internetdisconnected');
    // Only synthetic fixture text reaches this mocked service.
    await route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(payload)});
  });
  const nextResponse=()=>inPageMock?once(responses,'translation',{signal:AbortSignal.timeout(30000)})
    :page.waitForResponse(r=>r.url().startsWith('https://api.mymemory.translated.net/get'));
  try{
    await open(page);
    if(inPageMock)assert.ok((await page.evaluate(async()=> (await fetch('./index.html')).headers.get('content-security-policy')))?.includes("connect-src 'self'"),
      'WebKit provider mock must be isolated from external network traffic');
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
    await Promise.all([nextResponse(),page.locator('[data-mode=sentence]').click()]);
    await page.locator('#meaning').filter({hasText:'ترجمه آزمایشی'}).waitFor();
    assert.equal(calls,2,'sentence translates immediately');
    await Promise.all([nextResponse(),page.locator('[data-mode=paragraph]').click()]);
    await page.locator('#meaning').filter({hasText:'ترجمه آزمایشی'}).waitFor();
    assert.equal(calls,3,'paragraph translates immediately without confirmation');
    assert.equal(await batches(),0,'paragraph is not automatically stored');
    await page.locator('#settings').click();
    await page.locator('[data-settings-page=translation]').click();
    await page.locator('#save-offline-translations').check();
    await page.locator('#preferences [data-close]').click();
    await Promise.all([nextResponse(),page.locator('[data-mode=word]').click()]);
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
    assert.equal(escapedRequests,0,'no provider request escaped the WebKit mock');
    console.log('Tap word, sentence, paragraph auto-translated; no storage by default; opt-in saves, reload reuses; explicit range preparation works independently');
  } finally {await networkOffline(ctx,false);await ctx.close();}
}
