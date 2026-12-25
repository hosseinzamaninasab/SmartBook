import {bookOcr, targetNames} from './languages.mjs';
import {all, get, mergeBook, storedPdf} from './storage.mjs';
import {openArchive, unwrapBook} from './archives.mjs';
import {readingSettings,normalizedOffset} from './comic-layout.mjs';

export const magic = 'SBPKG001';
export const textbookHash = 'c2425f3be07a9f6967e7ca8996261b3c31ed18bfbc15517bc64eddb2a717ea7f';
const utf8 = new TextDecoder('utf-8', {fatal: true});
const MAX_JSON = 32 * 1024 * 1024;

export async function sha256(blob) {
  if (!globalThis.crypto?.subtle) throw new Error('Secure context required');
  const bytes = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('');
}

function assert(ok) {
  if (!ok) throw new Error('Invalid SmartBook data');
}

function validWordBox([x,y,w,h]) {
  return [x,y,w,h].every(Number.isFinite) && x >= 0 && y >= 0 && w > 0 && h > 0 &&
    x + w <= 1.002 && y + h <= 1.002;
}

export function checkPage(page, count) {
  assert(page && Number.isInteger(page.page) && page.page >= 1 && page.page <= count);
  assert(Array.isArray(page.groups) && page.groups.length <= 2500);
  for (const group of page.groups) {
    assert(group && ['paragraph', 'cell', 'caption', 'heading'].includes(group.kind));
    assert(Array.isArray(group.words) && group.words.length > 0 && group.words.length <= 8000);
    for (const word of group.words) {
      assert(Array.isArray(word) && [6,7].includes(word.length) && typeof word[0] === 'string' && word[0].length <= 1000);
      const [, x, y, w, h, confidence, fragments] = word;
      assert(validWordBox([x,y,w,h]) && Number.isFinite(confidence) && confidence >= -1 && confidence <= 100);
      if (word.length === 7) assert(Array.isArray(fragments) && fragments.length > 0 && fragments.length <= 32 &&
        fragments.every(box => Array.isArray(box) && box.length === 4 && validWordBox(box)));
    }
  }
  return page;
}

const dict = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
function validRows(name, rows, pageCount) {
  assert(Array.isArray(rows) && rows.length <= 100000);
  return rows.map(row => {
    assert(row && typeof row === 'object');
    if (name === 'pages') {
      assert(Number.isInteger(row.id) && row.id >= 1 && row.id <= pageCount && (row.prepared || row.ocr));
      for (const item of [row.prepared, row.ocr]) {
        if (item) assert(checkPage(item, pageCount).page === row.id);
      }
    } else {
      assert(typeof row.id === 'string' && row.id.length <= 240);
      if (name === 'learning') {
        assert(Number.isInteger(row.page) && row.page >= 1 && row.page <= pageCount);
        for (const field of ['source', 'meaning', 'context', 'note', 'color']) {
          assert(row[field] === undefined || typeof row[field] === 'string');
        }
      }
      if (name === 'corrections') assert(typeof row.meaning === 'string' && typeof row.source === 'string');
      if (name === 'batches') assert(row.result && typeof row.result.paragraph === 'string' &&
        Array.isArray(row.result.words) && Array.isArray(row.result.sentences));
    }
    const {key, book, ...rest} = row;
    return rest;
  });
}

export function validateManifest(data) {
  assert(data?.format === 'smartbook' && data.version === 1);
  const {book: b, pdfBytes} = data;
  assert(b && typeof b.id === 'string' && /^[a-f0-9]{64}$/.test(b.id) &&
    typeof b.title === 'string' && b.title.length <= 240 && b.title.length > 0 &&
    Number.isInteger(b.pages) && b.pages > 0 && Number.isSafeInteger(pdfBytes) && pdfBytes >= 0);
  const book = {key: b.id, title: b.title, pages: b.pages, size: pdfBytes,
    ...(['epub','cbz'].includes(b.format) && {format:b.format}),
    ...(b.language !== undefined && {language: bookOcr(b.language)}),
    ...(b.comic && {comic:readingSettings(b.comic,b.pages)}),
    ...(Object.hasOwn(targetNames,b.translationTarget) && {translationTarget:b.translationTarget}),
    start: Number.isInteger(b.start) && b.start <= b.pages && b.start >= 1 ? b.start : undefined,
    toc: Array.isArray(b.toc) ? b.toc.filter(x => Array.isArray(x) && Number.isInteger(x[0]) &&
      x[0] >= 1 && x[0] <= b.pages && typeof x[1] === 'string').slice(0, 1000) : [],
    starter: dict(b.starter), cells: dict(b.cells), instructions: dict(b.instructions), references: dict(b.references)};
  const backup = {};
  for (const name of ['pages', 'learning', 'corrections', 'batches']) {
    backup[name] = validRows(name, data[name] || [], b.pages);
  }
  const progress = data.progress;
  if (progress && Number.isInteger(progress.page) && progress.page > 0 && progress.page <= b.pages) {
    backup.progress = {page: progress.page, ...(Number.isFinite(progress.offset)&&{offset:normalizedOffset(progress.offset)}), updated: Number(progress.updated) || 0,
      visited: Array.isArray(progress.visited) ? [...new Set(progress.visited.filter(n =>
        Number.isInteger(n) && n > 0 && n <= b.pages))] : []};
  }
  return {book, backup, pdfBytes};
}

export async function readPackage(file) {
  const header = await file.slice(0, 12).arrayBuffer();
  assert(header.byteLength === 12 && utf8.decode(header.slice(0, 8)) === magic);
  const length = new DataView(header).getUint32(8, true);
  assert(length > 0 && length <= MAX_JSON && file.size >= 12 + length);
  const manifest = validateManifest(JSON.parse(utf8.decode(await file.slice(12, 12 + length).arrayBuffer())));
  assert(file.size === 12 + length + manifest.pdfBytes);
  const pdf = manifest.pdfBytes ? file.slice(12 + length, file.size, 'application/pdf') : null;
  if (pdf) {
    if (!manifest.book.format) assert(utf8.decode(await pdf.slice(0, 5).arrayBuffer()) === '%PDF-');
    assert(await sha256(pdf) === manifest.book.key);
  }
  return {...manifest, pdf};
}

export async function importPackage(file, openPdf) {
  const {book, pdf, backup} = await readPackage(file);
  if (pdf && !(await get('files', book.key))) {
    const doc = book.format ? await openArchive(pdf,book.format,book.language) : await openPdf(pdf);
    try { assert(doc.numPages === book.pages); } finally { await doc.destroy(); }
  } else {
    const existing = await get('books', book.key);
    assert(existing?.pages === book.pages && await get('files', book.key));
    book.size = existing.size;
  }
  await mergeBook(book, pdf, backup);
  return book.key;
}

export async function importPdf(pdf, openPdf, language = 'de') {
  assert(pdf.size > 5 && utf8.decode(await pdf.slice(0, 5).arrayBuffer()) === '%PDF-');
  const key = await sha256(pdf);
  if (await get('files', key)) return key;
  const doc = await openPdf(pdf);
  try {
    const toc = [];
    async function readOutline(items, depth = 0) {
      if (!items || depth > 8) return;
      for (const item of items) {
        if (toc.length >= 1000) break;
        try {
          const dest = typeof item.dest === 'string' ? await doc.getDestination(item.dest) : item.dest;
          if (Array.isArray(dest)) {
            const n = Number.isInteger(dest[0]) ? dest[0] : await doc.getPageIndex(dest[0]);
            toc.push([n + 1, item.title]);
          }
        } catch { /* Some bookmarks refer to external files. */ }
        await readOutline(item.items, depth + 1);
      }
    }
    await readOutline(await doc.getOutline());
    await mergeBook({key, title: pdf.name.replace(/\.pdf$/i, '').slice(0, 240) || 'PDF', pages: doc.numPages,
      size: pdf.size, toc, language: key === textbookHash ? 'de' : bookOcr(language), start: key === textbookHash ? 8 : 1}, pdf, {});
  } finally { await doc.destroy(); }
  return key;
}

export async function importData(file, current, openPdf, language) {
  file = await unwrapBook(file);
  const lower = file.name.toLowerCase();
  if (/\.(cbz|epub)$/.test(lower)) {
    const format = lower.split('.').pop();
    const key = await sha256(file);
    if (await get('files',key)) return key;
    const doc = await openArchive(file,format,language);
    try {
      await doc.getPage(1);
      await mergeBook({key,format,title:file.name.replace(/\.[^.]+$/,'').slice(0,240) || 'Book',
        size:file.size,language:bookOcr(language),pages:doc.numPages,toc:doc.toc,start:1},file,{});
    } finally { await doc.destroy(); }
    return key;
  }
  if (lower.endsWith('.pdf')) return importPdf(file, openPdf, language);
  if (lower.endsWith('.smartbook')) return importPackage(file, openPdf);
  if (!lower.endsWith('.json') || file.size > MAX_JSON) throw new Error('Unsupported file');
  const data = JSON.parse(await file.text());
  if (data.format === 'smartbook') {
    const {book, backup, pdfBytes} = validateManifest(data);
    assert(pdfBytes === 0 && book.key === current?.key && book.pages === current?.pages);
    await mergeBook({...book, size: current.size}, null, backup);
    return current.key;
  }
  const match = data.document === current?.key || (data.document === 'uni-sicher-3' && current?.key === textbookHash);
  assert(current && match);
  const page = checkPage(data, current.pages);
  await mergeBook(current, null, {pages: [{id: page.page, prepared: page, active: 'prepared'}]});
  return current.key;
}

export async function exportBook(book, includePdf = true) {
  const names = ['pages', 'learning', 'corrections', 'batches'];
  const [stored, ...rows] = await Promise.all([storedPdf(book.key), ...names.map(name => all(name, book.key))]);
  if (!stored) throw new Error('Stored PDF missing');
  const pdf = includePdf && stored.toBlob ? await stored.toBlob() : stored;
  const {key, size, updated, progress, ...fields} = await get('books', book.key);
  const data = {format: 'smartbook', version: 1, pdfBytes: includePdf ? pdf.size : 0,
    book: {id: key, ...fields}, progress};
  names.forEach((name, i) => {
    data[name] = rows[i].map(({key, book, ...row}) => row);
  });
  const json = new TextEncoder().encode(JSON.stringify(data));
  assert(json.byteLength <= MAX_JSON);
  const header = new Uint8Array(12);
  header.set(new TextEncoder().encode(magic));
  new DataView(header.buffer).setUint32(8, json.byteLength, true);
  return new Blob(includePdf ? [header, json, pdf] : [header, json], {type: 'application/octet-stream'});
}
