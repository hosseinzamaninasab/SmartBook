import {offlinePrepChecks} from './offline-prep-browser.mjs';
import {persianOcrChecks} from './persian-browser.mjs';
import {settingsChecks} from './settings-browser.mjs';
import {webtoonChecks} from './webtoon-browser.mjs';
import {archiveChecks} from './archive-browser.mjs';
import {comicChecks} from './comic-browser.mjs';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, extname, resolve, sep} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {readPackage, sha256} from '../app/packages.mjs';
import {lookup,selection} from '../app/translation.mjs';

const dep = process.env.SMARTBOOK_PLAYWRIGHT;
const {chromium,firefox,webkit,devices} = dep ? await import(pathToFileURL(dep).href) : await import('playwright');
const fixture = process.env.SMARTBOOK_FIXTURE;
const dist = process.env.SMARTBOOK_DIST || resolve(fileURLToPath(new URL('../dist/',import.meta.url)));
const browsers = {chromium,firefox,webkit};
const names = (process.env.SMARTBOOK_BROWSERS || 'chromium,firefox,webkit').split(',');
const base = '/SmartBook/';
const requests = [];
let revision = 1, transportOffline = false, localProviderOnly = false;
const types = {'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css',
  '.png':'image/png','.webmanifest':'application/manifest+json','.gz':'application/gzip','.ttf':'font/ttf'};
const server = createServer(async (req,res) => {
  if (transportOffline) { res.destroy(); return; }
  const path = new URL(req.url,'http://127.0.0.1').pathname;
  requests.push(path);
  const suffix = path.startsWith(base) ? path.slice(base.length) || 'index.html' : null;
  const file = suffix && resolve(dist,suffix);
  if (!file || !file.startsWith(dist + sep)) return res.writeHead(404).end();
  try {
    let bytes = await readFile(file);
    if (revision !== 1 && suffix === 'sw.js') bytes = bytes.toString().replace(/^const VERSION = "[^"]+";/m,
      'const VERSION = "test-' + revision + '";');
    res.writeHead(200,{'Content-Type':types[extname(file)] || 'application/octet-stream',
      'Cache-Control':'no-cache','Content-Length':Buffer.byteLength(bytes),
      ...(localProviderOnly && suffix==='index.html' && {'Content-Security-Policy':"connect-src 'self'"})}).end(bytes);
  } catch { res.writeHead(404).end(); }
});
await new Promise((ok,fail) => {server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
const url = 'http://127.0.0.1:'+server.address().port+base;
const errors = [];
const open = async page => {
  if (process.env.SMARTBOOK_DEBUG) page.on('console', msg => console.error(msg.type(),msg.text()));
  page.on('pageerror', e => { errors.push(e.message); console.error('Page error:', e.message); });
  await page.goto(url);
  await page.waitForFunction(() => navigator.serviceWorker.controller, undefined,{timeout:25000});
  await page.waitForFunction(async () => {
    const {get} = await import('./storage.mjs');
    return Boolean(document.querySelector('#translation-setup').open || await get('prefs','tapTranslation'));
  });
  assert.equal(await page.locator('#translation-setup').isVisible(),false);
  if(fixture) {
    await page.locator('#settings').click();
    await page.locator('[data-settings-page=translation]').click();
    // Private fixtures must not send text to a real online service.
    await page.locator('#online-permission').uncheck();
    await page.locator('#setup-translation').click();
    await page.locator('#setup-target').selectOption('fa');
    await page.locator('#translation-setup .primary').click();
    await page.locator('#translation-setup').waitFor({state:'hidden'});
  }
};
const stats = fixture && await readPackage(new Blob([await readFile(fixture)]));
const lesson = stats?.backup.pages.find(p => p.id===8).prepared;
const starterGroup = 6;
const starterIndex = lesson?.groups[starterGroup].words.findIndex(w => w[0]==='Grundschule');
const originalBox = lesson?.groups[starterGroup].words[starterIndex];
const word = page => page.locator('#layer [data-g="'+starterGroup+'"][data-i="'+starterIndex+'"]');
const noData = {corrections:new Map(),batches:new Map()};
async function expected(data,g,w,mode) {
  return (await lookup(stats.book,await selection(data.groups,data.page,g,w,mode),noData)).meaning;
}
const expectedWord = lesson && await expected(lesson,starterGroup,starterIndex,'word');
const expectedSentence = lesson && await expected(lesson,starterGroup,starterIndex,'sentence');
const expectedParagraph = lesson && await expected(lesson,starterGroup,starterIndex,'paragraph');
const seen = page => page.waitForFunction(() => !document.querySelector('#reader').hidden &&
  document.querySelector('#sheet canvas').getBoundingClientRect().width > 0 &&
  document.querySelector('#sheet canvas').width > 300 &&
  getComputedStyle(document.querySelector('#sheet')).visibility === 'visible');

async function loadBook(page, path = fixture) {
  await page.locator('#import-file').setInputFiles(path);
  try {
    await word(page).waitFor({timeout:25000});
    await seen(page);
  } catch (error) {
    console.error('Import state:', await page.locator('#notice').textContent(), await page.locator('#page').inputValue());
    throw error;
  }
  assert.equal(await page.locator('#page').inputValue(),'8');
}

async function alignment(page) {
  await seen(page);
  const geometry = await page.evaluate(() => {
    const rect = el => {const {x,y,width,height} = el.getBoundingClientRect();return {x,y,width,height};};
    const canvas = document.querySelector('#sheet canvas');
    const hit = document.querySelector('#layer [data-g="6"][aria-label="Grundschule"]');
    return [rect(canvas),rect(hit),canvas.width,canvas.height];
  });
  const [img, hit, pixelWidth, pixelHeight] = geometry;
  assert.ok(img.width > 0 && hit.width > 0 && pixelWidth > 300 && pixelHeight > 300, JSON.stringify(geometry));
  for (const [actual,expected] of [
    [hit.x,img.x+img.width*originalBox[1]],[hit.y,img.y+img.height*originalBox[2]],
    [hit.width,img.width*originalBox[3]],[hit.height,img.height*originalBox[4]]
  ]) assert.ok(Math.abs(actual-expected) < 1.15, `coordinate ${actual} vs ${expected}`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert.ok(overflow <= 1, 'viewport page overflow');
}

async function checkWord(page,touch = false) {
  assert.ok(expectedWord);
  if (touch) await word(page).tap();
  else await word(page).click();
  await page.locator('#meaning').filter({hasText:expectedWord}).waitFor();
  assert.equal(await page.locator('#meaning').evaluate(el => getComputedStyle(el).direction), 'rtl');
  assert.equal(await page.locator('#term').evaluate(el => getComputedStyle(el).direction), 'ltr');
}

let folder, roundTrip;
try {
  for (const name of names) {
    revision = 1;
    transportOffline = false;
    const type = browsers[name];
    const browser = await type.launch(name==='chromium' && process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {});
    try {
      const ctx = await browser.newContext({viewport:{width:1366,height:900}, deviceScaleFactor:2});
      const page = await ctx.newPage();
      await open(page);
      assert.equal(await page.title(),'Book Worm');
      const manifest = await page.evaluate(async () => (await fetch('./manifest.webmanifest')).json());
      assert.equal(new URL(manifest.start_url, url).pathname,base);
      assert.ok(manifest.icons.some(icon => icon.purpose==='maskable'));
      if (name==='webkit') transportOffline = true;
      else await ctx.setOffline(true);
      await page.reload();
      await page.locator('#welcome-title').waitFor();
      console.log(name, 'offline shell, manifest, and /SmartBook/');
      if (!fixture) { await settingsChecks(page); await page.locator('#settings').click(); await page.locator('[data-settings-page=translation]').click(); await page.locator('#online-permission').uncheck(); await page.locator('#preferences [data-close]').click(); await archiveChecks(page); await persianOcrChecks(page); await comicChecks(page); await webtoonChecks(page); }
      if (fixture) {
        await loadBook(page);
        await page.setViewportSize({width:1366,height:615});
        await page.waitForFunction(() => document.querySelector('#sheet').getBoundingClientRect().width >= 750);
        await page.getByRole('button',{name:'Fit page',exact:true}).click();
        await page.waitForFunction(() => document.querySelector('#sheet').getBoundingClientRect().height <=
          document.querySelector('#scroll').clientHeight);
        await page.locator('#fit').click();
        await page.waitForFunction(() => document.querySelector('#sheet').getBoundingClientRect().width >= 750);
        await alignment(page);
        await page.locator('#layer').getByRole('button',{name:'Wortschatz',exact:true}).first().click();
        await page.locator('#meaning').filter({hasText:'واژگان'}).waitFor();
        await page.locator('#origin').filter({hasText:'Offline dictionary'}).waitFor();
        await page.setViewportSize({width:1366,height:900});
        await checkWord(page);
        await page.locator('[data-mode=sentence]').click();
        await page.locator('#meaning').filter({hasText:expectedSentence}).waitFor();
        await page.locator('[data-mode=paragraph]').click();
        await page.locator('#meaning').filter({hasText:expectedParagraph}).waitFor();
        await page.locator('[data-mode=word]').click();
        await page.locator('#meaning').filter({hasText:expectedWord}).waitFor();
        await page.locator('#plus').click();
        await page.waitForTimeout(300);
        await alignment(page);
        await page.locator('#fit').click();
        await page.waitForTimeout(300);
        await page.locator('#save-word').click();
        await page.locator('#save-word').filter({hasText:'Unsave word'}).waitFor();
        await page.locator('[data-color=teal]').click();
        await word(page).locator('xpath=self::*[@data-highlight="teal"]').waitFor();
        await page.locator('#write-note').click();
        await page.locator('#edit-value').fill('یادداشتِ آزمون');
        await page.locator('#editor form button').click();
        await page.locator('#editor').waitFor({state:'hidden'});
        await page.locator('#correct').click();
        await page.locator('#edit-value').fill('اصلاح آفلاین');
        await page.locator('#editor form button').click();
        await page.locator('#meaning').filter({hasText:'اصلاح آفلاین'}).waitFor();
        await page.locator('#settings').click();
        await page.locator('[data-settings-page=reading]').click();
        await page.locator('button[data-view=both]').click();
        await page.locator('#page-fa').filter({hasText:expectedParagraph}).waitFor();
        await page.locator('#settings').click();
        await page.locator('[data-settings-page=reading]').click();
        await page.locator('button[data-view=fa]').click();
        await page.locator('#scroll').waitFor({state:'hidden'});
        await page.locator('#settings').click();
        await page.locator('[data-settings-page=reading]').click();
        await page.locator('button[data-view=pdf]').click();
        await page.reload();
        await word(page).click();
        await page.locator('#meaning').filter({hasText:'اصلاح آفلاین'}).waitFor();
        assert.equal(await word(page).getAttribute('data-highlight'),'teal');
        await page.locator('#review').click();
        await page.locator('#vocab-list').filter({hasText:'یادداشتِ آزمون'}).waitFor();
        await page.locator('#flash').click();
        assert.equal(await page.locator('#vocab-list .review-details').first().isVisible(),false);
        await page.locator('#vocabulary [data-close]').click();
        await page.locator('#page').fill('9');
        await page.locator('#page').press('Enter');
        await page.locator('#layer .hit').first().waitFor();
        await seen(page);
        assert.deepEqual(await page.locator('#selection-mode button').evaluateAll(nodes => nodes.map(n=>n.dataset.mode)),
          ['word','sentence','paragraph']);
        assert.equal(await page.locator('#reader .bookbar').count(),0);
        await page.reload();
        await page.waitForFunction(() => document.querySelector('#page').value === '9');
        console.log(name, 'actual lesson PDF, word/sentence/paragraph, zoom, bidi, modes, offline import, reload, notes');
        if (name==='chromium') {
          await page.locator('#shelf').click();
          const downloadReady = page.waitForEvent('download');
          await page.locator('#export').click();
          const file = await (await downloadReady).path();
          const exported = await readPackage(new Blob([await readFile(file)]));
          assert.equal(await sha256(exported.pdf), stats.book.key);
          assert.equal(exported.backup.learning.filter(x=>x.saved).length,1);
          assert.equal(exported.backup.corrections.length,1);
          await page.locator('#library [data-close]').click();
          await ctx.setOffline(false);
          revision = 2;
          await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
          await page.locator('#update').waitFor();
          await Promise.all([page.waitForEvent('load'),page.locator('#apply-update').click()]);
          await ctx.setOffline(true);
          await page.reload();
          await page.waitForFunction(() => document.querySelector('#page').value==='9');
          assert.ok(!requests.some(p=>/\.(?:smartbook|pdf|rar|sqlite3?)$/i.test(p)));
          console.log(name, 'package export hash and controlled service-worker update preserve book and progress');
          roundTrip = await mkdtemp(join(tmpdir(),'smartbook-export-'));
          const pdfFile = join(roundTrip,'Original.pdf'), packageFile = join(roundTrip,'Backup.smartbook');
          await Promise.all([writeFile(pdfFile, new Uint8Array(await stats.pdf.arrayBuffer())), writeFile(packageFile, await readFile(file))]);
          const restored = await browser.newContext();
          const restoredPage = await restored.newPage();
          await open(restoredPage);
          await restoredPage.locator('#settings').click();
          await restoredPage.locator('[data-settings-page=translation]').click();
          await restoredPage.locator('#auto-ocr').uncheck();
          await restoredPage.locator('#preferences [data-close]').click();
          await restoredPage.locator('#import-file').setInputFiles(pdfFile);
          await restoredPage.locator('#import-language .primary').click();
          await restoredPage.locator('#notice').filter({hasText:'Import complete.'}).waitFor();
          await seen(restoredPage);
          await restoredPage.locator('#import-file').setInputFiles(packageFile);
          await restoredPage.waitForFunction(() => document.querySelector('#page').value==='9');
          await restoredPage.locator('#shelf').click();
          await restoredPage.locator('#books li').first().waitFor();
          assert.equal(await restoredPage.locator('#books li').count(),1);
          await restoredPage.locator('#library [data-close]').click();
          await restoredPage.locator('#review').click();
          await restoredPage.locator('#vocab-list').filter({hasText:'یادداشتِ آزمون'}).waitFor();
          await restored.close();

          await page.locator('#page').fill('21');
          await page.locator('#page').press('Enter');
          await page.waitForFunction(() => document.querySelector('#layer [data-g="1"]'));
          const page21 = stats.backup.pages.find(p=>p.id===21)?.prepared;
          if (page21) {
            await page.locator('[data-mode=word]').click();
            const match = await expected(page21,1,1,'word');
            assert.ok(match);
            await page.locator('#layer [data-g="1"][data-i="1"]').click();
            await page.locator('#meaning').filter({hasText:match}).waitFor();
            await page.locator('#origin').filter({hasText:'Verified reference'}).waitFor();
          }
          await page.locator('#page').fill('22');
          await page.locator('#page').press('Enter');
          await page.waitForFunction(() => document.querySelector('#layer').dataset.page==='22' &&
            document.querySelectorAll('#layer .hit').length > 20,undefined,{timeout:55000});
          await page.reload();
          await page.waitForFunction(() => document.querySelector('#layer').dataset.page==='22' &&
            document.querySelectorAll('#layer .hit').length > 20);
          console.log(name, 'raw PDF + backup restore, hash deduplication, verified references, offline German OCR and reuse');

        }
      }
      await ctx.close();
      if(!fixture){
        transportOffline=false;
        localProviderOnly=name==='webkit';
        try{
          await offlinePrepChecks(browser,url,open,async(context,offline)=>{
            if(name==='webkit'){
              transportOffline=offline;
              // Direct uncached origin request bypasses the service worker and
              // confirms that the simulated server really is unreachable.
              if(offline)await assert.rejects(fetch(url+'offline-probe-'+Date.now()));
            }else await context.setOffline(offline);
          },localProviderOnly);
        }finally{localProviderOnly=false;}
      }
      if (name === 'chromium' && fixture) {
        for (const width of [360,390,430,768,1024,1366,1920]) {
          const mobile = width < 1000;
          const ctx = await browser.newContext({viewport:{width,height:width < 700 ? 844 : 950},deviceScaleFactor:2,
            hasTouch:mobile,isMobile:mobile});
          const page = await ctx.newPage();
          await open(page);
          await loadBook(page);
          await alignment(page);
          if (width===390 || width===768) {
            await checkWord(page,true);
            assert.ok(await page.locator('#layout').evaluate(el=>el.classList.contains('sheet-open')));
            assert.ok(await page.evaluate(() => {
              const pdf = document.querySelector('#scroll').getBoundingClientRect();
              const panel = document.querySelector('#panel').getBoundingClientRect();
              return pdf.bottom <= panel.top + 1 && panel.width <= innerWidth + 1;
            }));
            if (process.env.SMARTBOOK_SCREENSHOTS) await page.screenshot({path:join(process.env.SMARTBOOK_SCREENSHOTS,'smartbook-'+width+'.png')});
            await page.setViewportSize({width:width===390 ? 844 : 1024,height:width});
            await page.waitForTimeout(350);
            await alignment(page);
            if (width===390) {
              const devtools = await ctx.newCDPSession(page);
              await devtools.send('Emulation.setPageScaleFactor',{pageScaleFactor:1.55});
              await page.waitForFunction(() => visualViewport.scale > 1.4 &&
                document.querySelector('#layout').classList.contains('pinch-panel'));
              assert.ok(await page.evaluate(() => {
                const panel = document.querySelector('#panel').getBoundingClientRect();
                const viewport = visualViewport;
                return panel.left >= viewport.offsetLeft - 1 &&
                  panel.right <= viewport.offsetLeft + viewport.width + 1 &&
                  panel.top >= viewport.offsetTop - 1 &&
                  panel.bottom <= viewport.offsetTop + viewport.height + 1;
              }));
              await alignment(page);
              await devtools.send('Emulation.setPageScaleFactor',{pageScaleFactor:1});
            }
          }
          if (width===1366 && process.env.SMARTBOOK_SCREENSHOTS) {
            await checkWord(page);
            await page.screenshot({path:join(process.env.SMARTBOOK_SCREENSHOTS,'smartbook-desktop.png')});
          }
          await ctx.close();
        }
        console.log(name, '360/390/430/768/1024/1366/1920 CSS px, touch emulation and portrait/landscape');
      }
      transportOffline = false;
      if (name === 'webkit' && fixture) {
        const ctx = await browser.newContext({...devices['iPhone 13']});
        const page = await ctx.newPage();
        await open(page);
        await loadBook(page);
        await word(page).tap();
        await page.locator('#meaning').filter({hasText:expectedWord}).waitFor();
        await alignment(page);
        await ctx.close();
        console.log(name, 'iPhone 13 emulation');
      }
    } finally { await browser.close(); }
  }
  if (fixture && names.includes('chromium')) {
    folder = await mkdtemp(join(tmpdir(),'smartbook-profile-'));
    let ctx = await chromium.launchPersistentContext(folder);
    try {
      let page = ctx.pages()[0];
      await open(page);
      await loadBook(page);
      await page.locator('#next').click();
      await page.locator('#layer .hit').first().waitFor();
      await ctx.close();
      ctx = await chromium.launchPersistentContext(folder,{offline:true});
      page = ctx.pages()[0];
      await page.goto(url);
      await page.waitForFunction(() => document.querySelector('#page').value === '9');
      await seen(page);
      console.log('chromium persistent profile, offline full browser restart');
    } finally { await ctx.close(); }
  }
  assert.deepEqual(errors,[]);
} finally {
  server.close();
  if (folder) await rm(folder,{recursive:true,force:true});
  if (roundTrip) await rm(roundTrip,{recursive:true,force:true});
}
