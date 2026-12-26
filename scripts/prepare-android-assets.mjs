import {mkdir, copyFile, cp, rm, readdir, readFile, writeFile} from 'node:fs/promises';
import {gunzip} from 'node:zlib';
import {createHash} from 'node:crypto';
import {promisify} from 'node:util';
const unzip=promisify(gunzip);
const root=new URL('../',import.meta.url);
const dst=new URL('android/app/src/main/res/drawable-nodpi/',root);
const nativeWeb=new URL('work/android-web/',root);
await mkdir(dst,{recursive:true});
for(const [source,destination] of [['icon-512.png','bookworm_icon.png'],['icon-maskable.png','bookworm_foreground.png']]){
  await copyFile(new URL('app/assets/'+source,root),new URL(destination,dst));
}
// Keep the normal Web build byte-for-byte unchanged. Only the native asset copy
// is transformed, because Android's packager normalizes .gz asset names.
await rm(nativeWeb,{recursive:true,force:true});
await mkdir(nativeWeb,{recursive:true});
await cp(new URL('dist/',root),nativeWeb,{recursive:true});
const vendor=new URL('vendor/',nativeWeb);
const coreRoot=new URL('node_modules/tesseract.js-core/',root);
const expectedCore='8f04aa0cc81e7bde33f80e92fa01a7a665f0b4884d098acf5de9c7104a11dfaa';
const expectedSimd='ce20eda9533cbed1e6c2b4276fbae1e0adc61b6754b5513084be601787b457cf';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
if(hash(await readFile(new URL('tesseract-core-lstm.wasm.js',coreRoot)))!==expectedCore)throw Error('Native OCR core does not match the existing pinned version');
const simd=await readFile(new URL('tesseract-core-simd-lstm.wasm.js',coreRoot));
if(hash(simd)!==expectedSimd)throw Error('Native SIMD core hash mismatch');
await writeFile(new URL('tesseract-core-simd-lstm.wasm.js',vendor),simd);

let models=0;
for(const name of await readdir(vendor)){
  if(!name.endsWith('.traineddata.gz'))continue;
  const source=new URL(name,vendor);
  await writeFile(new URL(name.slice(0,-3),vendor),await unzip(await readFile(source)));
  await rm(source); models++;
}
if(models!==11)throw Error('Missing native OCR models: '+models);
// The APK is already offline and must never register a PWA service worker.
await rm(new URL('sw.js',nativeWeb),{force:true});
console.log('Android branding and '+models+' local OCR models prepared; normal dist unchanged.');
