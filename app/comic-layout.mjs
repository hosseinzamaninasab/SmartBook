// Display-only settings. Reading direction never changes original page numbers.
export const comicPresets = {
  study: {mode:'study'},
  manga: {mode:'paged', direction:'rtl', fit:'page', cover:true, tone:'original', zoom:1},
  comic: {mode:'spread', direction:'ltr', fit:'page', cover:true, tone:'original', zoom:1},
  webtoon: {mode:'strip', direction:'ltr', fit:'width', cover:false, tone:'original', zoom:1}
};
const oneOf=(value, options, fallback)=>options.includes(value)?value:fallback;
export function readingSettings(value, total=Infinity) {
  const x=value && typeof value==='object'?value:{};
  return {
    mode:oneOf(x.mode,['study','paged','spread','strip'],'study'),
    direction:oneOf(x.direction,['ltr','rtl'],'ltr'),
    fit:oneOf(x.fit,['page','width','height'],'page'),
    tone:oneOf(x.tone,['original','dim','gray','sepia'],'original'),
    cover:x.cover!==false, tap:x.tap!==false,
    zoom:Number.isFinite(x.zoom)?Math.min(2.5,Math.max(.65,x.zoom)):1,
    bookmarks:Array.isArray(x.bookmarks)?[...new Set(x.bookmarks.filter(n=>Number.isInteger(n)&&n>=1&&n<=total))].sort((a,b)=>a-b).slice(0,2000):[]
  };
}
export function normalizedOffset(value) {return Number.isFinite(value)?Math.max(0,Math.min(.999,value)):0;}
export function stripWindow(page,total,radius=10) {
  const first=Math.max(1,page-radius), last=Math.min(total,page+radius);
  return Array.from({length:last-first+1},(_,i)=>first+i);
}
export function isWide(size) {return Boolean(size && size.width/size.height>=1.15);}
export function canPair(first,second,cover) {
  return Boolean(first && second && !(cover && first.n===1) && !isWide(first) && !isWide(second));
}
export function displaySize(base, width, height, fit, zoom=1, strip=false) {
  const scale=strip||fit==='width'?width/base.width:fit==='height'?height/base.height:Math.min(width/base.width,height/base.height);
  const w=Math.max(1,base.width*scale*zoom),h=Math.max(1,base.height*scale*zoom);
  return {width:w,height:h,density:Math.min(2,Math.sqrt(4_000_000/(w*h)),8190/Math.max(w,h))};
}
