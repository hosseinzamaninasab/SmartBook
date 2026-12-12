import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {checkPage, readPackage, sha256, textbookHash} from '../app/packages.mjs';
import {lookup, referenceKey, selection, segments, unitFor} from '../app/translation.mjs';

const groups = [{kind:'paragraph', words:[
  ['Er',.1,.1,.03,.02,98],['lernt',.14,.1,.05,.02,99],['Deutsch.',.2,.1,.1,.02,99]
]}];
const empty = {key:'private', starter:{}, cells:{}, instructions:{}, references:{}};
const backup = {corrections:new Map(), batches:new Map()};

test('contextual identity separates word, sentence, page and reading unit', async () => {
  const word = await selection(groups, 8, 0, 1, 'word');
  const sentence = await selection(groups, 8, 0, 1, 'sentence');
  const another = await selection(groups, 9, 0, 1, 'word');
  assert.equal(word.original, 'lernt');
  assert.deepEqual(sentence.indices, [0,1,2]);
  assert.equal(word.batch, sentence.batch);
  assert.notEqual(word.id, sentence.id);
  assert.notEqual(word.batch, another.batch);
  assert.deepEqual(segments([['z.'],['B.'],['so.']]), [[0,1,2]]);
  assert.equal(unitFor(groups, 8, 0).unit.after, '');
});

test('translation priority and page-constrained references', async () => {
  const picked = await selection(groups, 8, 0, 1, 'paragraph');
  const reference = {verified:true, page:8, meaning:'مرجع'};
  const book = {...empty,references:{[referenceKey(picked.paragraph)]:reference}};
  assert.equal((await lookup(book,picked,backup)).meaning, 'مرجع');
  const moved = await selection(groups, 9, 0, 1, 'paragraph');
  assert.equal((await lookup(book,moved,backup)).missing,true);
  const stored = {corrections:new Map(),batches:new Map([[picked.batch,{result:{paragraph:'کش'}}]])};
  assert.equal((await lookup(book,picked,stored)).meaning, 'کش');
  book.cells[picked.paragraph] = {meaning:'آماده'};
  assert.equal((await lookup(book,picked,stored)).meaning, 'آماده');
  stored.corrections.set(picked.id,{meaning:'شخصی',source:'Er lernt Deutsch.'});
  assert.equal((await lookup(book,picked,stored)).meaning, 'شخصی');
});

test('prepared geometry rejects out-of-range positions and page IDs', () => {
  assert.doesNotThrow(() => checkPage({page:1,groups},1));
  assert.throws(() => checkPage({page:2,groups},1));
  assert.throws(() => checkPage({page:1,groups:[{kind:'cell',words:[['x',.9,.9,.2,.1,95]]}]},1));
});

test('portable package rejects a modified PDF',async () => {
  const pdf = new Blob(['%PDF-1.0\nmock']);
  const id = await sha256(pdf);
  const metadata = JSON.stringify({format:'smartbook',version:1,pdfBytes:pdf.size,
    book:{id,title:'Demo',pages:1},pages:[{id:1,prepared:{page:1,groups}}]});
  const header = Buffer.alloc(12);
  header.write('SBPKG001');
  header.writeUInt32LE(Buffer.byteLength(metadata),8);
  assert.equal((await readPackage(new Blob([header,metadata,pdf]))).book.key,id);
  await assert.rejects(() => readPackage(new Blob([header,metadata,'%PDF-1.0\nfake'])));
});

test('supplied PDF stays byte-for-byte identical', {skip: !process.env.SMARTBOOK_FIXTURE}, async () => {
  const blob = new Blob([await readFile(process.env.SMARTBOOK_FIXTURE)]);
  const {book,pdf,backup} = await readPackage(blob);
  assert.equal(book.key,textbookHash);
  assert.equal(book.pages,284);
  assert.equal(await sha256(pdf),textbookHash);
  assert.ok(backup.pages.length >= 13);
});
