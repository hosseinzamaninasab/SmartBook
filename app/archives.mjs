import {zipEntries, extractEntry} from './zip.mjs';
import {bookLanguage} from './languages.mjs';

const imagePattern = /\.(?:png|jpe?g|webp|gif|avif)$/i;
const order = new Intl.Collator('en',{numeric:true,sensitivity:'base'});
export function imageNames(entries) {
  return [...entries.keys()].filter(name=>imagePattern.test(name))
    .sort((a,b)=>order.compare(a,b)||(a<b?-1:a>b?1:0));
}

// Group naturally sorted image folders into table-of-contents entries.
export function imageToc(pages) {
  const chapters=[];let previous;
  for(let i=0;i<pages.length;i++){
    const parent=pages[i].split('/').slice(0,-1).join('/');
    if(parent!==previous){chapters.push([i+1,parent.split('/').filter(Boolean).join(' / ').slice(0,120)||'First page']);previous=parent;}
  }
  return chapters.length>1?chapters.slice(0,1000):[];
}
export async function unwrapBook(file) {
  if (!/\.zip$/i.test(file.name)) return file;
  const entries = await zipEntries(file);
  if (entries.has('META-INF/container.xml')) return new File([file],file.name.replace(/\.zip$/i,'.epub'));
  const books = [...entries.values()].filter(e=>/\.(smartbook|epub|cbz|pdf)$/i.test(e.name));
  if (books.length>1) throw new Error('Multiple books');
  if (books.length) return new File([await extractEntry(file,books[0])],books[0].name.split('/').pop());
  if (!imageNames(entries).length) throw new Error('No pages');
  return new File([file],file.name.replace(/\.zip$/i,'.cbz'));
}

// Only resolve archive-relative references. Never attach publisher HTML to the reader DOM.
function resolvePath(base, ref) {
  if (!ref || /^(?:[a-z]+:|\/)/i.test(ref)) return;
  const parts=base.split('/').slice(0,-1);
  for (const part of decodeURIComponent(ref.split(/[?#]/)[0]).split('/')) {
    if (part==='..') { if (!parts.length) return; parts.pop(); }
    else if (part && part!=='.') parts.push(part);
  }
  return parts.join('/');
}

async function epubIndex(file,entries) {
  let remaining=32*1024*1024;
  async function xml(path) {
    const entry=entries.get(path);
    if (!entry || entry.size>6*1024*1024 || (remaining-=entry.size)<0) throw new Error('Invalid EPUB');
    const text=await (await extractEntry(file,entry)).text();
    if (/<!ENTITY/i.test(text)) throw new Error('Invalid EPUB');
    const doc=new DOMParser().parseFromString(text.replaceAll('&nbsp;','&#160;'),'application/xml');
    if (doc.getElementsByTagNameNS('*','parsererror').length) throw new Error('Invalid EPUB');
    return doc;
  }
  const tags=(doc,tag)=>Array.from(doc.getElementsByTagNameNS('*',tag));
  const container=await xml('META-INF/container.xml');
  const opf=tags(container,'rootfile')[0]?.getAttribute('full-path');
  const pkg=await xml(opf);
  const manifest=new Map(tags(pkg,'item').map(item=>[item.getAttribute('id'),resolvePath(opf,item.getAttribute('href'))]));
  const pages=[], toc=[];
  const spine=tags(pkg,'itemref');
  if (spine.length>4096) throw new Error('Invalid EPUB');
  for (const ref of spine) {
    const path=manifest.get(ref.getAttribute('idref'));
    if (!path) throw new Error('Invalid EPUB');
    if (imagePattern.test(path)) {pages.push(path); continue;}
    const chapter=await xml(path);
    const start=pages.length;
    const body=tags(chapter,'body')[0] || chapter.documentElement;
    let blocks=[], length=0, text='', heading=false, title='';
    function finishPage() {
      if (blocks.length) pages.push(blocks);
      blocks=[]; length=0;
    }
    function flush() {
      let value=text.replace(/\s+/gu,' ').trim();
      text='';
      if (!value) return;
      if (heading && !title) title=value.slice(0,120);
      while (value.length) {
        let n=value.length;
        if (n>900) {
          n=value.lastIndexOf(' ',900);
          if (n<400) n=900;
          if (/[\uD800-\uDBFF]/.test(value[n-1])) n--;
        }
        if (length+n>1100 || blocks.length>=18) finishPage();
        blocks.push({text:value.slice(0,n),heading});
        length+=n;
        value=value.slice(n).trimStart();
      }
    }
    function visit(node,depth=0) {
      if (depth>100) throw new Error('Invalid EPUB');
      if (node.nodeType===3 || node.nodeType===4) {text+=node.nodeValue;return;}
      if (node.nodeType!==1) return;
      const tag=node.localName.toLowerCase();
      if (['script','style','head','iframe','object','audio','video','noscript','rt','rp'].includes(tag) || node.hasAttribute('hidden')) return;
      if (tag==='img' || tag==='image') {
        const name=resolvePath(path,node.getAttribute('src') || node.getAttribute('href') || node.getAttribute('xlink:href'));
        if (name && imagePattern.test(name) && entries.has(name)) {flush();finishPage();pages.push(name);}
        return;
      }
      const block=/^(p|div|section|article|li|br|h[1-6]|tr|td|blockquote|figcaption|pre)$/.test(tag);
      if (block) flush();
      const prev=heading;
      if (/^h[1-6]$/.test(tag)) heading=true;
      for (const child of node.childNodes) visit(child,depth+1);
      if (block) flush();
      heading=prev;
    }
    visit(body);flush();finishPage();
    if (pages.length>start) toc.push([start+1,title || tags(chapter,'title')[0]?.textContent.trim().slice(0,120) || 'Section '+(toc.length+1)]);
    if (pages.length>20000) throw new Error('Invalid EPUB');
  }
  return {pages,toc};
}

function page(number,width,height,draw,groups) {
  return {pageNumber:number,groups,
    getViewport:({scale})=>({width:width*scale,height:height*scale,scale}),
    render({canvasContext:ctx,viewport,transform}) {
      let cancelled=false;
      const promise=Promise.resolve().then(()=>{
        if (cancelled) throw new DOMException('Cancelled','AbortError');
        ctx.save();
        try {
          ctx.fillStyle='#fff';ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height);
          if (transform) ctx.transform(...transform);
          ctx.scale(viewport.scale,viewport.scale);
          draw(ctx);
        } finally {ctx.restore();}
      });
      return {promise,cancel(){cancelled=true;}};
    }
  };
}

function textPage(number,blocks,language) {
  const width=700, margin=44, runs=[], groups=[];
  const ctx=document.createElement('canvas').getContext('2d');
  const locale=bookLanguage(language),ja=['ja','zh'].includes(locale);
  const segmenter=ja && globalThis.Intl?.Segmenter && new Intl.Segmenter(locale,{granularity:'word'});
  let y=margin;
  for (const block of blocks) {
    const size=block.heading?40:30, line=size*1.52;
    const font=(block.heading?'bold ':'')+size+'px Georgia, serif';
    ctx.font=font;
    const tokens=segmenter ? Array.from(segmenter.segment(block.text),s=>s.segment) :
      ja ? Array.from(block.text) : block.text.split(/(\s+)/u);
    let x=margin;
    const words=[];
    for (const token of tokens) {
      if (!token) continue;
      const w=Math.min(width-2*margin,ctx.measureText(token).width);
      if (!token.trim()) {x+=w;continue;}
      if (x+w>width-margin) {x=margin;y+=line;}
      if (!w) continue;
      const left=['ar','fa'].includes(language)?width-x-w:x;
      runs.push({token,x:left,y,font,size,w});
      words.push([token,left/width,y,w/width,size*1.18,100]);
      x+=w;
    }
    if (words.length) groups.push({kind:block.heading?'heading':'paragraph',words});
    y+=line+16;
  }
  const height=Math.max(920,y+margin);
  for (const {words} of groups) for (const word of words) {word[2]/=height;word[4]/=height;}
  return page(number,width,height,ctx=>{
    ctx.fillStyle='#20332d';
    for (const {font,token,x,y,size,w} of runs) {ctx.font=font;ctx.fillText(token,x,y+size,w);}
  },groups);
}

export async function openArchive(source,format,language) {
  const file=source.toBlob ? await source.toBlob() : source;
  const entries=await zipEntries(file);
  const names=format==='epub'?null:imageNames(entries);
  const {pages,toc}=format==='epub' ? await epubIndex(file,entries) : {pages:names,toc:imageToc(names)};
  if (!pages.length) throw new Error('No pages');
  let cached, closed=false;
  async function load(n) {
    const item=pages[n-1];
    if (!item || closed) throw new Error('No pages');
    if (Array.isArray(item)) return textPage(n,item,language);
    const entry=entries.get(item);
    if (!entry || entry.size>48*1024*1024) throw new Error('Invalid image');
    const blob=await extractEntry(file,entry);
    const image=new Image();
    const url=URL.createObjectURL(blob);
    try {
      image.src=url;
      await image.decode();
      if (!image.naturalWidth || image.naturalWidth*image.naturalHeight>64000000) throw new Error();
      return page(n,image.naturalWidth,image.naturalHeight,ctx=>ctx.drawImage(image,0,0));
    } catch {throw new Error('Invalid image');}
    finally {URL.revokeObjectURL(url);}
  }
  return {numPages:pages.length,toc,
    hasNativeText:n=>Array.isArray(pages[n-1]),
    getPage(n) {
      if (cached?.n!==n) cached={n,promise:load(n)};
      return cached.promise;
    },
    async destroy(){closed=true;cached=null;}
  };
}
