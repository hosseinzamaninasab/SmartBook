import test from 'node:test';
import assert from 'node:assert/strict';
import {lineCandidates, missedLines, addLine} from '../app/comic-lines.mjs';

test('detect two rows independently and ignore a panel rule', () => {
  const rgba=new Uint8Array(120*60*4).fill(255);
  const mark=(x,y)=>rgba.fill(0,4*(120*y+x),4*(120*y+x+1));
  for (let x=0;x<120;x++) mark(x,3);
  for (const y of [10,33]) for (const x of [10,21,32,49]) {
    for (let j=0;j<12;j++) { mark(x,y+j); mark(x+6,y+j); }
    for (let i=0;i<7;i++) mark(x+i,y+5);
  }
  assert.deepEqual(lineCandidates(rgba,120,60).map(r=>[r.top,r.count]),[[10,4],[33,4]]);
});

test('retry an incomplete row and insert the missing first word only once', () => {
  const word=(t,x)=>[t,x,.3,.11,.05,95];
  const groups=[{words:[word('THAT',.24),['NEXT',.1,.38,.11,.05,98]]}];
  const regions=[{x:.09,y:.29,w:.27,h:.07}];
  assert.deepEqual(missedLines(regions,groups),regions);
  for (let i=0;i<2;i++) addLine(groups,{words:[word('HAS',.1),word('THAT',.24)]});
  assert.deepEqual(groups[0].words.map(w=>w[0]),['HAS','THAT','NEXT']);
  assert.deepEqual(missedLines(regions,groups),[]);
});

test('compact centred two-glyph rows get a rescue crop, unrelated marks do not', ()=>{
  const width=220,height=120,rgba=new Uint8Array(width*height*4).fill(255);
  function glyph(x,y){
    for(let j=0;j<16;j++)for(const i of [0,7])rgba.fill(0,4*(width*(y+j)+x+i),4*(width*(y+j)+x+i)+3);
    for(let i=0;i<8;i++)rgba.fill(0,4*(width*(y+7)+x+i),4*(width*(y+7)+x+i)+3);
  }
  // Two tall glyphs centred above a longer word. A small decoration well
  // outside the column must not be sent to the line OCR fallback.
  for(const x of [97,110])glyph(x,20);
  for(const x of [74,87,100,113,126])glyph(x,42);
  for(const x of [170,183])glyph(x,20);
  const rows=lineCandidates(rgba,width,height);
  assert.deepEqual(rows.map(r=>[r.top,r.count,Boolean(r.short)]),[[42,5,false],[20,2,true]]);
});

test('prioritize a supported short line for a bounded retry',()=>{
  const short={x:.42,y:.12,w:.05,h:.03,short:true};
  const long={x:.35,y:.2,w:.2,h:.03};
  assert.deepEqual(missedLines([long,short],[]),[short,long]);
});

test('a short geometric line with low-confidence text requires corroboration',async()=>{
  const {comicWords,recoverShortLine}=await import('../app/comic-ocr.mjs');
  const raw=(confidence)=>({text:"I'M",confidence,bbox:{x0:20,y0:27,x1:137,y1:86}});
  assert.deepEqual(comicWords([raw(66)],160,112,true,true),[]);
  assert.equal(comicWords([raw(66)],160,112,true,true,true).length,1);
  assert.deepEqual(comicWords([raw(47)],160,112,true,true,true),[]);
  const group=(text,confidence,x=.45)=>[{kind:'paragraph',words:[[text,x,.31,.07,.03,confidence]]}];
  const a=group("I'M",66),b=group('I’M',53);
  assert.deepEqual(recoverShortLine([a]),[]);
  assert.deepEqual(recoverShortLine([a,group('IM',53)]),[]);
  assert.deepEqual(recoverShortLine([a,group("I'M",53,.7)]),[]);
  assert.deepEqual(recoverShortLine([group("I'M",56),group("I'M",53)]),[]);
  assert.deepEqual(recoverShortLine([a,b]),a);
});
