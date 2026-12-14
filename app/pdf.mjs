import {bookLanguage, japaneseWords, languages} from './languages.mjs';
import {getDocument, GlobalWorkerOptions, PDFDataRangeTransport, Util} from './vendor/pdf.min.mjs';

const vendor = new URL('./vendor/', import.meta.url);
GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', vendor).href;
const chunk = 256 * 1024;

class LocalPdf extends PDFDataRangeTransport {
  constructor(blob, initial) {
    super(blob.size, initial, false, null);
    this.blob = blob;
  }
  requestDataRange(begin, end) {
    const blob = this.blob;
    if (!blob) return;
    blob.slice(begin, end).arrayBuffer().then(buffer => {
      if (this.blob) this.onDataRange(begin, new Uint8Array(buffer));
    }).catch(error => {
      if (this.blob) this.onError(error);
    });
  }
  abort() { this.blob = null; }
}

export async function openPdf(blob) {
  const initial = new Uint8Array(await blob.slice(0, Math.min(chunk,blob.size)).arrayBuffer());
  const options = {isEvalSupported: false, disableAutoFetch: true, disableStream: true, rangeChunkSize: chunk};
  if (blob.size > chunk) {
    const range = new LocalPdf(blob, initial);
    const task = getDocument({range, ...options});
    const promise = new Promise((resolve, reject) => {
      range.onError = reject;
      task.promise.then(resolve, reject);
    });
    try { return await promise; } catch (error) {
      await task.destroy();
      throw error;
    }
  }
  const task = getDocument({data: initial, ...options});
  try { return await task.promise; } catch (error) {
    await task.destroy();
    throw error;
  }
}

export async function nativeText(pg, language = 'de') {
  if (language === 'ja-vertical') return null;
  const vp = pg.getViewport({scale: 1});
  const content = await pg.getTextContent();
  const groups = [];
  let words = [];
  let currentY, previousHeight;
  const flush = () => {
    if (words.length) groups.push({kind: 'paragraph', words});
    words = [];
  };
  for (const item of content.items) {
    if (!item.str?.trim() || item.dir === 'ttb') continue;
    const transform = Util.transform(vp.transform, item.transform);
    const size = Math.hypot(transform[2], transform[3]);
    const width = Math.abs(item.width);
    if (!size || !width || Math.abs(transform[1]) > Math.abs(transform[0]) * .15) continue;
    const [, , , , left, baseline] = transform;
    const y = Math.max(0, (baseline - size * .85) / vp.height);
    if (currentY !== undefined && Math.abs(y - currentY) > size * .7 / vp.height) {
      if (language === 'de' || y < currentY || y - currentY > previousHeight * 1.8) flush();
    }
    currentY = y;
    previousHeight = size / vp.height;
    const tokens = [];
    for (const match of item.str.matchAll(/\S+/gu)) {
      const x = Math.max(0, (left + width * match.index / item.str.length) / vp.width);
      const w = Math.min(1 - x, width * match[0].length / item.str.length / vp.width);
      const h = Math.min(1 - y, size / vp.height);
      if (w > 0 && h > 0) tokens.push([match[0], x, y, w, h, 85]);
    }
    words.push(...(language === 'ja' ? japaneseWords(tokens) : tokens));
    if (language === 'de' && item.hasEOL) flush();
  }
  flush();
  return groups.length ? {page: pg.pageNumber, method: 'pdf-text', groups} : null;
}

let engineScript;
export function ocrJob(pg, onProgress, language = 'de') {
  let worker, render, rejectCancel, cancelled = false;
  const cancellation = new Promise((_, reject) => { rejectCancel = reject; });
  const canvas = document.createElement('canvas');
  const requireActive = () => {
    if (cancelled) throw new DOMException('OCR cancelled', 'AbortError');
  };
  const promise = (async () => {
    engineScript ||= new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL('tesseract.min.js', vendor).href;
      script.onload = resolve;
      script.onerror = () => {
        engineScript = undefined;
        script.remove();
        reject(new Error('OCR engine unavailable'));
      };
      document.head.append(script);
    });
    await engineScript;
    requireActive();
    const vp = pg.getViewport({scale: Math.min(2.5, 1950 / Math.max(pg.view[2] - pg.view[0], pg.view[3] - pg.view[1]))});
    canvas.width = Math.ceil(vp.width);
    canvas.height = Math.ceil(vp.height);
    render = pg.render({canvasContext: canvas.getContext('2d'), viewport: vp});
    await render.promise;
    requireActive();
    worker = await globalThis.Tesseract.createWorker(languages[language], 1, {
      workerPath: new URL('worker.min.js', vendor).href,
      corePath: new URL('tesseract-core-lstm.wasm.js', vendor).href,
      langPath: vendor.href.replace(/\/$/, ''),
      workerBlobURL: false, cacheMethod: 'none',
      logger: event => {
        if (!cancelled && event.status === 'recognizing text') onProgress(event.progress);
      }
    });
    requireActive();
    // Tesseract.js 5 returns the structured blocks by default.
    if (language === 'ja-vertical') await worker.setParameters({tessedit_pageseg_mode: '5'});
    requireActive();
    const {data} = await worker.recognize(canvas, {}, {blocks: true});
    requireActive();
    const paragraphs = data.paragraphs || data.blocks?.flatMap(block => block.paragraphs) || [];
    const groups = paragraphs.map(paragraph => ({
      kind: 'paragraph',
      words: paragraph.lines.flatMap(line => {
        const boxes = line.words.flatMap(word => {
          const {x0,y0,x1,y1} = word.bbox;
          const text = word.text.trim();
          return text && x1 > x0 && y1 > y0 ? [[text, x0 / canvas.width, y0 / canvas.height,
            (x1 - x0) / canvas.width, (y1 - y0) / canvas.height, Math.max(0, Math.round(word.confidence))]] : [];
        });
        return bookLanguage(language) === 'ja' ? japaneseWords(boxes, language === 'ja-vertical') : boxes;
      })
    })).filter(group => group.words.length);
    return {page: pg.pageNumber, method: languages[language] + '-ocr', groups};
  })().finally(() => {
    canvas.width = canvas.height = 0;
    if (worker) void worker.terminate();
  });
  return {promise: Promise.race([promise, cancellation]), cancel() {
    if (cancelled) return;
    cancelled = true;
    rejectCancel(new DOMException('OCR cancelled', 'AbortError'));
    render?.cancel();
    if (worker) {
      void worker.terminate();
      worker = undefined;
    }
    canvas.width = canvas.height = 0;
  }};
}
