import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {once} from 'node:events';

const executable = process.env.SMARTBOOK_LAUNCHER;
if (!executable) throw new Error('Set SMARTBOOK_LAUNCHER to the executable inside Local/.');
const dep = process.env.SMARTBOOK_PLAYWRIGHT;
const {chromium} = dep ? await import(pathToFileURL(dep).href) : await import('playwright');
const origin = 'http://127.0.0.1:18765';
const url = origin+'/SmartBook/';
const child = spawn(executable,['-no-browser']);
const stopped = once(child,'exit');
try {
  const output = String((await Promise.race([
    once(child.stdout,'data'),
    stopped.then(([code]) => { throw new Error('Launcher exited before startup: '+code); })
  ]))[0]);
  assert.match(output,/SmartBook/);
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(url);
    await page.waitForFunction(() => navigator.serviceWorker.controller,undefined,{timeout:25000});
    assert.equal((await context.request.get(url+'book.pdf')).status(),404);
    assert.equal((await context.request.get(url+'index.html',{maxRedirects:0})).status(),200);
    assert.equal((await context.request.get(url+'vendor/LICENSE-pdfjs')).status(),200);
    assert.equal((await context.request.get(url,{headers:{Host:'other.test'}})).status(),403);
    await context.setOffline(true);
    await page.reload();
    await page.locator('#welcome-title').waitFor();
    if (process.env.SMARTBOOK_FIXTURE) {
      await page.locator('#import-file').setInputFiles(process.env.SMARTBOOK_FIXTURE);
      await page.locator('#layer .hit').first().waitFor();
      assert.equal(await page.locator('#page').inputValue(),'8');
    }
    await context.close();
  } finally { await browser.close(); }
} finally {
  child.kill();
  await stopped;
}
console.log('Portable launcher: scope, headers, precache and offline reload verified.' +
  (process.env.SMARTBOOK_FIXTURE ? ' The private book was imported offline.' : ''));
