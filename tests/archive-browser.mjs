import {zip,epub} from './archive-fixtures.mjs';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

export async function archiveChecks(page) {
  await page.locator('#settings').click();
  await page.locator('[data-settings-page=translation]').click();
  await page.locator('#auto-ocr').uncheck();
  await page.locator('#preferences [data-close]').click();
  const png = await readFile(new URL('../app/assets/icon-192.png',import.meta.url));
  const cbz=zip({'pages/10.png':png,'pages/2.png':png});
  for (const [name,buffer] of [['Pages.cbz',cbz],['Archive.zip',zip({'one.png':png})],['Story.epub',epub]]) {
    await page.locator('#import-file').setInputFiles({name,buffer,mimeType:'application/zip'});
    await page.locator('#import-layout').selectOption('study');
    await page.locator('#import-language .primary').click();
    await page.locator('#notice').filter({hasText:'Import complete.'}).waitFor();
    assert.equal(await page.locator('#total').textContent(),name==='Archive.zip'?'/ 1':'/ 2');
    assert.equal(await page.evaluate(async () => {
      const storage=await import('./storage.mjs'), packages=await import('./packages.mjs');
      const id=(await storage.get('prefs','active')).value;
      const book=await storage.get('books',id);
      const backup=await packages.exportBook(book);
      const result=await packages.readPackage(backup);
      await storage.deleteBook(id);
      const restored=await packages.importPackage(backup);
      return result.book.format===book.format && restored===id;
    }),true);
    await page.reload();
    await page.locator('#sheet[data-page="1"]').waitFor();
  }
  await page.locator('.hit[aria-label="reader"]').click();
  await page.locator('#term').filter({hasText:'reader'}).waitFor();
  assert.equal(await page.evaluate(()=>window.injected),undefined);
  await page.locator('#next').click();
  await page.locator('.hit[aria-label="Finish"]').waitFor();
  await page.reload();
  await page.locator('.hit[aria-label="Finish"]').waitFor();
  await page.locator('#settings').click();
  await page.locator('#interface-language').selectOption('fr');
  assert.equal(await page.locator('#preferences h2').textContent(),'Paramètres');
  await page.locator('#interface-language').selectOption('ar');
  assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
  await page.locator('[data-settings-page=translation]').click();
  await page.locator('#range-open').click();
  await page.locator('#range-all').click();
  assert.equal(await page.locator('#range-from').inputValue(),'1');
  assert.equal(await page.locator('#range-to').inputValue(),'2');
  await page.locator('#range-check').click();
  await page.locator('#range-export').waitFor();
  if(!await page.evaluate(()=>navigator.onLine)) assert.equal(await page.locator('#range-send').isVisible(),false);
  await page.locator('#range-dialog [data-close]').click();
  await page.reload();
  await page.locator('html[lang=ar]').waitFor();
  await page.locator('#settings').click();
  await page.locator('#interface-language').selectOption('en');
  await page.locator('#preferences [data-close]').click();
}
