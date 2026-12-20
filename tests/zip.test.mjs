import test from 'node:test';
import assert from 'node:assert/strict';
import {crc32,deflateRawSync} from 'node:zlib';
import {smartbookFromZip} from '../app/zip.mjs';

const book = Buffer.from('SBPKG001-demo package');
function archive({filename = 'book.smartbook', method = 8, checksum = crc32(book)} = {}) {
  const name = Buffer.from(filename);
  const bytes = method === 8 ? deflateRawSync(book) : book;
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50,0);
  local.writeUInt16LE(method,8);
  local.writeUInt16LE(name.length,26);
  const directory = Buffer.alloc(46);
  directory.writeUInt32LE(0x02014b50,0);
  directory.writeUInt16LE(method,10);
  directory.writeUInt32LE(checksum,16);
  directory.writeUInt32LE(bytes.length,20);
  directory.writeUInt32LE(book.length,24);
  directory.writeUInt16LE(name.length,28);
  const tail = Buffer.alloc(22);
  tail.writeUInt32LE(0x06054b50,0);
  tail.writeUInt16LE(1,8);
  tail.writeUInt16LE(1,10);
  tail.writeUInt32LE(directory.length+name.length,12);
  tail.writeUInt32LE(local.length+name.length+bytes.length,16);
  return new Blob([local,name,bytes,directory,name,tail]);
}

test('opens compressed and stored SmartBook ZIP files', async () => {
  for (const method of [0,8]) {
    const output = await smartbookFromZip(archive({method}));
    assert.deepEqual(Buffer.from(await output.arrayBuffer()),book);
  }
});

test('rejects broken ZIP files and ZIP files without a SmartBook package', async () => {
  await assert.rejects(smartbookFromZip(new Blob(['not a ZIP'])), /Invalid ZIP/);
  await assert.rejects(smartbookFromZip(archive({filename:'other.pdf'})), /ZIP needs one/);
  await assert.rejects(smartbookFromZip(archive({checksum:0})), /Invalid ZIP/);
});

import {zip,epub} from './archive-fixtures.mjs';
import {imageNames,unwrapBook} from '../app/archives.mjs';
import {zipEntries} from '../app/zip.mjs';

test('comic ZIP sorts nested pages numerically and ignores metadata',async()=>{
  const comic=new File([zip({'10.jpg':'last','2.jpg':'second','1.jpg':'first','__MACOSX/1.png':'ignore','ComicInfo.xml':'meta'})],'book.zip');
  assert.deepEqual(imageNames(await zipEntries(comic)),['1.jpg','2.jpg','10.jpg']);
  assert.equal((await unwrapBook(comic)).name,'book.cbz');
});
test('ZIP handles one embedded book or a renamed EPUB without guessing between books',async()=>{
  for (const name of ['sample.pdf','book.epub','sample.cbz','book.smartbook']) {
    const file=await unwrapBook(new File([zip({['dir/'+name]:'contents'})],'test.zip'));
    assert.equal(file.name,name);
    assert.equal(await file.text(),'contents');
  }
  assert.equal((await unwrapBook(new File([epub],'test.zip'))).name,'test.epub');
  await assert.rejects(unwrapBook(new File([zip({'1.pdf':'a','2.pdf':'b'})],'test.zip')),/Multiple books/);
  await assert.rejects(unwrapBook(new File([zip({'file.txt':'x'})],'test.zip')),/No pages/);
});
