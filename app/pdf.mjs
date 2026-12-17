import {boostComicContrast, comicTextScore, comicWords, joinComicParagraphs} from './comic-ocr.mjs';
import {japaneseWords, languages, verticalJapaneseGroups} from './languages.mjs';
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
  if (language === 'ja-vertical' || language === 'en-comic') return null;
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
export function ocrJob(pg, onProgress, language = 'de', region) {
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
    const {x, y, w, h} = region || {x: 0, y: 0, w: 1, h: 1};
    const base = pg.getViewport({scale: 1});
    const comic = language === 'en-comic' || Boolean(region && language === 'en');
    const maxPixels = comic ? (region ? 1450 : 2800) : 1950;
    const scale = Math.min(region ? 9 : comic ? 4 : 2.5,
      maxPixels / Math.max(base.width * w, base.height * h));
    const vp = pg.getViewport({scale});
    const pad = region ? 12 : 0;
    canvas.width = Math.ceil(vp.width * w) + 2 * pad;
    canvas.height = Math.ceil(vp.height * h) + 2 * pad;
    const context = canvas.getContext('2d', comic ? {willReadFrequently:true} : undefined);
    render = pg.render({canvasContext: context, viewport: vp,
      transform: [1, 0, 0, 1, pad - vp.width * x, pad - vp.height * y]});
    await render.promise;
    requireActive();
    if (pad) {
      // PDF.js can paint past the selection. Keep the OCR border clear.
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, pad);
      context.fillRect(0, canvas.height-pad, canvas.width, pad);
      context.fillRect(0, 0, pad, canvas.height);
      context.fillRect(canvas.width-pad, 0, pad, canvas.height);
    }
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
    const psm = language === 'ja-vertical' ? (region ? '5' : '3') : region ? '6' : comic ? '3' : null;
    if (psm) await worker.setParameters({tessedit_pageseg_mode: psm});
    requireActive();
    function boxFor(text, {x0,y0,x1,y1}, confidence) {
      const left = Math.max(x, x + (x0 - pad) / vp.width);
      const top = Math.max(y, y + (y0 - pad) / vp.height);
      const right = Math.min(x + w, x + (x1 - pad) / vp.width);
      const bottom = Math.min(y + h, y + (y1 - pad) / vp.height);
      return text && right > left && bottom > top ? [[text, left, top,
        right - left, bottom - top, Math.max(0, Math.round(confidence))]] : [];
    }
    const vertical = language === 'ja-vertical';
    const lineBoxes = line => {
      const words = comic ? comicWords(line.words, canvas.width, canvas.height, Boolean(region)) : line.words;
      return words.flatMap(word => {
        const text = word.text.trim();
        if (vertical && word.symbols?.length && word.symbols.map(symbol => symbol.text).join('') === text) {
          const symbols = word.symbols.flatMap(symbol => boxFor(symbol.text, symbol.bbox, word.confidence));
          if (symbols.length === word.symbols.length) return symbols;
        }
        return boxFor(text, word.bbox, word.confidence);
      });
    };
    async function readGroups() {
      const {data} = await worker.recognize(canvas, {}, {blocks: true});
      requireActive();
      const blocks = data.blocks || [{paragraphs: data.paragraphs || []}];
      return blocks.flatMap(block => vertical
        ? verticalJapaneseGroups(block.paragraphs.flatMap(paragraph => paragraph.lines.map(lineBoxes)))
        : block.paragraphs.map(paragraph => ({kind:'paragraph', words: paragraph.lines.flatMap(line => {
          const boxes = lineBoxes(line);
          return language === 'ja' ? japaneseWords(boxes) : boxes;
        })}))).filter(group => group.words.length);
    }
    let groups = await readGroups();
    if (comic && (region || !groups.length)) {
      boostComicContrast(context, canvas.width, canvas.height);
      const contrast = await readGroups();
      if (comicTextScore(contrast) > comicTextScore(groups)) groups = contrast;
    }
    const method = comic ? 'eng-comic-ocr-v2' : languages[language] + '-ocr';
    return {page: pg.pageNumber, method, groups: comic ? joinComicParagraphs(groups) : groups};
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
