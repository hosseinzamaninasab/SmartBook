import test from 'node:test';
import assert from 'node:assert/strict';
import {bubbleMask,nativeComicGroups} from '../app/native-comic-ocr.mjs';
function fixture(invert=false,open=false){
 const w=260,h=190,data=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const inside=((x-130)/99)**2+((y-95)/62)**2<1;
  const glyph=inside&&y>=77&&y<=105&&x>=80&&x<=175&&Math.floor(x/9)%2===0;
  let value=inside?(glyph?(invert?255:0):(invert?0:255)):125;
  if(open&&x<80&&Math.abs(y-95)<8)value=invert?0:255;
  const i=(y*w+x)*4;data.fill(value,i,i+3);data[i+3]=255;
 }
 return {w,h,data};
}
test('tap inside light and dark balloons finds closed surrounding region',()=>{
 for(const dark of [false,true]){
  const {w,h,data}=fixture(dark);
  const mask=bubbleMask(data,w,h,130,92);
  assert.ok(mask);assert.equal(mask.dark,dark);assert.ok(mask.left>=25&&mask.right<=235);
 }
});
test('open region is not falsely isolated',()=>{
 const {w,h,data}=fixture(false,true);
 assert.equal(bubbleMask(data,w,h,130,92),null);
});
test('native word boxes map back to image coordinates; separate bubbles stay separate',()=>{
 const words=[['HELLO',30,20,90,42],['WORLD',100,20,164,42],['NEXT',50,50,115,72],['OTHER',190,130,239,153]].map(([text,x0,y0,x1,y1])=>({text,x0,y0,x1,y1,confidence:95}));
 const groups=nativeComicGroups(words,{x:0,y:0,w:1,h:1},260,190,0,190/260,true);
 assert.deepEqual(groups.map(g=>g.words.map(w=>w[0])),[['HELLO','WORLD','NEXT'],['OTHER']]);
 assert.equal(groups[0].words[0][1],30/260);
});
test('concave speech balloon masks the exterior notch and preserves glyph holes',()=>{
 const w=260,h=190,data=new Uint8ClampedArray(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const shape=x>=45&&x<=214&&y>=30&&y<=159&&!(x>=140&&x<=170&&y<=72);
  const glyph=shape&&x>=113&&x<=139&&y>=90&&y<=103;
  const value=shape?(glyph?255:0):150;
  const i=(y*w+x)*4;data.fill(value,i,i+3);data[i+3]=255;
 }
 const mask=bubbleMask(data,w,h,125,94);
 assert.ok(mask);assert.equal(mask.inside[45*w+150],0);assert.equal(mask.inside[95*w+125],1);
});
