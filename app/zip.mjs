const endSignature = 0x06054b50;
const entrySignature = 0x02014b50;
const localSignature = 0x04034b50;
const maxDirectory = 2 ** 22;
const maxPackage = 2 ** 28;
const utf8 = new TextDecoder();
const crc32 = Uint32Array.from({length:256}, (_, byte) => {
  for (let bit = 0; bit < 8; bit++) byte = (byte >>> 1) ^ ((byte & 1) ? 0xedb88320 : 0);
  return byte;
});

function requireZip(ok) {
  if (!ok) throw new Error('Invalid ZIP');
}

export async function zipEntries(file) {
  const tailOffset = Math.max(0, file.size - (22 + 65535));
  const tail = new DataView(await file.slice(tailOffset).arrayBuffer());
  let end = tail.byteLength - 22;
  while (end >= 0 && (tail.getUint32(end,true) !== endSignature ||
    end + 22 + tail.getUint16(end+20,true) !== tail.byteLength)) end--;
  requireZip(end >= 0 && tail.getUint16(end+4,true) === 0 && tail.getUint16(end+6,true) === 0);
  const count = tail.getUint16(end+10,true);
  const length = tail.getUint32(end+12,true);
  const offset = tail.getUint32(end+16,true);
  requireZip(count === tail.getUint16(end+8,true) && length <= maxDirectory && offset+length <= tailOffset+end);
  const bytes = await file.slice(offset,offset+length).arrayBuffer();
  const directory = new DataView(bytes);
  const entries = new Map();
  let cursor = 0;
  for (let index = 0; index < count; index++) {
    requireZip(cursor+46 <= length && directory.getUint32(cursor,true) === entrySignature);
    const nameLength = directory.getUint16(cursor+28,true);
    const next = cursor + 46 + nameLength + directory.getUint16(cursor+30,true) + directory.getUint16(cursor+32,true);
    requireZip(next <= length && directory.getUint16(cursor+34,true) === 0);
    const name = utf8.decode(bytes.slice(cursor+46,cursor+46+nameLength));
    if (!name.endsWith('/') && !name.split('/').some(part=>part.startsWith('.') || part==='__MACOSX')) {
      requireZip(!entries.has(name) && !name.startsWith('/') && !name.includes('\\') && name.length<=2048);
      const flags = directory.getUint16(cursor+8,true);
      const method = directory.getUint16(cursor+10,true);
      const checksum = directory.getUint32(cursor+16,true);
      const compressed = directory.getUint32(cursor+20,true);
      const size = directory.getUint32(cursor+24,true);
      const start = directory.getUint32(cursor+42,true);
      requireZip(!(flags & 1) && (method === 0 || method === 8) && size <= maxPackage && start+30 <= offset && compressed <= maxPackage);
      entries.set(name,{name,method,checksum,compressed,size,start,offset});
    }
    cursor = next;
  }
  return entries;
}

export async function smartbookFromZip(file) {
  const packages = [...(await zipEntries(file)).values()].filter(e=>/\.smartbook$/i.test(e.name));
  if (packages.length!==1) throw new Error('ZIP needs one SmartBook package');
  return extractEntry(file, packages[0]);
}

export async function extractEntry(file, entry) {
  requireZip(entry);
  const {method,checksum,compressed,size,start,offset} = entry;
  const header = new DataView(await file.slice(start,start+30).arrayBuffer());
  requireZip(header.getUint32(0,true) === localSignature && !(header.getUint16(6,true) & 1) &&
    header.getUint16(8,true) === method);
  const data = start + 30 + header.getUint16(26,true) + header.getUint16(28,true);
  requireZip(data+compressed <= offset && (method !== 0 || compressed === size));
  let contents = file.slice(data,data+compressed).stream();
  if (method === 8) {
    try { contents = contents.pipeThrough(new DecompressionStream('deflate-raw')); }
    catch { throw new Error('ZIP decompression unavailable'); }
  }
  let read = 0, crc = -1;
  const checked = contents.pipeThrough(new TransformStream({
    transform(chunk, output) {
      read += chunk.length;
      requireZip(read <= size);
      for (const byte of chunk) crc = (crc >>> 8) ^ crc32[(crc ^ byte) & 255];
      output.enqueue(chunk);
    },
    flush() {
      requireZip(read === size && ((crc ^ -1) >>> 0) === checksum);
    }
  }));
  try { return await new Response(checked).blob(); }
  catch { throw new Error('Invalid ZIP'); }
}
