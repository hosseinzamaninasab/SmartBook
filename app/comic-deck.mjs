import {isAndroidNative} from './native-android.mjs';
import {isTallPage,TiledPage} from './page-tiles.mjs';
import {canPair, displaySize, isWide, normalizedOffset, stripWindow} from './comic-layout.mjs';

// A read-only presentation layer over the existing local PDF/CBZ/EPUB adapter.
// Only a bounded window of placeholders and a handful of canvases are kept.
export class ComicDeck {
  constructor(scroll, host, moved) {
    Object.assign(this,{scroll,host,moved,epoch:0,ratios:new Map(),frames:new Map(),tasks:new Map(),page:1,last:1,offset:0});
    scroll.addEventListener('scroll',()=>{if(this.active && this.settings.mode==='strip' && !this.busy) this.queueScroll();},{passive:true});
  }
  clear() {
    this.epoch++;
    cancelAnimationFrame(this.raf);this.raf=0;this.busy=false;
    for(const task of this.tasks.values()) task.cancel?.();
    this.tasks.clear();
    for(const frame of this.frames.values())frame._tiles?.destroy();
    for(const canvas of this.host.querySelectorAll('canvas')) canvas.width=canvas.height=0;
    this.host.replaceChildren();this.frames.clear();
  }
  close() {
    this.clear();this.active=false;this.doc=null;this.ratios.clear();this.host.hidden=true;
  }
  async size(n) {
    if(this.ratios.has(n))return this.ratios.get(n);
    const doc=this.doc;
    const pg=await doc.getPage(n);const vp=pg.getViewport({scale:1});
    if(doc!==this.doc)throw new DOMException('Book changed','AbortError');
    const size={n,width:vp.width,height:vp.height};
    this.ratios.set(n,size);return size;
  }
  setDocument(doc,total) {
    if(this.doc!==doc){this.close();this.doc=doc;this.total=total;}
  }
  dimensions() {
    return {width:Math.max(120,this.scroll.clientWidth-16),height:Math.max(120,this.scroll.clientHeight-16)};
  }
  async reflow(){
    if(this.active&&!this.busy&&this.viewSize!==this.scroll.clientWidth+'x'+this.scroll.clientHeight)
      await this.open(this.page,this.settings,this.offset);
  }
  get strip(){return this.settings?.mode==='strip';}
  get spread(){return this.settings?.mode==='spread' && this.scroll.clientWidth>=680;}
  async previous() {
    if(!this.spread)return Math.max(1,this.page-1);
    const right=this.page-1;
    if(right<=1)return Math.max(1,right);
    try {
      const [a,b]=await Promise.all([this.size(right-1),this.size(right)]);
      return canPair(a,b,this.settings.cover)?right-1:right;
    } catch {return right;}
  }
  async open(n,settings,offset=0) {
    if(!this.doc)return;
    n=Math.max(1,Math.min(this.total,n));
    this.clear();this.active=true;this.busy=true;this.settings=settings;this.page=this.last=n;this.offset=normalizedOffset(offset);
    this.host.hidden=false;
    this.host.dataset.mode=settings.mode;this.host.dataset.tone=settings.tone;
    this.viewSize=this.scroll.clientWidth+'x'+this.scroll.clientHeight;
    this.host.dataset.direction=settings.direction;
    const ticket=this.epoch;
    try {
      if(this.strip) await this.openStrip(n,this.offset,ticket);
      else {
        const first=await this.size(n).catch(()=>({n,width:700,height:1000}));
        if(ticket!==this.epoch)return;
        let second;
        if(this.spread && n<this.total && !(settings.cover&&n===1) && !isWide(first)) {
          second=await this.size(n+1).catch(()=>null);
          if(!canPair(first,second,settings.cover))second=null;
        }
        if(ticket!==this.epoch)return;
        const pages=second?[first,second]:[first];this.last=pages.at(-1).n;
        this.host.dataset.pair=String(pages.length);
        const {width,height}=this.dimensions();
        const slot=(width-(pages.length-1)*4)/pages.length;
        for(const size of pages){
          const frame=this.frame(size.n);
          this.resizeFrame(frame,size,slot,height,false);
          this.host.append(frame);
        }
        this.scroll.scrollTo(0,0);
        await Promise.all(pages.map(p=>this.draw(p.n,ticket)));
      }
    } finally {if(ticket===this.epoch){this.busy=false;this.moved(this.page,this.offset,this.last);if(this.strip)this.queueScroll();if(this.viewSize!==this.scroll.clientWidth+'x'+this.scroll.clientHeight)requestAnimationFrame(()=>void this.reflow().catch(()=>{}));}}
  }
  frame(n) {
    const figure=document.createElement('figure');figure.className='comic-page';figure.dataset.page=String(n);
    figure.setAttribute('aria-label','Page '+n);
    const label=document.createElement('span');label.className='comic-page-number';label.textContent=String(n);figure.append(label);
    this.frames.set(n,figure);return figure;
  }
  resizeFrame(frame,base,width,height,strip) {
    const fit=displaySize(base,width,height,this.settings.fit,this.settings.zoom,strip);
    frame.style.width=fit.width+'px';frame.style.height=fit.height+'px';frame._size=fit;
  }
  stripWidth(){return Math.min(this.dimensions().width,880);}
  topOf(frame){return this.scroll.scrollTop+frame.getBoundingClientRect().top-this.scroll.getBoundingClientRect().top;}
  anchor(){
    if(!this.frames.size)return {n:this.page,offset:this.offset};
    const root=this.scroll.getBoundingClientRect();const y=root.top+Math.min(root.height*.18,80);
    let frame=[...this.frames.values()].find(f=>f.getBoundingClientRect().bottom>=y)||[...this.frames.values()].at(-1);
    const rect=frame.getBoundingClientRect();
    return {n:Number(frame.dataset.page),offset:normalizedOffset((root.top-rect.top)/Math.max(1,rect.height))};
  }
  restore(n,offset) {
    const frame=this.frames.get(n);if(frame)this.scroll.scrollTop=Math.max(0,this.topOf(frame)+frame.getBoundingClientRect().height*normalizedOffset(offset));
  }
  async openStrip(n,offset,ticket) {
    const estimated=await this.size(n).catch(()=>({n,width:700,height:1100}));
    if(ticket!==this.epoch)return;
    this.host.dataset.pair='1';const fragment=document.createDocumentFragment(),width=this.stripWidth(),{height}=this.dimensions();
    for(const i of stripWindow(n,this.total)) {
      const frame=this.frame(i);this.resizeFrame(frame,this.ratios.get(i)||estimated,width,height,true);fragment.append(frame);
    }
    this.host.append(fragment);this.restore(n,offset);
    await this.draw(n,ticket);
    if(ticket===this.epoch)this.restore(n,offset);
  }
  queueScroll(){
    cancelAnimationFrame(this.raf);
    this.raf=requestAnimationFrame(()=>this.onScroll());
  }
  onScroll(){
    if(!this.active||!this.strip||this.busy||!this.frames.size)return;
    const {n,offset}=this.anchor();this.page=this.last=n;this.offset=offset;this.moved(n,offset,n);
    const first=this.frames.keys().next().value,last=[...this.frames.keys()].at(-1);
    if((n-first<=2&&first>1)||(last-n<=2&&last<this.total)){
      void this.open(n,this.settings,offset).catch(()=>{});return;
    }
    // Cancel/evict distant pages. Two new rasterizations at a time; each canvas
    // is capped by both pixel count and the maximum side length.
    const native=isAndroidNative(),radius=native?1:3;
    for(const [i,frame] of this.frames)if(Math.abs(i-n)>radius){
      this.tasks.get(i)?.cancel?.();this.tasks.delete(i);
      frame._tiles?.destroy();frame._tiles=null;
      const canvas=frame.querySelector('canvas');if(canvas){canvas.width=canvas.height=0;canvas.remove();}
    }
    for(const i of (native?[n,n+1,n-1]:[n,n+1,n-1,n+2,n-2,n+3,n-3])){
      if(this.tasks.size>=(native?1:2))break;
      if(this.frames.has(i)&&!this.tasks.has(i)&&!this.frames.get(i).querySelector('canvas,.page-tiles,.comic-retry'))
        void this.draw(i,this.epoch).finally(()=>{if(this.active&&this.strip)this.queueScroll();});
    }
  }
  async draw(n,ticket) {
    const frame=this.frames.get(n);if(!frame||ticket!==this.epoch||this.tasks.has(n))return;
    const task={cancelled:false,cancel(){this.cancelled=true;this.drawing?.cancel();}};
    this.tasks.set(n,task);
    let canvas;
    try{
      const pg=await this.doc.getPage(n),base=pg.getViewport({scale:1});
      if(task.cancelled||ticket!==this.epoch)return;
      this.ratios.set(n,{n,width:base.width,height:base.height});
      if(this.strip){
        const anchor=this.anchor();
        this.resizeFrame(frame,base,this.stripWidth(),this.dimensions().height,true);
        this.restore(anchor.n,anchor.offset);
      }
      const {width,height,density}=frame._size;
      if(isTallPage(base)&&height>2000){
        frame._tiles=new TiledPage(pg,base,frame,this.scroll,width,height);
        return;
      }
      const vp=pg.getViewport({scale:width/base.width*density});
      canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.floor(vp.width));canvas.height=Math.max(1,Math.floor(vp.height));
      canvas.setAttribute('aria-label','Original page '+n);
      task.drawing=pg.render({canvasContext:canvas.getContext('2d',{alpha:false}),viewport:vp});
      await task.drawing.promise;
      if(task.cancelled||ticket!==this.epoch)return;
      frame.prepend(canvas);canvas=null;
    }catch(error){
      if(!task.cancelled&&ticket===this.epoch){
        const retry=document.createElement('button');retry.className='comic-retry';retry.textContent='Page '+n+' · Retry';
        retry.addEventListener('click',()=>{retry.remove();void this.draw(n,this.epoch);});
        frame.append(retry);
      }
    }finally{
      if(canvas)canvas.width=canvas.height=0;
      if(this.tasks.get(n)===task)this.tasks.delete(n);
    }
  }
}
