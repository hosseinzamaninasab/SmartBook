import {nearestWord} from './hit-test.mjs';
import {joinComicParagraphs} from './comic-ocr.mjs';
import {addLine,detectLines,missedLines} from './comic-lines.mjs';

/** Find a closed, light or dark speech balloon containing or adjoining a tap.
 * No document data leaves the device. Pixels outside the balloon are masked.
 * A component touching the crop edge is not a safely isolated balloon. */
export function bubbleMask(rgba, width, height, tx, ty) {
  const size=width*height, luma=new Uint8Array(size);
  for(let i=0;i<size;i++)luma[i]=(rgba[4*i]*3+rgba[4*i+1]*6+rgba[4*i+2])/10;
  const stack=new Int32Array(size), seen=new Uint8Array(size);
  const candidates=[];
  const step=Math.max(2,Math.round(width*.012));
  const seeds=[[tx,ty]];
  for(let d=step;d<=step*5;d+=step)for(const [dx,dy] of [[d,0],[-d,0],[0,d],[0,-d],[d,d],[-d,d],[d,-d],[-d,-d]])seeds.push([tx+dx,ty+dy]);
  for(const [sx,sy] of seeds) {
    const x=Math.round(sx),y=Math.round(sy);
    if(x<1||y<1||x>=width-1||y>=height-1)continue;
    const start=y*width+x, dark=luma[start]<70;
    if(!dark&&luma[start]<185||seen[start])continue;
    const qualifies=i=>dark?luma[i]<90:luma[i]>175;
    seen[start]=1;stack[0]=start;
    let end=1,count=0,left=width,right=0,top=height,bottom=0;
    const rowLeft=new Int32Array(height).fill(width),rowRight=new Int32Array(height).fill(-1);
    while(count<end) {
      const i=stack[count++],r=Math.floor(i/width),c=i-r*width;
      left=Math.min(left,c);right=Math.max(right,c);top=Math.min(top,r);bottom=Math.max(bottom,r);
      rowLeft[r]=Math.min(rowLeft[r],c);rowRight[r]=Math.max(rowRight[r],c);
      const add=j=>{if(!seen[j]&&qualifies(j)){seen[j]=1;stack[end++]=j;}};
      if(c>0)add(i-1);if(c<width-1)add(i+1);if(r>0)add(i-width);if(r<height-1)add(i+width);
    }
    const w=right-left+1,h=bottom-top+1;
    if(left<2||right>=width-2||top<2||bottom>=height-2||w<width*.15||h<height*.07||end<Math.max(300,size*.022)||end>w*h*.98||end<w*h*.35)continue;
    if(tx<left-4||tx>right+4||ty<top-4||ty>bottom+4)continue;
    const row=Math.min(bottom,Math.max(top,Math.round(ty)));
    if(tx<rowLeft[row]-step*2||tx>rowRight[row]+step*2)continue;
    // Preserve the actual shape (including concave corners). Flood the
    // complement from outside, keeping enclosed glyph holes. Erode the
    // balloon boundary slightly so outlines and artwork cannot become text.
    const filled=new Uint8Array(size);
    for(let i=0;i<end;i++)filled[stack[i]]=1;
    let tail=0,head=0;
    const exterior=i=>{if(filled[i]===0){filled[i]=2;stack[tail++]=i;}};
    for(let i=0;i<width;i++){exterior(i);exterior((height-1)*width+i);}
    for(let i=0;i<height;i++){exterior(i*width);exterior(i*width+width-1);}
    while(head<tail){
      const i=stack[head++],r=Math.floor(i/width),c=i-r*width;
      if(c>0)exterior(i-1);if(c<width-1)exterior(i+1);if(r>0)exterior(i-width);if(r<height-1)exterior(i+width);
    }
    const inside=new Uint8Array(size),edge=2;
    for(let r=top+edge;r<=bottom-edge;r++)for(let c=left+edge;c<=right-edge;c++){
      const i=r*width+c;
      if(filled[i]!==2&&[-edge,0,edge].every(dy=>[-edge,0,edge].every(dx=>filled[i+dy*width+dx]!==2)))inside[i]=1;
    }
    candidates.push({left,top,right:right+1,bottom:bottom+1,dark,inside,score:end});
  }
  return candidates.sort((a,b)=>b.score-a.score)[0]||null;
}

/** Tighten the masked OCR bitmap around dense ink, keeping a margin and
 * using the unthresholded luminance for recognition (punctuation matters). */
export function inkBounds(rgba,w,h){
  const rows=new Int32Array(h),cols=new Int32Array(w);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(rgba[(y*w+x)*4]<110)rows[y]++;
  const relevant=[];for(let y=0;y<h;y++)if(rows[y]>=Math.max(3,w*.012))relevant.push(y);
  if(relevant.length<5)return null;
  for(const y of relevant)for(let x=0;x<w;x++)if(rgba[(y*w+x)*4]<110)cols[x]++;
  const xs=[];for(let x=0;x<w;x++)if(cols[x]>=Math.max(3,h*.012))xs.push(x);
  if(xs.length<8)return null;
  const margin=Math.max(8,Math.round(Math.min(w,h)*.035));
  return {x:Math.max(0,xs[0]-margin),y:Math.max(0,relevant[0]-margin),
    right:Math.min(w,xs.at(-1)+1+margin),bottom:Math.min(h,relevant.at(-1)+1+margin)};
}
function canvasFor(w,h){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  return {canvas,ctx:canvas.getContext('2d',{willReadFrequently:true})};
}
function normalizedWords(words,area,width,height,pad=0){
  return words.flatMap(word=>{
    const {text,confidence,x0,y0,x1,y1}=word;
    if(typeof text!=='string'||!/[A-Za-z0-9]/.test(text)||!Number.isFinite(confidence)||confidence<35)return [];
    const x=Math.max(0,(x0-pad)/(width-2*pad)),y=Math.max(0,(y0-pad)/(height-2*pad));
    const right=Math.min(1,(x1-pad)/(width-2*pad)),bottom=Math.min(1,(y1-pad)/(height-2*pad));
    if(!(right>x&&bottom>y))return [];
    return [[text,area.x+x*area.w,area.y+y*area.h,(right-x)*area.w,(bottom-y)*area.h,Math.round(confidence)]];
  });
}
export function nativeComicGroups(words,area,width,height,pad,aspect,isolated){
  return groupMapped(normalizedWords(words,area,width,height,pad),aspect,isolated);
}
function groupMapped(mapped,aspect,isolated){
  // Tesseract sparse mode returns a reading order that can span independent
  // balloons; group geometrically instead of joining unrelated text.
  const groups=joinComicParagraphs(mapped.length?[{kind:'paragraph',words:mapped}]:[],aspect);
  if(!isolated)return groups;
  const joined=[];
  for(const group of groups){
    const previous=joined.at(-1);
    const top=Math.min(...group.words.map(w=>w[2])),bottom=previous&&Math.max(...previous.words.map(w=>w[2]+w[4]));
    const height=Math.max(...group.words.map(w=>w[4]));
    const left=Math.min(...group.words.map(w=>w[1])),right=Math.max(...group.words.map(w=>w[1]+w[3]));
    const oldLeft=previous&&Math.min(...previous.words.map(w=>w[1])),oldRight=previous&&Math.max(...previous.words.map(w=>w[1]+w[3]));
    if(previous&&top>=bottom-.2*height&&top-bottom<=height*1.35&&Math.min(right,oldRight)-Math.max(left,oldLeft)>.55*Math.min(right-left,oldRight-oldLeft))
      previous.words.push(...group.words);
    else joined.push(group);
  }
  return joined;
}
export function nativeComicPlugin(host=globalThis){
  return host.Capacitor?.isNativePlatform?.()&&host.Capacitor?.getPlatform?.()==='android'
    ? host.Capacitor?.Plugins?.ComicOcrNative : undefined;
}
let lastStats=null;
export const nativeComicStats=()=>lastStats;
export async function scanNativeComic(pg,region,tapPoint,plugin,check,assignRender,onProgress){
  lastStats=null;
  const began=performance.now(),base=pg.getViewport({scale:1});
  const pageAspect=base.height/base.width;
  // Render the visible neighbourhood exactly once. No repeated decoding of
  // the entire tall PDF image for each OCR retry.
  const scale=Math.min(3,1280/Math.max(base.width*region.w,base.height*region.h));
  const vp=pg.getViewport({scale});
  const source=canvasFor(Math.ceil(vp.width*region.w),Math.ceil(vp.height*region.h));
  let preview,isolated,tight;
  try{
    const render=pg.render({canvasContext:source.ctx,viewport:vp,transform:[1,0,0,1,-vp.width*region.x,-vp.height*region.y]});
    assignRender(render); await render.promise; check();
    const renderMs=Math.round(performance.now()-began);
    const shrink=Math.min(1,720/Math.max(source.canvas.width,source.canvas.height));
    preview=canvasFor(Math.round(source.canvas.width*shrink),Math.round(source.canvas.height*shrink));
    const pw=preview.canvas.width,ph=preview.canvas.height;
    preview.ctx.drawImage(source.canvas,0,0,pw,ph);
    const tapX=(tapPoint.x-region.x)/region.w*pw,tapY=(tapPoint.y-region.y)/region.h*ph;
    const mask=bubbleMask(preview.ctx.getImageData(0,0,pw,ph).data,pw,ph,tapX,tapY);
    let area=region, image=source, pad=0;
    if(mask){
      const x=Math.floor(mask.left/pw*source.canvas.width),y=Math.floor(mask.top/ph*source.canvas.height);
      const w=Math.min(source.canvas.width-x,Math.ceil(mask.right/pw*source.canvas.width)-x);
      const h=Math.min(source.canvas.height-y,Math.ceil(mask.bottom/ph*source.canvas.height)-y);
      area={x:region.x+x/source.canvas.width*region.w,y:region.y+y/source.canvas.height*region.h,
        w:w/source.canvas.width*region.w,h:h/source.canvas.height*region.h};
      pad=12;isolated=canvasFor(w+2*pad,h+2*pad);image=isolated;
      image.ctx.fillStyle='#fff';image.ctx.fillRect(0,0,image.canvas.width,image.canvas.height);
      image.ctx.drawImage(source.canvas,x,y,w,h,pad,pad,w,h);
      const pixels=image.ctx.getImageData(pad,pad,w,h);
      for(let j=0;j<h;j++){
        const row=Math.min(ph-1,Math.floor((y+j)/source.canvas.height*ph));
        for(let i=0;i<w;i++){
          const col=(x+i)/source.canvas.width*pw;
          const offset=(j*w+i)*4;
          let value=255;
          if(mask.inside[row*pw+Math.min(pw-1,Math.floor(col))]){
            const lum=(pixels.data[offset]*3+pixels.data[offset+1]*6+pixels.data[offset+2])/10;
            value=mask.dark?255-lum:lum;
          }
          pixels.data[offset]=pixels.data[offset+1]=pixels.data[offset+2]=value;pixels.data[offset+3]=255;
        }
      }
      image.ctx.putImageData(pixels,pad,pad);
      const ink=inkBounds(pixels.data,w,h);
      if(ink){
        const bw=ink.right-ink.x,bh=ink.bottom-ink.y;
        const factor=Math.min(2,1200/Math.max(bw,bh));
        tight=canvasFor(Math.ceil(bw*factor)+2*pad,Math.ceil(bh*factor)+2*pad);
        tight.ctx.fillStyle='#fff';tight.ctx.fillRect(0,0,tight.canvas.width,tight.canvas.height);
        tight.ctx.drawImage(image.canvas,pad+ink.x,pad+ink.y,bw,bh,pad,pad,tight.canvas.width-2*pad,tight.canvas.height-2*pad);
        area={x:area.x+ink.x/w*area.w,y:area.y+ink.y/h*area.h,w:bw/w*area.w,h:bh/h*area.h};
        image=tight;
      }
    }
    check();onProgress(.25);
    const prepMs=Math.round(performance.now()-began-renderMs);
    const result=await plugin.recognize({base64:image.canvas.toDataURL('image/png').split(',')[1],psm:mask?6:11});
    check();onProgress(.95);
    let groups=nativeComicGroups(result.words||[],area,image.canvas.width,image.canvas.height,pad,pageAspect,!!mask);
    let retries=0;
    // In a closed bubble, confirm the independently detected ink rows. Retry
    // missing text from this same bitmap, not by rendering the PDF again.
    if(mask){
      const detection=detectLines(image.canvas,area,pad);
      for(const row of missedLines(detection.regions,groups).slice(0,2)){
        check();
        const sw=image.canvas.width-2*pad,sh=image.canvas.height-2*pad;
        const x=pad+(row.x-area.x)/area.w*sw,y=pad+(row.y-area.y)/area.h*sh;
        const w=row.w/area.w*sw,h=row.h/area.h*sh;
        const factor=Math.min(2,1200/Math.max(w,h)),rp=12;
        const line=canvasFor(Math.ceil(w*factor)+2*rp,Math.ceil(h*factor)+2*rp);
        try{
          line.ctx.fillStyle='#fff';line.ctx.fillRect(0,0,line.canvas.width,line.canvas.height);
          line.ctx.drawImage(image.canvas,x,y,w,h,rp,rp,line.canvas.width-2*rp,line.canvas.height-2*rp);
          const scan=await plugin.recognize({base64:line.canvas.toDataURL('image/png').split(',')[1],psm:7});
          check();retries++;
          for(const recovered of nativeComicGroups(scan.words||[],row,line.canvas.width,line.canvas.height,rp,pageAspect,true))addLine(groups,recovered);
        }finally{line.canvas.width=line.canvas.height=0;}
      }
      // Reassemble only lines that belong to one coherent bubble.
      groups=groupMapped(groups.flatMap(g=>g.words),pageAspect,true);
    }
    const data={page:pg.pageNumber,method:'eng-comic-ocr-v8',groups};
    const hit=nearestWord(data,tapPoint,'en-comic',14),selected=hit&&groups[hit.g];
    const valid=selected&&selected.words.some(w=>w[5]>=75)&&selected.words.reduce((a,w)=>a+w[5],0)/selected.words.length>=58;
    lastStats={renderMs,prepMs,setupMs:result.setupMs,recognizeMs:result.recognizeMs,totalMs:Math.round(performance.now()-began),isolated:!!mask,retries,accepted:!!valid};
    return valid?data:null;
  }finally{
    for(const entry of [source,preview,isolated,tight])if(entry)entry.canvas.width=entry.canvas.height=0;
  }
}
