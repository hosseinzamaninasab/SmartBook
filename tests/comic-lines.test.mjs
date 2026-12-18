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
