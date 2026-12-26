const stores = ['books', 'files', 'pdfParts', 'pages', 'learning', 'corrections', 'batches', 'prefs'];
const partSize = 2 ** 21;
const indexed = new Set(['pages', 'learning', 'corrections', 'batches']);
let connection;

function openDatabase() {
  if (connection) return connection;
  const pending = new Promise((resolve, reject) => {
    const request = indexedDB.open('smartbook-reader', 2);
    request.onupgradeneeded = () => {
      for (const name of stores) {
        if (request.result.objectStoreNames.contains(name)) continue;
        const store = request.result.createObjectStore(name, {keyPath: 'key'});
        if (indexed.has(name) || name === 'pdfParts') store.createIndex('book', 'book');
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      const forget = () => { if(connection===pending)connection=undefined; };
      db.onversionchange = () => { db.close(); forget(); };
      db.addEventListener('close',forget);
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  });
  connection=pending;
  // Do not clear a newer connection if an earlier asynchronous open failed.
  void pending.catch(()=>{if(connection===pending)connection=undefined;});
  return pending;
}

function result(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function runTransaction(db,names, mode, action) {
  const tx = db.transaction(names, mode);
  const completed = new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error || new Error('Storage transaction aborted'));
  });
  // Request and transaction failures can be delivered in either order.
  // Attach a rejection handler immediately; the awaited transaction still
  // propagates its real error below.
  void completed.catch(()=>{});
  try {
    const value = await action(Object.fromEntries(names.map(name => [name, tx.objectStore(name)])));
    await completed;
    return value;
  } catch (error) {
    try { tx.abort(); } catch { /* The browser may already have aborted. */ }
    const failure = await completed.catch(reason => reason);
    throw (error?.name === 'AbortError' && failure) || error;
  }
}

const transientReadErrors=new Set(['UnknownError','InvalidStateError','AbortError']);
async function transaction(names, mode, action) {
  const delays=[40,120,300];
  for(let attempt=0;;attempt++){
    const pending=openDatabase();
    try{return await runTransaction(await pending,names,mode,action);}
    catch(error){
      // WebKit can transiently close/reject an IDB read following a reload.
      // Retry only readonly operations: replaying writes could overwrite a
      // newer value or repeat an operation with an uncertain commit outcome.
      if(mode!=='readonly'||!transientReadErrors.has(error?.name)||attempt>=delays.length)throw error;
      if(connection===pending){
        connection=undefined;
        void pending.then(db=>db.close(),()=>{});
      }
      await new Promise(resolve=>setTimeout(resolve,delays[attempt]));
    }
  }
}

export const get = (name, key) => transaction([name], 'readonly', t => result(t[name].get(key)));
export const all = (name, book) => transaction([name], 'readonly', t =>
  result(book === undefined ? t[name].getAll() : t[name].index('book').getAll(book)));
export const put = (name, row) => transaction([name], 'readwrite', t => result(t[name].put(row)));
export const remove = (name, key) => transaction([name], 'readwrite', t => result(t[name].delete(key)));

export function change(name, key, update) {
  return transaction([name], 'readwrite', async t => {
    const current = await result(t[name].get(key));
    const next = update(current);
    if (next == null) await result(t[name].delete(key));
    else await result(t[name].put(next));
    return next;
  });
}

function mergedProgress(previous, incoming, start) {
  if (!previous || !incoming) return previous || incoming;
  const previousAtStart = previous.page === start && previous.visited?.every(page => page === start);
  const recent = previousAtStart || incoming.updated > previous.updated ? incoming : previous;
  return {...recent, updated: Math.max(previous.updated,incoming.updated),
    visited: [...new Set([...(previous.visited || []), ...(incoming.visited || [])])]};
}

async function merge(book, pdf, backup, parts) {
  const id = book.key;
  await transaction(stores.filter(name => name !== 'prefs'), 'readwrite', async t => {
    const [existing, hasFile] = await Promise.all([result(t.books.get(id)), result(t.files.getKey(id))]);
    if (!hasFile && !pdf) throw new Error('PDF first');
    if (!hasFile && parts) {
      t.files.put({key: id, count: parts.length, size: pdf.size});
      parts.forEach((bytes, index) => t.pdfParts.put({key:[id,index], book:id, bytes}));
    } else if (!hasFile) await result(t.files.put({key:id,pdf}));
    const {starter = {}, cells = {}, instructions = {}, references = {}} = book;
    t.books.put({
      ...book, ...existing, title: book.title, pages: book.pages, size: existing?.size || book.size, key: id, updated: Date.now(),
      starter: {...existing?.starter, ...starter}, cells: {...existing?.cells, ...cells},
      instructions: {...existing?.instructions, ...instructions}, references: {...existing?.references, ...references},
      toc: book.toc?.length ? book.toc : (existing?.toc || []),
      start: book.start || existing?.start || 1,
      progress: mergedProgress(existing?.progress, backup.progress, book.start || existing?.start || 1)
    });
    for (const name of indexed) {
      for (const row of backup[name] || []) {
        const key = [id, row.id];
        const old = await result(t[name].get(key));
        const next = {...row, key, book: id};
        if (name === 'pages') {
          t.pages.put({...old, ...next, prepared: next.prepared || old?.prepared, ocr: old?.ocr || next.ocr,
            active: old?.active || next.active});
        } else if (!old || (row.updated || 0) > (old.updated || 0)) {
          t[name].put(next);
        }
      }
    }
  });
}

export async function mergeBook(book, pdf, backup) {
  try {
    await merge(book,pdf,backup);
  } catch (error) {
    // Some WebKit storage modes cannot persist file-backed Blob objects.
    if (!pdf || !['AbortError','UnknownError','DataCloneError'].includes(error?.name)) throw error;
    const parts = [];
    for (let offset=0; offset<pdf.size; offset+=partSize) {
      parts.push(await pdf.slice(offset,offset+partSize).arrayBuffer());
    }
    await merge(book,pdf,backup,parts);
  }
}

class StoredPdf {
  constructor(file) {
    this.file = file;
    this.size = file.size;
  }
  slice(begin, end) {
    return {arrayBuffer: async () => {
      const first = Math.floor(begin / partSize), after = Math.ceil(end / partSize);
      const parts = await transaction(['pdfParts'],'readonly', async t => {
        const keys = Array.from({length:after-first},(_,i) => [this.file.key, first+i]);
        return Promise.all(keys.map(key => result(t.pdfParts.get(key))));
      });
      const resultBytes = new Uint8Array(end-begin);
      let written = 0;
      for (const [i,part] of parts.entries()) {
        if (!part) throw new Error('Stored PDF chunk missing');
        const offset = (first+i)*partSize;
        const bytes = new Uint8Array(part.bytes,Math.max(0,begin-offset),
          Math.min(end,offset+part.bytes.byteLength)-Math.max(begin,offset));
        resultBytes.set(bytes,written);
        written += bytes.length;
      }
      return resultBytes.buffer;
    }};
  }
  async toBlob() {
    const parts = await all('pdfParts',this.file.key);
    if (parts.length !== this.file.count) throw new Error('Stored PDF chunk missing');
    return new Blob(parts.map(part => part.bytes),{type:'application/pdf'});
  }
}

export async function storedPdf(id) {
  const file = await get('files',id);
  if (!file) return null;
  return file.pdf || new StoredPdf(file);
}

export async function deleteBook(id) {
  const names = stores.filter(name => name !== 'prefs');
  await transaction(names, 'readwrite', async t => {
    t.books.delete(id);
    t.files.delete(id);
    for (const name of [...indexed,'pdfParts']) {
      const keys = await result(t[name].index('book').getAllKeys(id));
      for (const key of keys) t[name].delete(key);
    }
  });
}
