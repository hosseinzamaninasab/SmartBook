import test from 'node:test';
import assert from 'node:assert/strict';
import {readingSettings,normalizedOffset,stripWindow,canPair,displaySize} from '../app/comic-layout.mjs';
import {imageToc} from '../app/archives.mjs';
import {validateManifest} from '../app/packages.mjs';
test('comic settings are bounded, per-book, portable and backwards compatible',()=>{
  const comic=readingSettings({mode:'strip',direction:'rtl',fit:'width',tone:'dim',zoom:999,bookmarks:[4,3,3,0,500,2.1,'2']},20);
  assert.deepEqual(comic.bookmarks,[3,4]);assert.equal(comic.zoom,2.5);
  assert.equal(readingSettings({mode:'unknown',tone:'url(evil)'}).mode,'study');
  assert.equal(readingSettings().mode,'study');
  assert.equal(normalizedOffset(-3),0);assert.equal(normalizedOffset(2),.999);
  const manifest=validateManifest({format:'smartbook',version:1,pdfBytes:0,book:{id:'a'.repeat(64),title:'Fixture',pages:20,comic},progress:{page:4,offset:.37,visited:[1,4]}});
  assert.deepEqual(manifest.book.comic,comic);assert.equal(manifest.backup.progress.offset,.37);
});
test('wide spreads and cover remain intact; continuous view is bounded',()=>{
  const a={n:1,width:600,height:900},b={n:2,width:600,height:900},wide={n:3,width:1200,height:800};
  assert.equal(canPair(a,b,true),false);assert.equal(canPair(a,b,false),true);assert.equal(canPair(b,wide,false),false);
  assert.deepEqual(stripWindow(1,100),Array.from({length:11},(_,i)=>i+1));
  assert.equal(stripWindow(1000,2000).length,21);
  const f=displaySize({width:800,height:30000},800,700,'width',2,true);
  assert.ok(f.width*f.height*f.density**2<=4000000.1);
  assert.ok(Math.max(f.width,f.height)*f.density<=8190.1);
  assert.equal(displaySize({width:600,height:900},1000,600,'page').height,600);
});
test('nested archive folders create navigable chapter starts',()=>{
  assert.deepEqual(imageToc(['Vol/Chapter 1/001.png','Vol/Chapter 1/002.png','Vol/Chapter 2/001.png']),[[1,'Vol / Chapter 1'],[3,'Vol / Chapter 2']]);
  assert.deepEqual(imageToc(['1.png','2.png']),[]);
});

import {tilePlan,isTallPage} from '../app/page-tiles.mjs';
import {comicPageRegions} from '../app/comic-ocr.mjs';
import {scanAround} from '../app/hit-test.mjs';
test('long strips use bounded source-width bands and OCR covers the whole image',()=>{
  const base={width:800,height:15000};assert.ok(isTallPage(base));
  for (const w of [360,880,1760]){
    const p=tilePlan(base,w,w*15000/800,2);
    assert.ok(p.pixels>=800&&p.pixels<=4096);
    assert.ok(p.step*p.pixels<=2400000&&p.step<=1200);
    assert.ok((p.count-1)*p.step<p.total&&p.count*p.step>=p.total);
  }
  assert.ok(tilePlan({width:1200,height:14597},360,4379,1).pixels>=1200);
  const regions=comicPageRegions(800,15000);
  assert.ok(regions.length>=10&&regions.every(x=>x.h*15000/800<2.1));
  assert.equal(regions[0].y,0);assert.ok(Math.abs(regions.at(-1).y+regions.at(-1).h-1)<1e-10);
  const a=scanAround({x:.5,y:.5,width:880,height:16500},false,true);
  assert.ok(a.w>.6&&a.h>0&&a.h<.03);
});
