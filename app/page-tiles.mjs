import {isAndroidNative} from './native-android.mjs';
// Render tall pages in viewport-sized bands. No image is recompressed and
// logical page coordinates stay unchanged for OCR, bookmarks and annotations.
export const isTallPage = ({width,height}) => height / width >= 5;
export function tilePlan(base,width,height,dpr=1) {
  // At least the original horizontal pixel count when practical, plus HiDPI.
  const pixels=Math.max(1,Math.min(4096,Math.ceil(Math.max(base.width,width*Math.max(1,Math.min(2.5,dpr))))));
  const density=pixels/width;
  const total=Math.max(1,Math.ceil(height*density));
  const step=Math.max(1,Math.min(1200,Math.floor(2_400_000/pixels)));
  return {pixels,density,total,step,count:Math.ceil(total/step)};
}
export class TiledPage {
  constructor(page,base,frame,scroll,width,height) {
    Object.assign(this,{page,base,frame,scroll,width,height,closed:false,rows:[],jobs:new Map()});
    const plan=this.plan=tilePlan(base,width,height,globalThis.devicePixelRatio||1);
    // Guard pathological dimensions; normal long strips are 10–30 bands.
    if(plan.count>2048)throw Error('Page too tall to render at this zoom');
    const host=this.host=document.createElement('div');host.className='page-tiles';
    host.setAttribute('aria-label','Original page '+page.pageNumber);
    for(let i=0;i<plan.count;i++){
      const start=i*plan.step,end=Math.min(plan.total,start+plan.step);
      const row=document.createElement('div');row.className='page-tile';
      row.style.top=(100*start/plan.total)+'%';row.style.height=(100*(end-start)/plan.total)+'%';
      host.append(row);this.rows.push({row,start,end});
    }
    frame.prepend(host);
    this.schedule=()=>{cancelAnimationFrame(this.raf);this.raf=requestAnimationFrame(()=>this.refresh());};
    scroll.addEventListener('scroll',this.schedule,{passive:true});
    this.refresh();
  }
  refresh(){
    if(this.closed)return;
    const rect=this.host.getBoundingClientRect(),root=this.scroll.getBoundingClientRect();
    const native=isAndroidNative();
    const margin=Math.max(240,root.height*(native ? .35 : .5));
    const wanted=[];
    for(const [i,tile] of this.rows.entries()){
      const top=rect.top+rect.height*tile.start/this.plan.total,bottom=rect.top+rect.height*tile.end/this.plan.total;
      if(bottom>=root.top-margin&&top<=root.bottom+margin){wanted.push({i,distance:Math.abs((top+bottom-root.top-root.bottom)/2)});continue;}
      this.jobs.get(i)?.render.cancel();this.jobs.delete(i);
      // A small hysteresis keeps recently seen pixels when the reader scrolls back.
      if(native && tile.canvas && bottom>=root.top-margin*1.6 && top<=root.bottom+margin*1.6)continue;
      if(tile.canvas){tile.canvas.width=tile.canvas.height=0;tile.canvas.remove();tile.canvas=null;}
    }
    wanted.sort((a,b)=>a.distance-b.distance);
    for(const {i} of wanted){
      if(this.jobs.size>=(native?1:2))break;
      const tile=this.rows[i];if(!tile.canvas&&!this.jobs.has(i)&&!tile.failed)this.draw(i);
    }
  }
  draw(i){
    const tile=this.rows[i],canvas=document.createElement('canvas'),p=this.plan;
    canvas.width=p.pixels;canvas.height=tile.end-tile.start;
    const vp=this.page.getViewport({scale:p.pixels/this.base.width});
    const render=this.page.render({canvasContext:canvas.getContext('2d',{alpha:false}),viewport:vp,transform:[1,0,0,1,0,-tile.start]});
    const job={render};this.jobs.set(i,job);
    render.promise.then(()=>{
      if(this.closed||this.jobs.get(i)!==job)return;
      tile.canvas=canvas;tile.row.replaceChildren(canvas);
    }).catch(error=>{
      if(this.closed||this.jobs.get(i)!==job||['AbortError','RenderingCancelledException'].includes(error?.name))return;
      tile.failed=true;
      const retry=document.createElement('button');retry.className='tile-retry';retry.textContent='Retry image';
      retry.addEventListener('click',()=>{tile.failed=false;retry.remove();this.refresh();});tile.row.append(retry);
    }).finally(()=>{
      if(!canvas.isConnected)canvas.width=canvas.height=0;
      if(this.jobs.get(i)===job)this.jobs.delete(i);
      if(!this.closed)this.schedule();
    });
  }
  destroy(){
    this.closed=true;cancelAnimationFrame(this.raf);this.scroll.removeEventListener('scroll',this.schedule);
    for(const job of this.jobs.values())job.render.cancel();this.jobs.clear();
    for(const tile of this.rows)if(tile.canvas)tile.canvas.width=tile.canvas.height=0;
    this.host.remove();this.rows=[];
  }
}
