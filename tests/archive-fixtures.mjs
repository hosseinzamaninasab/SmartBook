import {crc32,deflateRawSync} from 'node:zlib';
export function zip(files) {
  const local=[], central=[];
  let offset=0;
  for (const [file,value] of Object.entries(files)) {
    const name=Buffer.from(file), raw=Buffer.from(value), method=file==='mimetype'?0:8;
    const compressed=method?deflateRawSync(raw):raw;
    const header=Buffer.alloc(30), dir=Buffer.alloc(46);
    header.writeUInt32LE(0x04034b50);
    header.writeUInt16LE(20,4);
    header.writeUInt16LE(method,8);
    header.writeUInt32LE(crc32(raw),14);
    header.writeUInt32LE(compressed.length,18);
    header.writeUInt32LE(raw.length,22);
    header.writeUInt16LE(name.length,26);
    dir.writeUInt32LE(0x02014b50);
    header.copy(dir,6,4,30);
    dir.writeUInt32LE(offset,42);
    local.push(header,name,compressed);
    central.push(dir,name);
    offset+=30+name.length+compressed.length;
  }
  const end=Buffer.alloc(22), directory=Buffer.concat(central);
  end.writeUInt32LE(0x06054b50);
  for (const pos of [8,10]) end.writeUInt16LE(central.length/2,pos);
  end.writeUInt32LE(directory.length,12);
  end.writeUInt32LE(offset,16);
  return Buffer.concat([...local,directory,end]);
}

export const epub=zip({
  mimetype:'application/epub+zip',
  'META-INF/container.xml':'<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OPS/book.opf"/></rootfiles></container>',
  'OPS/book.opf':'<package xmlns="http://www.idpf.org/2007/opf"><manifest><item id="b" href="end.xhtml"/><item id="a" href="text/start.xhtml"/></manifest><spine><itemref idref="a"/><itemref idref="b"/></spine></package>',
  'OPS/text/start.xhtml':'<html xmlns="http://www.w3.org/1999/xhtml"><body><h1>Introduction</h1><p>Hello <em>reader</em> today.</p><script>window.injected=true</script><img src="https://invalid.example/ignored.png"/></body></html>',
  'OPS/end.xhtml':'<html><body><p>Finish here.</p></body></html>'
});
