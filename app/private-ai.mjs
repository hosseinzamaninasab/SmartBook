export function previewCrop(canvas,source,{x,y,w,h}) {
  const width=source.width*w,height=source.height*h;
  const scale=Math.min(1,1000/Math.max(width,height));
  canvas.width=Math.max(1,Math.round(width*scale));
  canvas.height=Math.max(1,Math.round(height*scale));
  canvas.getContext('2d').drawImage(source,x*source.width,y*source.height,width,height,0,0,canvas.width,canvas.height);
}

export async function askPrivateAI(payload,signal) {
  const response=await fetch('./api/translate',{method:'POST',credentials:'same-origin',cache:'no-store',
    redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal});
  if(response.status===429) throw Error('Rate or daily limit reached. Try later.');
  if(!response.ok) throw Error('Translation unavailable. Check your private server or try a smaller selection.');
  return response.json();
}
