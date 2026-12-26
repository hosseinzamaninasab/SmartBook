import assert from 'node:assert/strict';
const paletteNames=['emerald','terracotta','neon','amber','ocean','plum'];
const groups=['general','appearance','reading','translation','offline','about'];
const stored = async page => page.evaluate(async()=> (await (await import('./storage.mjs')).get('prefs','appearance'))?.value);
async function expectStored(page,palette,mode){
  await page.waitForFunction(async ([p,m])=>{
    const row=await (await import('./storage.mjs')).get('prefs','appearance');
    return row?.value?.palette===p&&row?.value?.mode===m;
  },[palette,mode],{polling:100});
}
async function group(page,name) {
  await page.locator('[data-settings-page='+name+']').click();
  for(const g of groups) assert.equal(await page.locator('#settings-'+g).isVisible(),g===name);
}
export async function settingsChecks(page){
  const before=page.viewportSize();
  await page.locator('#settings').click();
  assert.equal(await page.locator('#settings-language-label').textContent(),'Interface language');
  assert.equal(await page.locator('#book-summary').isVisible(),false);
  const ordered=['en','fa','de','ja','fr','ar','ru','ko','zh','zh-trad'];
  for(const selector of ['#interface-language','#setup-target','#import-target','#source-language']) {
    assert.deepEqual((await page.locator(selector+' option').evaluateAll(options=>options.map(o=>o.value))).slice(0,10),ordered);
  }
  for(const [locale,tag,label] of [['fa','fa','زبان رابط کاربری'],['de','de','Oberflächensprache'],['ja','ja','表示言語'],['ru','ru','Язык интерфейса'],['ko','ko','인터페이스 언어'],['zh','zh-Hans','界面语言'],['zh-trad','zh-Hant','介面語言']]){
    await page.locator('#interface-language').selectOption(locale);
    assert.equal(await page.locator('#settings-language-label').textContent(),label);
    assert.equal(await page.locator('html').getAttribute('lang'),tag);
    assert.equal(await page.locator('html').getAttribute('dir'),locale==='fa'?'rtl':'ltr');
  }
  await page.locator('#interface-language').selectOption('en');
  await group(page,'translation');
  assert.equal(await page.locator('#online-permission').isChecked(),true);
  assert.equal(await page.locator('#save-offline-translations').isChecked(),false);
  assert.equal(await page.locator('#online-label').textContent(),'Automatic online translation');
  assert.equal(await page.locator('#range-open').isEnabled(),false);
  assert.equal(await page.locator('#prepare-hint').isVisible(),true);
  await page.locator('#setup-translation').click();
  await page.locator('#setup-target').selectOption('ja');
  await page.locator('#translation-setup .primary').click();
  await page.locator('#settings').click();
  await group(page,'translation');
  assert.equal(await page.locator('#online-permission').isChecked(),true);
  assert.equal(await page.locator('#save-offline-translations').isChecked(),false);
  await page.locator('#setup-translation').click();
  await page.locator('#setup-target').selectOption('en');
  await page.locator('#translation-setup .primary').click();
  await page.locator('#settings').click();
  await page.locator('#interface-language').selectOption('fr');
  assert.equal(await page.locator('#settings-language-label').textContent(),'Langue de l’interface');
  await page.locator('#interface-language').selectOption('ar');
  assert.equal(await page.locator('#settings-language-label').textContent(),'لغة الواجهة');
  assert.equal(await page.locator('html').getAttribute('dir'),'rtl');
  await group(page,'appearance');
  assert.equal(await page.locator('#appearance-mode-label').textContent(),'وضع الألوان');
  await group(page,'general');
  await page.locator('#interface-language').selectOption('en');
  await group(page,'about');
  assert.equal(await page.locator('#settings-about-title').textContent(),'About');
  assert.equal(await page.locator('#about-version').textContent(),'2.3.0');
  assert.ok((await page.locator('#about-collaboration').textContent()).includes('Zoro'));
  assert.ok((await page.locator('.about-developer strong').textContent()).includes('Hossein Zamaninasab'));
  assert.equal(await page.locator('.about-cover').evaluate(img=>img.complete && img.naturalWidth>0),true);
  assert.equal(await page.locator('#about-repo').locator('..').getAttribute('href'),'https://github.com/hosseinzamaninasab/Book-Worm');
  await group(page,'appearance');
  for (const mode of ['light','dark']) {
    await page.locator('#appearance-mode').selectOption(mode);
    for (const palette of paletteNames){
      await page.locator('.theme-card[data-palette='+palette+']').click();
      await expectStored(page,palette,mode);
      assert.equal(await page.locator('html').getAttribute('data-palette'),palette);
      assert.equal(await page.locator('html').evaluate(el=>el.classList.contains('dark')),mode==='dark');
      assert.equal(await page.locator('.theme-card[aria-pressed=true]').count(),1);
      const contrast=await page.evaluate(()=>{
        const css=getComputedStyle(document.documentElement);
        const luminance=hex=>hex.match(/[0-9a-f]{2}/gi).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
        const cv=name=>{let hex=css.getPropertyValue('--'+name).trim();if(hex.length===4)hex='#'+[...hex.slice(1)].map(x=>x+x).join('');return luminance(hex);};
        const pairs=[['ink','paper'],['soft','paper'],['accent','paper'],['accent-ink','accent'],['soft','bg'],['accent','bg']];
        return pairs.map(pair=>{const [a,b]=pair.map(cv).sort((x,y)=>y-x);return (a+.05)/(b+.05);});
      });
      assert.ok(contrast.every(v=>v>=4.5),palette+' '+mode+' '+contrast);
    }
  }
  for(const width of [320,390,768,1366]){
    await page.setViewportSize({width,height:width<600?844:900});
    for(const name of groups){
      await group(page,name);
      assert.ok(await page.evaluate(()=>{const d=document.querySelector('#preferences'),b=document.querySelector('.settings-body'),r=d.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1&&b.scrollWidth<=b.clientWidth+1;}),'Settings overflow at '+width+' '+name);
    }
  }
  await group(page,'appearance');
  await page.locator('#appearance-mode').selectOption('dark');
  await page.locator('.theme-card[data-palette=terracotta]').click();
  await expectStored(page,'terracotta','dark');
  await page.locator('#preferences [data-close]').click();
  await page.reload();
  await page.waitForFunction(()=>document.documentElement.dataset.palette==='terracotta');
  assert.deepEqual(await stored(page),{palette:'terracotta',mode:'dark'});
  // A genuine one-time IDB failure must recover the existing preference,
  // not clear or overwrite it; later real persistence assertions still run.
  const recovered=await page.evaluate(async()=>{
    const native=IDBDatabase.prototype.transaction;
    let injected=false;
    IDBDatabase.prototype.transaction=function(names,mode,...rest){
      if(!injected&&mode==='readonly'&&Array.from(names).includes('prefs')){
        injected=true;throw new DOMException('Synthetic transient read failure','UnknownError');
      }
      return native.call(this,names,mode,...rest);
    };
    try{return {value:(await (await import('./storage.mjs')).get('prefs','appearance'))?.value,injected};}
    finally{IDBDatabase.prototype.transaction=native;}
  });
  assert.deepEqual(recovered,{value:{palette:'terracotta',mode:'dark'},injected:true});
  await page.locator('#settings').click();
  await group(page,'appearance');
  await page.locator('#appearance-mode').selectOption('system');
  await page.locator('.theme-card[data-palette=emerald]').click();
  await expectStored(page,'emerald','system');
  await page.emulateMedia({colorScheme:'dark'});
  await page.waitForFunction(()=>document.documentElement.classList.contains('dark'));
  await page.emulateMedia({colorScheme:'light'});
  await page.waitForFunction(()=>!document.documentElement.classList.contains('dark'));
  await group(page,'offline');
  await page.locator('#settings-library').click();
  await page.locator('#library').waitFor();
  await page.locator('#library [data-close]').click();
  if(before)await page.setViewportSize(before);
  await page.emulateMedia({colorScheme:null});
  console.log('settings: all 6 categories, 6 palettes × 2 modes, 4 widths, contrast, locale, system mode, stored preference and library shortcut');
}
