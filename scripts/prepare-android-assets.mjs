import {mkdir, copyFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const dst=new URL('android/app/src/main/res/drawable-nodpi/',root);
await mkdir(dst,{recursive:true});
for(const [source,destination] of [['icon-512.png','bookworm_icon.png'],['icon-maskable.png','bookworm_foreground.png']]){
  await copyFile(new URL('app/assets/'+source,root),new URL(destination,dst));
}
console.log('Android branding prepared from the verified Book Worm artwork.');
