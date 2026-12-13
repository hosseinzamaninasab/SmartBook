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
