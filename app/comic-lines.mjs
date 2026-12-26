// Find rows of similarly sized ink components independently of OCR confidence.
// The preview bounds both the flood-fill stack and the cost of analysing artwork.
export function lineCandidates(rgba, width, height, frames) {
  const size = width * height, ink = new Uint8Array(size);
  for (let i=0; i<size; i++) ink[i] = rgba[i*4] + 2*rgba[i*4+1] + rgba[i*4+2] < 560;
  const stack = new Int32Array(size), letters = [];
  for (let start=0; start<size; start++) {
    if (!ink[start]) continue;
    let end=1, count=0, left=width, right=0, top=height, bottom=0;
    stack[0]=start;
    ink[start]=0;
    while (count<end) {
      const index=stack[count++], x=index%width, y=Math.floor(index/width);
      left=Math.min(left,x); right=Math.max(right,x);
      top=Math.min(top,y); bottom=Math.max(bottom,y);
      for (let j=Math.max(0,y-1);j<=Math.min(height-1,y+1);j++) {
        for (let i=Math.max(0,x-1);i<=Math.min(width-1,x+1);i++) {
          const n=j*width+i;
          if (ink[n]) { stack[end++]=n; ink[n]=0; }
        }
      }
    }
    const w=right-left+1, h=bottom-top+1, density=count/(w*h);
    // A closed label border can fuse every glyph into one component.
    if (frames && h>=18 && h<height*.5 && w>=h && w<=h*10 && density<.65) {
      let horizontal=0, vertical=0;
      const edge=Math.max(2,Math.round(h*.06));
      const dark=(x,y)=>rgba[(y*width+x)*4+1]<150;
      for (let x=left;x<=right;x++) {
        if (dark(x,top+1) && dark(x,bottom-1)) horizontal++;
      }
      for (let y=top;y<=bottom;y++) {
        if (dark(left+1,y) && dark(right-1,y)) vertical++;
      }
      if (horizontal>w*.68 && vertical>h*.55) {
        frames.push({left,top,w,h,edge});
        continue;
      }
    }
    if (h<6 || h>height*.55 || w<h*.08 || w>h*2.7 || density<.12 || density>.94) continue;
    letters.push({left,right:right+1,top,bottom:bottom+1,h,cy:top+h/2});
    if (letters.length>5000) return [];
  }
  const lines=[];
  for (const glyph of letters.sort((a,b)=>a.left-b.left)) {
    const row=lines.findLast(l=>glyph.left-l.right<=glyph.h*1.05 &&
      glyph.left>=l.right-glyph.h*.25 && Math.abs(l.cy-glyph.cy)<glyph.h*.24 &&
      glyph.h>=l.h*.68 && glyph.h<=l.h*1.45);
    if (!row) { lines.push({...glyph,count:1}); continue; }
    row.top=Math.min(row.top,glyph.top);
    row.bottom=Math.max(row.bottom,glyph.bottom);
    row.right=glyph.right;
    row.count++;
  }
  const anchors=lines.filter(l=>l.count>=3 && l.right-l.left>=l.h*1.65);
  // A short centred line (such as a contraction, "I", or "OK") often has
  // only one or two tall components. Do not treat it as artwork noise if
  // another similarly sized row lies immediately above or below it.
  const short=lines.filter(row=>{
    const w=row.right-row.left;
    if (row.count>2 || w<row.h*.27 || w>row.h*3) return false;
    return anchors.some(anchor=>{
      const gap=Math.max(anchor.top-row.bottom,row.top-anchor.bottom);
      const aw=anchor.right-anchor.left;
      const center=Math.abs((row.left+row.right-anchor.left-anchor.right)/2);
      const overlap=Math.min(row.right,anchor.right)-Math.max(row.left,anchor.left);
      return gap>=-Math.min(row.h,anchor.h)*.12 && gap<=Math.max(row.h,anchor.h)*1.1 &&
        row.h>=anchor.h*.65 && row.h<=anchor.h*1.5 &&
        overlap>=w*.75 && center<=Math.max(aw*.28,row.h*.6);
    });
  }).map(row=>({...row,short:true}));
  return [...anchors.sort((a,b)=>b.count-a.count), ...short].slice(0,30);
}

export function detectLines(canvas, {x,y,w,h}, pad) {
  const preview=document.createElement('canvas');
  const scale=Math.min(1,1400/Math.max(canvas.width,canvas.height));
  preview.width=Math.round(canvas.width*scale);
  preview.height=Math.round(canvas.height*scale);
  const ctx=preview.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(canvas,0,0,preview.width,preview.height);
  let pixels=ctx.getImageData(0,0,preview.width,preview.height);
  const frames=[];
  let rows=lineCandidates(pixels.data,preview.width,preview.height,frames);
  if (frames.length) {
    for (const {left,top,w,h,edge} of frames) {
      ctx.strokeStyle='#fff';
      ctx.lineWidth=edge*2;
      ctx.strokeRect(left,top,w,h);
    }
    pixels=ctx.getImageData(0,0,preview.width,preview.height);
    rows=lineCandidates(pixels.data,preview.width,preview.height);
  }
  const dx=w/(canvas.width-2*pad), dy=h/(canvas.height-2*pad);
  const toX=n=>x+(n*canvas.width/preview.width-pad)*dx;
  const toY=n=>y+(n*canvas.height/preview.height-pad)*dy;
  const borders=frames.map(f=>[toX(f.left),toY(f.top),toX(f.left+f.w),toY(f.top+f.h),f.edge*dx/scale]);
  const regions=[];
  for (const row of rows) {
    const left=toX(row.left), right=toX(row.right), top=toY(row.top), bottom=toY(row.bottom);
    const unit=(bottom-top)*dx/dy;
    // Exclude dense textures. Most speech balloons have clear space around text.
    let clear=0, samples=0;
    for (let i=row.left;i<row.right;i++) for (const j of [row.top-2,row.bottom+1]) {
      if (j<0 || j>=preview.height) continue;
      if (pixels.data[(j*preview.width+i)*4+1]>185) clear++;
      samples++;
    }
    if (clear<samples*.8 || !samples) continue;
    const l=Math.max(x,left-.14*unit), t=Math.max(y,top-(bottom-top)*.09);
    // Include punctuation above compact words; a narrow crop can otherwise
    // clip an apostrophe or dot. Preserve the normal white margin.
    const padY=row.short?(bottom-top)*.24:(bottom-top)*.09;
    const cropTop=Math.max(y,top-padY);
    regions.push({x:l,y:Math.min(t,cropTop),w:Math.min(x+w,right+.18*unit)-l,
      h:Math.min(y+h,bottom+padY)-Math.min(t,cropTop),...(row.short&&{short:true})});
  }
  preview.width=preview.height=0;
  return {regions,borders};
}

export function missedLines(regions, groups) {
  const words=groups.flatMap(g=>g.words);
  return regions.filter(({x,y,w,h})=>{
    const mid=y+h/2;
    const known=words.filter(a=>a[2]<=mid && a[2]+a[4]>=mid && a[1]<x+w && a[1]+a[3]>x);
    return !known.length || Math.min(...known.map(a=>a[1]))>x+.15*w ||
      Math.max(...known.map(a=>a[1]+a[3]))<x+.85*w ||
      known.reduce((sum,a)=>sum+a[3],0)<.65*w;
  }).sort((a,b)=>Number(Boolean(b.short))-Number(Boolean(a.short)));
}

export function addLine(groups, line) {
  const words=line.words;
  if (!words.length) return;
  const overlaps=(a,b)=>Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1])>.45*Math.min(a[3],b[3]) &&
    Math.min(a[2]+a[4],b[2]+b[4])-Math.max(a[2],b[2])>.5*Math.min(a[4],b[4]);
  const nearby=groups.find(g=>g.words.some(a=>words.some(b=>overlaps(a,b))));
  const extra=words.filter(b=>!groups.some(g=>g.words.some(a=>overlaps(a,b))));
  if (!extra.length) return;
  if (!nearby) { groups.push({...line,words:extra}); return; }
  for (const word of extra) {
    const i=nearby.words.findIndex(a=>a[2]>word[2]+word[4]*.5 ||
      (Math.abs(a[2]-word[2])<word[4]*.5 && a[1]>word[1]));
    nearby.words.splice(i<0?nearby.words.length:i,0,word);
  }
}
