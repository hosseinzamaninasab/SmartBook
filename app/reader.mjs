import {isTallPage,TiledPage} from './page-tiles.mjs';
import {rangeLabel,setInterface,settingsStatus,readingProgress,uiMessage} from "./interface.mjs";
import {appearanceSettings,applyAppearance} from "./appearance.mjs";
import {bilingualText, chapterRange, inspectRange, runRange} from './range.mjs';
import {openArchive, unwrapBook} from './archives.mjs';
import {ComicDeck} from './comic-deck.mjs';
import {comicPresets, readingSettings, normalizedOffset} from './comic-layout.mjs';
import {createSpeaker} from './speech.mjs';
import {isAndroidNative, androidPlugin, saveAndroidExport, createAndroidSpeaker} from './native-android.mjs';
import {addLine} from './comic-lines.mjs';
import {installThemedSelects} from './native-select.mjs';
import {joinComicParagraphs} from './comic-ocr.mjs';
import {adjacentWord, nearestWord, scanAround, selectableWord} from './hit-test.mjs';
import {mergeRegion} from './ocr-region.mjs';
import {bookLanguage, bookOcr, targetLanguage, targetNames, translationId, translationSource} from './languages.mjs';
import {numbersDiffer,scanSummary} from './translation-quality.mjs';
import {requestParts, translateOnline,createSessionTranslationCache,createTranslationConnection} from './online.mjs';
import {all, change, deleteBook, get, put, storedPdf} from './storage.mjs';
import {checkPage, exportBook, importData} from './packages.mjs';
import {nativeText, ocrJob, openPdf} from './pdf.mjs';
import {lookup, pageTranslations, selection, termId} from './translation.mjs';

const nativeAndroid=isAndroidNative();
const nativeDevice=androidPlugin();
const translationSession=nativeAndroid?createSessionTranslationCache():undefined;
const translationConnection=nativeAndroid?createTranslationConnection():undefined;
const $ = query => document.querySelector(query);
const $$ = query => [...document.querySelectorAll(query)];
const set = (query, value) => { $(query).textContent = value; };
const show = (query, value = true) => { $(query).hidden = !value; };
const on = (query, event, handler) => $(query).addEventListener(event, handler);
const number = new Intl.NumberFormat('en-US');
const scroll = $('#scroll'), sheet = $('#sheet'), layer = $('#layer'), layout = $('#layout');
const compact = matchMedia('(max-width:920px)');
const systemColor=matchMedia('(prefers-color-scheme:dark)');
let appearance=appearanceSettings(), installStatusKey='';
function setInstallStatus(key){installStatusKey=key;set('#install-state',settingsStatus(key));}
const viewport = window.visualViewport;
const panel = $('#panel');
let job, minimized=false, comicSaveTimer, comicPending;
const state = {
  book: null, pdf: null, page: 1, data: null, row: null, annotations: [], selected: null,
  answer: null, target: 'en', mode: 'word', view: 'pdf', zoom: 1, fitPage: false, pageTicket: 0, paintTicket: 0, pickTicket: 0,
  openTicket: 0, flash: false, pending: null, drawing: null, installPrompt: null,
  allowOnline: true, saveOffline: false, translationRequest: null, rtlPages: false, defaultRtl: false, comic: readingSettings(), comicOffset:0, ocr: null, prefetch: null, editing: null, toast: null, autoOcr: true, navigation: Promise.resolve()
};
const deck = new ComicDeck(scroll, $('#comic-deck'), comicMoved);
function warmOnlineTranslation(){
  if(nativeAndroid&&state.book&&state.allowOnline&&navigator.onLine&&document.visibilityState==='visible'&&
      state.target!==translationSource(state.book.language)&&!state.translationRequest)
    void translationConnection.warm();
}

const comicActive = () => state.comic.mode !== 'study' && Boolean(state.book);
const comicModeNames = {paged:'Single page', spread:'Double page', strip:'Webtoon'};
function comicMoved(n, offset, last) {
  if (!comicActive()) return;
  state.page=n;state.comicOffset=normalizedOffset(offset);
  if(document.activeElement!==$('#page'))$('#page').value=n;
  $('#prev').disabled=n<=1;$('#next').disabled=last>=state.book.pages;
  if(document.activeElement!==$('#comic-progress'))$('#comic-progress').value=n;
  set('#comic-position',(last>n?n+'–'+last:n)+' / '+state.book.pages);
  $('#comic-bookmark').setAttribute('aria-pressed',String(state.comic.bookmarks.includes(n)));
  set('#comic-bookmark',state.comic.bookmarks.includes(n)?'★':'☆');
  // Persist the most recent logical page and offset; throttle scrolling writes.
  const key=state.book.key;
  const visited=comicPending?.key===key?comicPending.visited:new Set();
  for(let i=n;i<=last;i++)visited.add(i);
  comicPending={key,page:n,offset:state.comicOffset,visited};
  clearTimeout(comicSaveTimer);
  comicSaveTimer=setTimeout(()=>void flushComicProgress(),220);
}
function flushComicProgress() {
  clearTimeout(comicSaveTimer);
  const pending=comicPending;comicPending=null;
  if(!pending)return state.navigation;
  const {key,page,offset,visited}=pending;
  state.navigation=state.navigation.catch(()=>{}).then(async()=>{
    const updated=await change('books',key,current=>{
      if(!current)return null;
      const seen=new Set([...(current.progress?.visited||[]),...visited]);
      return {...current,updated:Date.now(),progress:{page,offset,visited:[...seen],updated:Date.now()}};
    });
    if(updated&&state.book?.key===key){state.book=updated;progress(updated);}
  });
  return state.navigation;
}
function syncComicUi() {
  const active=comicActive();
  layout.classList.toggle('comic-active',active);
  show('#comic-tools',active);show('#comic-deck',active);show('#comic-return',!active&&Boolean(state.returnComic));
  show('#comic-launch',!active&&Boolean(state.book)&&(state.book.format==='cbz'||state.book.language==='en-comic'||state.book.language==='ja-vertical'));
  sheet.hidden=active;
  if(active){
    state.view='pdf';layout.dataset.view='pdf';$('#pages').dataset.mobileFa='false';
    show('#page-fa',false);show('#mobile-switch',false);closePanel();
    press('[data-view]','view','pdf');
    readingDirection(state.comic.direction==='rtl');
    $('#comic-progress').max=state.book.pages;$('#comic-progress').value=state.page;
    set('#comic-mode-label',comicModeNames[state.comic.mode]);
    $('#open-panel').title='Study this page';
  } else {
    comicFocus(false);
    readingDirection(state.defaultRtl);
    $('#open-panel').title='Study panel';
    deck.close();
  }
}
async function setComic(settings, bookmarkOnly=false, target) {
  if(!state.book)return;
  const key=state.book.key, page=target?.n??state.page, offset=state.comicOffset;
  const previous=state.comic.mode;
  await flushComicProgress();
  if(state.book?.key!==key)return;
  state.comic=readingSettings({...state.comic,...settings},state.book.pages);
  const snapshot=structuredClone(state.comic);
  state.navigation=state.navigation.catch(()=>{}).then(async()=>{
    const updated=await change('books',key,current=>current?{...current,comic:snapshot}:null);
    if(updated&&state.book?.key===key)state.book=updated;
  });
  await state.navigation;
  if(state.book?.key!==key)return;
  if(bookmarkOnly){comicMoved(page,offset,deck.last||page);return;}
  if(previous!=='study'&&state.comic.mode==='study'){state.view='pdf';state.fitPage=false;}
  if(state.comic.mode!=='study')state.returnComic=null;
  syncComicUi();syncZoom();
  await go(page,target?.offset??(previous==='strip'?offset:0),target?.point);
}
function comicDialog() {
  if(!state.book)return;
  for(const name of ['mode','direction','fit','tone'])$('#comic-'+name).value=state.comic[name];
  $('#comic-cover').checked=state.comic.cover;$('#comic-tap').checked=state.comic.tap;
  const list=$('#comic-bookmarks');list.replaceChildren();
  for(const n of state.comic.bookmarks){
    list.append(button('Page '+n,()=>handle(async()=>{closeDialog($('#comic-preferences'));await go(n); })));
  }
  if(!list.children.length)list.textContent='No bookmarked pages yet.';
  dialog('#comic-preferences');
}
async function stepPage(step) {
  if(!comicActive())return go(state.page+step);
  if(step>0)return go(deck.last+1);
  return go(await deck.previous());
}
function toggleComicBookmark() {
  if(!comicActive())return;
  const bookmarks=new Set(state.comic.bookmarks);
  if(bookmarks.has(state.page))bookmarks.delete(state.page);else bookmarks.add(state.page);
  return setComic({bookmarks:[...bookmarks]},true);
}
const readNames = {
  lemma: 'Base form', article: 'Article', plural: 'Plural', infinitive: 'Infinitive',
  principalForms: 'Verb forms', grammar: 'Grammar', prepositions: 'Preposition',
  cases: 'Case', synonyms: 'Synonyms', antonyms: 'Antonyms', collocations: 'Collocations',
  idioms: 'Idiom', usage: 'Usage', example: 'Example', exampleFa: 'Example translation', uncertain: 'Needs review'
};

function errorText(error) {
  if (error?.name === 'QuotaExceededError') return 'Storage is full. Back up your books and free some space.';
  if (error?.name === 'PasswordException') return 'This PDF is locked. Choose an unlocked copy.';
  if (error?.name === 'InvalidPDFException') return 'Could not open this PDF. Check the file and try again.';
  if (error?.message === 'Secure context required') return 'Open the app over HTTPS or localhost.';
  if (error?.message === 'Multiple books') return 'This ZIP contains several books. Extract it and choose one book at a time.';
  if (error?.message === 'Invalid EPUB') return 'Cannot read this EPUB. Choose a DRM-free EPUB with standard XHTML chapters.';
  if (error?.message === 'No pages') return 'No readable pages found. Choose an image archive, an EPUB or a ZIP with one supported book.';
  if (error?.message === 'Invalid image') return 'This image is damaged, too large or unsupported on this device.';
  if (error?.message === 'Unsupported file') return 'Choose a PDF, CBZ, EPUB, ZIP or Book Worm backup.';
  if (error?.message === 'Invalid ZIP' || error?.message === 'ZIP decompression unavailable') {
    return 'Cannot open this archive. Check the file or extract an unencrypted copy.';
  }
  return 'Check the file and try again.';
}

function toast(message, timeout = 6500) {
  clearTimeout(state.toast);
  show('#notice', Boolean(message));
  set('#notice', message);
  if (message && timeout) state.toast = setTimeout(() => show('#notice', false), timeout);
}

function press(selector, attribute, value) {
  for (const button of $$(selector)) button.setAttribute('aria-pressed', String(button.dataset[attribute] === value));
}

function resetSelection() {
  speaker.stop();
  state.translationRequest?.abort();
  state.pickTicket++;
  state.selected = state.answer = null;
  set('#term', '');
  set('#origin', '');
  set('#meaning', 'Tap a word on the page to see its meaning here.');
  $('#meaning').lang = 'en';
  $('#details').replaceChildren();
  show('#word-actions', false);
  show('#adjust-word',false);
  show('#translate-online', false);
}

function syncTranslationViewport() {
  const scaled = compact.matches && layout.classList.contains('sheet-open') && viewport?.scale > 1.03;
  layout.classList.toggle('pinch-panel', Boolean(scaled));
  if (!scaled) return;
  const {offsetLeft, offsetTop, width, height, scale} = viewport;
  panel.style.setProperty('--viewport-left', offsetLeft + 'px');
  panel.style.setProperty('--viewport-bottom', offsetTop + height + 'px');
  panel.style.setProperty('--viewport-width', width * scale + 'px');
  panel.style.setProperty('--viewport-height', height * scale + 'px');
  panel.style.setProperty('--inverse-zoom', 1 / scale);
}

function keepWordVisible(g, w) {
  if (!compact.matches || !layout.classList.contains('sheet-open')) return;
  const buttons = [...layer.querySelectorAll('[data-g="' + g + '"][data-i="' + w + '"]')];
  if (!buttons.length) return;
  const button = buttons.find(item => item === document.activeElement) || buttons[0];
  const word = button.getBoundingClientRect();
  const reading = scroll.getBoundingClientRect();
  const top = Math.max(reading.top, viewport?.offsetTop ?? 0);
  const viewportBottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
  const bottom = Math.min(reading.bottom, panel.getBoundingClientRect().top, viewportBottom);
  if (bottom <= top) return;
  const gap = 8 / (viewport?.scale || 1);
  if (word.bottom > bottom - gap) scroll.scrollBy(0, word.bottom - bottom + gap);
  else if (word.top < top + gap) scroll.scrollBy(0, word.top - top - gap);
}

function openPanel(focus = false) {
  layout.classList.remove('panel-closed');
  if (compact.matches) layout.classList.add('sheet-open');
  syncTranslationViewport();
  if (focus) panel.focus({preventScroll:true});
}

function closePanel() {
  if (compact.matches) layout.classList.remove('sheet-open');
  else layout.classList.add('panel-closed');
  syncTranslationViewport();
}

function clearDrawing() {
  state.nativePaintKey=null;
  state.paintTicket++;
  state.drawing?.cancel();
  state.drawing = null;
  state.studyTiles?.destroy();state.studyTiles=null;
}

async function paint() {
  if (!state.pdf || scroll.clientWidth < 1) return;
  if(comicActive()){deck.setDocument(state.pdf,state.book.pages);await deck.reflow();return;}
  const paintKey=nativeAndroid?[state.book?.key,state.page,state.zoom,state.fitPage,scroll.clientWidth,scroll.clientHeight].join(':'):null;
  if(paintKey && state.nativePaintKey===paintKey)return;
  clearDrawing();
  const ticket = state.paintTicket;
  const pg = await state.pdf.getPage(state.page);
  if (ticket !== state.paintTicket) return;
  const base = pg.getViewport({scale: 1});
  const styles = getComputedStyle(scroll);
  const available = scroll.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight);
  const availableHeight = scroll.clientHeight - parseFloat(styles.paddingTop) - parseFloat(styles.paddingBottom);
  const maxWidth = state.fitPage && !compact.matches ? availableHeight * base.width / base.height : 920;
  const width = Math.max(100, Math.min(available, maxWidth) * state.zoom);
  const density = Math.min(devicePixelRatio || 1, 2.5, Math.sqrt(7_500_000 / (width * width * base.height / base.width)));
  const height=width*base.height/base.width;
  if(isTallPage(base)&&height>2000){
    sheet.style.width=width+'px';sheet.style.height=height+'px';
    const old=sheet.querySelector(':scope > canvas');old.hidden=true;old.width=old.height=0;
    sheet.dataset.page=String(pg.pageNumber);sheet.style.visibility='visible';
    state.studyTiles=new TiledPage(pg,base,sheet,scroll,width,height);
    state.nativePaintKey=paintKey;
    return;
  }
  const vp = pg.getViewport({scale: width / base.width * density});
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-label', 'Original page');
  canvas.width = Math.ceil(vp.width);
  canvas.height = Math.ceil(vp.height);
  const drawing = state.drawing = pg.render({canvasContext: canvas.getContext('2d', {alpha: false}), viewport: vp});
  try {
    await drawing.promise;
    if (ticket !== state.paintTicket) return;
    sheet.style.width = width + 'px';
    sheet.style.height = (width * base.height / base.width) + 'px';
    const old = sheet.querySelector(':scope > canvas');
    old.replaceWith(canvas);
    sheet.dataset.page = String(pg.pageNumber);
    old.width = old.height = 0;
    sheet.style.visibility = 'visible';
    state.nativePaintKey=paintKey;
  } catch (error) {
    if (error?.name !== 'RenderingCancelledException' && ticket === state.paintTicket) throw error;
  } finally {
    if (state.drawing === drawing) state.drawing = null;
    if (!canvas.isConnected) canvas.width = canvas.height = 0;
  }
}

function decorateBoxes() {
  const highlights = new Map();
  for (const item of state.annotations) {
    if (item.deleted || !item.color || item.page !== state.page || !Array.isArray(item.indices)) continue;
    const group = state.data?.groups?.[item.group];
    if (!group || group.words.map(word => word[0]).join(' ') !== item.groupText) continue;
    for (const i of item.indices) highlights.set(item.group + ':' + i, item.color);
  }
  for (const button of layer.children) {
    const g = Number(button.dataset.g), i = Number(button.dataset.i);
    button.classList.toggle('active', state.selected?.g === g && state.selected.indices.includes(i));
    button.dataset.highlight = highlights.get(g + ':' + i) || '';
  }
}

function legacyComicOcr(book, data) {
  return book.language === 'en-comic' && data?.method === 'eng-ocr';
}

// Previous comic OCR versions could miss a small line at the edge of a
// speech balloon. Give an existing tap one bounded rescan after upgrading.
function needsComicRefresh(data) { return (nativeAndroid?/^eng-comic-ocr-v[1-6]$/:/^eng-comic-ocr-v[1-5]$/).test(data?.method||''); }

function boxes() {
  const fragment = document.createDocumentFragment();
  state.data?.groups.forEach((group, g) => group.words.forEach((word, i) => {
    if (!selectableWord(word, state.book.language, state.data.method)) return;
    const [text,x,y,w,h,confidence,parts = []] = word;
    [[x,y,w,h], ...parts].forEach(([left,top,width,height], part) => {
      const button = document.createElement('button');
      button.className = 'hit';
      button.setAttribute('aria-label', text);
      if (part > 0) button.tabIndex = -1;
      button.lang = bookLanguage(state.book.language);
      button.title = text + (confidence < 75 ? ' · OCR' : '');
      Object.assign(button.style, {left: left*100+'%', top: top*100+'%', width: width*100+'%', height: height*100+'%'});
      Object.assign(button.dataset, {g, i});
      fragment.append(button);
    });
  }));
  layer.replaceChildren(fragment);
  layer.dataset.page = String(state.data?.page || '');
  decorateBoxes();
}

function setData(row) {
  state.row = row;
  const data = row?.active === 'ocr' ? row.ocr || row.prepared : row?.prepared || row?.ocr;
  const stale = state.book && legacyComicOcr(state.book, data);
  state.data = stale ? null : data;
  const words = state.data?.groups.reduce((sum, group) => sum + group.words.length, 0) || 0;
  const quality=scanSummary(state.data);
  const review=quality.review ? ' · '+quality.uncertain+' uncertain. Scan a smaller region.' : '';
  set('#ocr-status', stale ? 'Scan this page again to update comic recognition.'
    : words ? number.format(words) + ' selectable words' + review : 'Text is not ready yet.');
  set('#process', words ? 'Rescan page' : 'Scan page');
  show('#comic-ocr', state.book?.language === 'en');
  show('#restore', row?.active === 'ocr' && Boolean(row?.prepared));
  boxes();
  void renderPageTranslation().catch(error => toast(errorText(error)));
}

function stopOcr() {
  clearTimeout(state.prefetch);
  if (!state.ocr) return;
  const old = state.ocr;
  state.ocr = null;
  old.job?.cancel();
}

function progress(book) {
  set('#book-progress', readingProgress(book.progress?.visited?.length || 0,book.pages));
}

async function go(n,offset=0,tapPoint) {
  clearTimeout(pendingScan);
  endRegionSelection();
  const {book, pdf} = state;
  if (!book || !pdf || !Number.isInteger(n) || n < 1 || n > book.pages) {
    $('#page').value = state.page;
    return;
  }
  if(comicActive()){
    ++state.pageTicket;stopOcr();clearDrawing();resetSelection();
    state.page=n;state.comicOffset=normalizedOffset(offset);$('#page').value=n;$('#comic-progress').value=n;
    deck.setDocument(pdf,book.pages);await deck.open(n,state.comic,state.comicOffset);
    await flushComicProgress();
    return;
  }
  const ticket = ++state.pageTicket;
  stopOcr();
  lastTap = null;
  clearDrawing();
  state.page = n;
  state.data = state.row = null;
  resetSelection();
  if (compact.matches) closePanel();
  sheet.style.visibility = 'hidden';
  set('#ocr-status', 'Opening page…');
  set('#process', 'Scan page');
  show('#restore', false);
  layer.replaceChildren();
  layer.dataset.page = '';
  $('#page').value = n;
  $('#prev').disabled = n <= 1;
  $('#next').disabled = n >= book.pages;
  scroll.scrollTo(0, 0);
  $('#page-fa').scrollTop = 0;
  await Promise.all([
    paint(),
    get('pages', [book.key, n]).then(async row => {
      if (ticket !== state.pageTicket) return;
      if (!row || (row.active === 'ocr' && ['pdf-text','epub-text'].includes(row.ocr?.method))) {
        const pg = await pdf.getPage(n);
        const data = await nativeText(pg, bookOcr(book.language)).catch(() => null);
        if (ticket !== state.pageTicket) return;
        if (data) row = await change('pages', [book.key, n], current =>
          current && (current.active !== 'ocr' || !['pdf-text','epub-text'].includes(current.ocr?.method)) ? current :
          {...current, key: [book.key, n], id: n, book: book.key, active: 'ocr', ocr: data});
      }
      if (ticket !== state.pageTicket) return;
      setData(row);
      const pg=await pdf.getPage(n);if(ticket!==state.pageTicket)return;
      const tall=isTallPage(pg.getViewport({scale:1}));state.tallCurrent=tall;
      if(tall&&!state.data)set('#ocr-status','Tap text or scan a speech bubble. Full scans may take longer.');
      const needsUpdate = row?.active === 'ocr' && (legacyComicOcr(book, row.ocr) ||
        needsComicRefresh(row.ocr));
      if (!tall && !tapPoint && (!row || needsUpdate) && state.autoOcr) void recognize(n, false, needsUpdate);
      else if(!tall&&!tapPoint)scheduleNext();
    }),
    (state.navigation = state.navigation.catch(() => {}).then(async () => {
      const updated = await change('books', book.key, current => {
        if (!current) return null;
        const visited = new Set(current.progress?.visited || []);
        visited.add(n);
        return {...current, updated: Date.now(), progress: {page: n, visited: [...visited], updated: Date.now()}};
      });
      if (ticket === state.pageTicket && updated) {
        state.book = updated;
        progress(updated);
      }
    }))
  ]);
  if(ticket!==state.pageTicket)return;
  if(offset||tapPoint){
    const rect=sheet.getBoundingClientRect(),root=scroll.getBoundingClientRect();
    scroll.scrollTop+=rect.top-root.top+rect.height*normalizedOffset(offset);
    state.studyTiles?.refresh();
  }
  if(tapPoint){
    const rect=sheet.getBoundingClientRect();
    const point={...tapPoint,width:rect.width,height:rect.height,scale:viewport?.scale||1};
    const near=nearestWord(state.data,point,book.language,9);
    if(near&&!needsComicRefresh(state.data))await pick(near.g,near.w);
    else {toast('Reading text near your tap…');await recognize(n,false,true,scanAround(point,book.language==='ja-vertical',state.tallCurrent||book.language==='en-comic'||['ko','zh'].includes(bookLanguage(book.language))),undefined,point);}
  }
}

function scheduleNext() {
  clearTimeout(state.prefetch);
  const n = state.page + 1, book = state.book;
  if (comicActive() || state.tallCurrent || !state.autoOcr || !book || n > book.pages) return;
  state.prefetch = setTimeout(async () => {
    try {
      if (state.book?.key !== book.key || state.page !== n - 1 || state.ocr || await get('pages', [book.key, n])) return;
      if(isTallPage((await state.pdf.getPage(n)).getViewport({scale:1})))return;
      if (state.book?.key === book.key && state.page === n - 1 && !state.ocr) void recognize(n, true, false);
    } catch { /* The book stays open if prefetch fails. */ }
  }, 3000);
}

async function recognize(n, background = false, force = false, region, ocrOverride, tapPoint) {
  if (!state.book || !state.pdf || state.ocr?.n === n && !force) return;
  // Repeated taps on a slow phone should not restart the same running scan.
  const priorTap=state.ocr?.tapPoint;
  if(nativeAndroid && state.ocr?.n===n && tapPoint && priorTap &&
      Math.hypot((tapPoint.x-priorTap.x)*tapPoint.width,(tapPoint.y-priorTap.y)*tapPoint.height)*(tapPoint.scale||1)<=20)return;
  stopOcr();
  const {book, pdf, data: previous} = state;
  if(tapPoint)warmOnlineTranslation(); // overlap connection setup with local OCR
  const job = state.ocr = {n, tapPoint};
  const active = () => state.ocr === job && state.book?.key === book.key;
  if (!background) {
    set('#ocr-status', 'Scanning page…');
    set('#process', 'Cancel scan');
  }
  try {
    const pg = await pdf.getPage(n);
    if (!active()) return;
    const text = force ? null : await nativeText(pg, bookOcr(book.language)).catch(() => null);
    if (!active()) return;
    let data = text;
    if (!data) {
      job.job = ocrJob(pg, value => {
        if (active() && !background) set('#ocr-status', 'Scanning · ' + number.format(Math.round(value * 100)) + '%');
      }, ocrOverride || bookOcr(book.language), region, tapPoint);
      data = await job.job.promise;
    }
    if (!active()) return;
    if (!data.groups.length) {
      if (!background) set('#ocr-status', 'No reliable text found. Draw a box around the text.');
      if (region) toast('No text found here. Try scanning a smaller region.');
      return;
    }
    if (tapPoint && !nearestWord(data, tapPoint, book.language, 14)) {
      const oldHit=nearestWord(previous,tapPoint,book.language,14);
      setData(state.row);
      if(oldHit){job.tapPoint=null;await pick(oldHit.g,oldHit.w);}
      else toast('Tap closer to the text or draw a box around it.');
      return;
    }
    const detectedGroups = data.groups.length;
    if (tapPoint && previous && bookLanguage(book.language) === 'en' && !(nativeAndroid && needsComicRefresh(previous))) {
      // A partial tap scan must not delete words previously read in this area.
      const groups = previous.groups.map(group => ({...group, words:[...group.words]}));
      for (const group of data.groups) addLine(groups,group);
      const base=pg.getViewport({scale:1});
      data = {...data, groups: /^eng-comic-ocr-v/.test(data.method) ?
        joinComicParagraphs(groups,base.height/base.width) : groups};
    } else if (region) data = mergeRegion(previous, data, region);
    const hit = tapPoint && nearestWord(data, tapPoint, book.language, 14);
    checkPage(data, book.pages);
    const row = await change('pages', [book.key, n], current => {
      if (!active()) return current;
      if (current && !force) return current;
      return {...current, key: [book.key, n], id: n, book: book.key, ocr: data, active: 'ocr'};
    });
    if (active() && n === state.page && row) {
      resetSelection();
      setData(row);
      if (tapPoint && !hit) toast('Tap closer to the text or draw a box around it.');
      else if (region) {
        job.tapPoint = null;
        toast('');
        await pick(hit?.g ?? (data.groups.length - detectedGroups), hit?.w ?? 0);
      }
      scheduleNext();
    }
  } catch (error) {
    if (active() && !background && error?.name !== 'AbortError') {
      set('#ocr-status', 'Scan failed. Try again or import prepared OCR.');
      if (region) toast('Could not scan this area. Try again.');
    }
  } finally {
    if (active()) {
      state.ocr = null;
      if (!background) set('#process', state.data ? 'Rescan page' : 'Scan page');
    }
  }
}

async function openBook(id) {
  if(state.book?.key!==id)translationSession?.clear();
  await flushComicProgress();
  stopRange();
  const ticket = ++state.openTicket;
  const [book, file, notes] = await Promise.all([get('books', id), storedPdf(id), all('learning', id)]);
  if (!book || !file) return;
  const next = book.format ? await openArchive(file,book.format,book.language) : await openPdf(file);
  if (ticket !== state.openTicket) {
    await next.destroy();
    return;
  }
  stopOcr();
  clearDrawing();
  const previous = state.pdf;
  deck.close();
  Object.assign(state, {book, pdf: next, annotations: notes, comic:readingSettings(book.comic,book.pages),comicOffset:0,returnComic:null,target:targetLanguage(book.translationTarget ?? state.defaultTarget)});
  if (previous) void previous.destroy().catch(() => {});
  set('#book-title', book.title);
  set('#total', '/ '+book.pages);
  $('#page').max = book.pages;
  syncZoom();
  show('#welcome', false);
  show('#reader');
  show('#review');
  syncComicUi();syncZoom();
  await put('prefs', {key: 'active', value: id});
  if (ticket === state.openTicket) {warmOnlineTranslation();await go(book.progress?.page || book.start || 1,book.progress?.offset);}
}

function syncZoom() {
  const zoom=comicActive()?state.comic.zoom:state.zoom;
  set('#fit', Math.round(zoom * 100) + '%');
  scroll.classList.toggle('can-pan', zoom > 1);
  $('#fit-page').setAttribute('aria-pressed', String(comicActive()?state.comic.fit==='page':state.fitPage));
}

function fit(value, point) {
  if(comicActive()){void handle(()=>setComic({zoom:value})).then(syncZoom);return;}
  const width = sheet.offsetWidth;
  const relative = point && width ? {x: (point.x - sheet.getBoundingClientRect().left) / width,
    y: (point.y - sheet.getBoundingClientRect().top) / sheet.offsetHeight} : null;
  state.zoom = Math.max(.65, Math.min(3, value));
  syncZoom();
  void paint().then(() => {
    if (!relative) return;
    const rect = sheet.getBoundingClientRect();
    scroll.scrollBy(rect.left + rect.width * relative.x - point.x, rect.top + rect.height * relative.y - point.y);
  }).catch(error => toast(errorText(error)));
}

function supportsOnline(mode) {
  return mode === 'word' || mode === 'sentence' || mode === 'paragraph';
}

function verticalOcrIssue(selected, book) {
  if (book.language !== 'ja-vertical') return '';
  const group = state.data?.groups[selected.g];
  if (!group?.verticalJoined) return 'Rescan the page or bubble to join text across columns.';
  if (selected.mode === 'word' && group.words[selected.w][5] < 55) {
    return 'Uncertain word. Try selecting the sentence or scanning the whole bubble.';
  }
  return '';
}

function renderAnswer(result) {
  set('#term', result.source || result.original);
  $('#term').lang = bookLanguage(state.book.language);
  set('#origin', result.label + (numbersDiffer(result.original, result.meaning) ? ' · Check numbers against original' : '') + (state.data.groups[state.selected.g].words[state.selected.w][5] < 75 ? ' · Check OCR' : ''));
  const issue = verticalOcrIssue(state.selected, state.book);
  set('#meaning', result.meaning || issue || result.message);
  $('#meaning').lang = result.meaning ? state.target : 'en';
  show('#translate-online', false);
  const details = $('#details');
  details.replaceChildren();
  for (const [field, label] of Object.entries(readNames)) {
    const value = Array.isArray(result[field]) ? result[field].join(', ') : result[field];
    if (!value || typeof value !== 'string') continue;
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = label;
    dd.textContent = value;
    dd.dir = 'auto';
    details.append(dt, dd);
  }
  if (result.context) {
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = result.context.label;
    dd.textContent = result.context.meaning;
    dd.dir = 'auto';
    details.append(dt,dd);
  }
}

async function pick(g, w, reveal = true, autoTranslate = reveal) {
  if (!state.data?.groups[g]?.words[w]) return;
  // A second tap of the very same word or paragraph must not abort and
  // restart an already running network request on a slow connection.
  if(nativeAndroid && state.translationRequest && !state.translationRequest.signal.aborted &&
      state.selected?.g===g && state.selected.requestedMode===state.mode && state.selected.indices.includes(w)){
    if(reveal)openPanel();return;
  }
  clearTimeout(pendingScan);
  if (state.ocr?.tapPoint) {
    stopOcr();
    set('#process', 'Rescan page');
    toast('');
  }
  state.translationRequest?.abort();
  speaker.stop();
  const ticket = ++state.pickTicket, {book, data, page, mode, target} = state;
  state.answer = null;
  state.selected = null;
  show('#word-actions', false);
  show('#adjust-word',false);
  if (reveal) openPanel();
  show('#translate-online', false);
  const selected = await selection(data.groups, page, g, w, mode, bookLanguage(book.language));
  if (ticket !== state.pickTicket) return;
  state.selected = selected;
  decorateBoxes();
  const answer = await lookup(book, selected, undefined, target);
  if (ticket !== state.pickTicket) return;
  state.answer = answer;
  renderAnswer(answer);
  const previous = adjacentWord(data,selected,book.language,-1);
  const next = adjacentWord(data,selected,book.language,1);
  $('#word-back').disabled = !previous;
  $('#word-forward').disabled = !next;
  show('#adjust-word',Boolean(previous || next));
  show('#word-actions');
  show('#speak');
  personalButtons();
  if (reveal && compact.matches) {
    panel.scrollTop = 0;
    keepWordVisible(g, w);
  }
  if (autoTranslate) void translateSelection();
}

function personalButtons() {
  const item = state.annotations.find(x => x.id === state.selected?.id && !x.deleted);
  set('#save-word', item?.saved ? 'Unsave word' : 'Save word');
  $('#difficult').checked = Boolean(item?.difficult);
  press('[data-color]', 'color', item?.color || '');
}

async function annotate(update, target = state.selected, answer = state.answer, book = state.book) {
  if (!target || !answer || !book) return;
  const id = target.id, key = [book.key, id];
  const row = await change('learning', key, old => {
    const defaults = {key, id, book: book.key, page: target.unit.page, group: target.g,
      groupText: target.unit.words.join(' '), indices: target.indices,
      source: answer.source || answer.original, meaning: answer.meaning || '', context: target.unit.sentences[target.si] || ''};
    const next = {...defaults, ...(old?.deleted ? {} : old), ...update(old?.deleted ? {} : old || {}), updated: Date.now()};
    return {...next, deleted: !next.saved && !next.difficult && !next.note && !next.color};
  });
  if (state.book?.key !== book.key) return;
  state.annotations = [...state.annotations.filter(x => x.id !== id), row];
  personalButtons();
  decorateBoxes();
  if ($('#vocabulary').open) renderVocabulary();
}

function renderView() {
  press('[data-view]:not(.layout)', 'view', state.view);
  layout.dataset.view = state.view;
  show('#page-fa', state.view !== 'pdf');
  $('#pages').dataset.mobileFa = 'false';
  const button = $('#mobile-switch');
  button.hidden = state.view !== 'both';
  button.textContent = 'Translation';
  if (state.view !== 'fa') void paint().catch(error => toast(errorText(error)));
  void renderPageTranslation().catch(error => toast(errorText(error)));
}

async function renderPageTranslation() {
  if (state.view === 'pdf' || !state.book) return;
  const {book, data, page, view} = state;
  const target = $('#page-fa');
  const language = state.target;
  const results = await pageTranslations(book, data, language);
  if (state.target !== language) return;
  if (state.page !== page || state.book.key !== book.key || state.data !== data || state.view !== view) return;
  const title = document.createElement('h2');
  title.textContent = 'Translation for page ' + number.format(page);
  target.replaceChildren(title);
  if (!results.some(result => result.meaning)) {
    const note = document.createElement('p');
    note.textContent = 'No saved translations for this page yet.';
    target.append(note);
    return;
  }
  let table, row, lastY;
  for (const result of results) {
    if (result.kind === 'cell') {
      if (!table) {
        table = document.createElement('table');
        target.append(table);
        row = undefined;
      }
      if (!row || Math.abs(result.y - lastY) > .018 || row.cells.length >= 2) {
        row = table.insertRow();
        lastY = result.y;
      }
      const cell = row.insertCell();
      cell.dir = 'auto';
      cell.textContent = result.meaning || 'Translation unavailable';
      if (!result.meaning) cell.className = 'missing';
      continue;
    }
    table = undefined;
    const item = document.createElement(result.kind === 'heading' ? 'h3' : 'p');
    item.dir = 'auto';
    item.textContent = result.meaning || 'No translation for this section.';
    if (!result.meaning) item.className = 'missing';
    target.append(item);
  }
}

function dialog(id) {
  const box = $(id);
  if (!box.open && box.showModal) box.showModal();
  else if (!box.open) box.setAttribute('open', '');
}
function closeDialog(box) {
  if (box.close) box.close();
  else box.removeAttribute('open');
}

function button(label, action) {
  const item = document.createElement('button');
  item.textContent = label;
  item.addEventListener('click', action);
  return item;
}

async function storageInfo() {
  const estimate = await navigator.storage?.estimate?.().catch(() => undefined);
  const persistent = await navigator.storage?.persisted?.().catch(() => false);
  const size = value => number.format(Math.round(value / 2 ** 20)) + ' MB';
  set('#storage-info', (estimate?.quota ? 'Storage used ' + size(estimate.usage || 0) + ' of about ' + size(estimate.quota) + '. ' : '') +
    (persistent ? 'Persistent storage enabled.' : 'Back up your library before switching devices.'));
  $('#persist').disabled = !navigator.storage?.persist || Boolean(persistent);
}

async function library() {
  const books = await all('books');
  const list = $('#books');
  list.replaceChildren();
  show('#export', Boolean(state.book));
  show('#export-data', Boolean(state.book));
  for (const book of books.sort((a,b) => b.updated - a.updated)) {
    const li = document.createElement('li');
    const title = document.createElement('p');
    title.dir = 'auto';
    title.textContent = book.title;
    const info = document.createElement('p');
    info.className = 'muted';
    info.textContent = number.format(book.size / 2 ** 20) + ' MB · Page ' + number.format(book.progress?.page || book.start);
    li.append(title, info, button('Open', () => handle(async () => {
      closeDialog($('#library'));
      await openBook(book.key);
    })), button('Delete from device', () => handle(async () => {
      if (!confirm('Delete this book and its study data from this browser? You will need a backup to restore them.')) return;
      if (state.book?.key === book.key) {
        ++state.openTicket;
        ++state.pageTicket;
        stopOcr();
        clearDrawing();
        await flushComicProgress();
        deck.close();
        const pdf = state.pdf;
        state.pdf = state.book = null;
        state.comic=readingSettings();state.returnComic=null;syncComicUi();
        resetSelection();
        show('#reader', false);
        show('#review', false);
        show('#welcome');
        await pdf?.destroy();
        await state.navigation.catch(() => {});
        await put('prefs', {key: 'active', value: null});
      }
      stopRange();
      await deleteBook(book.key);
      await library();
    })));
    list.append(li);
  }
  await storageInfo();
}

function contents() {
  const list = $('#chapters');
  list.replaceChildren();
  const toc = state.book.toc;
  const items = toc.length ? toc : [[1, 'First page']];
  for (const [page,title] of items) {
    const li = document.createElement('li');
    const jump = button(title + ' · ' + number.format(page), () => handle(async () => {
      closeDialog($('#toc'));
      await go(page);
    }));
    jump.dir = 'auto';
    li.append(jump);
    list.append(li);
  }
  dialog('#toc');
}

function vocabularyRows() {
  const query = $('#search').value.toLocaleLowerCase().trim();
  const filter = $('#filter').value;
  return state.annotations.filter(row => !row.deleted && (!filter || row[filter]) &&
    [row.source,row.meaning,row.note,row.context].some(value => value?.toLocaleLowerCase().includes(query)))
    .sort((a,b) => (b.updated || 0) - (a.updated || 0));
}

function renderVocabulary() {
  const list = $('#vocab-list');
  list.replaceChildren();
  const items = vocabularyRows();
  set('#review-count',number.format(items.length)+(items.length===1?' item · ':' items · ')+state.book.title);
  set('#flash',state.flash ? 'Show all meanings' : 'Hide meanings');
  if (!items.length) {
    const li = document.createElement('li');
    li.className = 'empty-review';
    li.textContent = state.annotations.some(item=>!item.deleted) ? 'No matches. Try another word or filter.' :
      'Save a word while reading to review it here.';
    list.append(li);
  }
  for (const item of items) {
    const li = document.createElement('li'), term = document.createElement('strong');
    const header = document.createElement('div'), details = document.createElement('div');
    header.className = 'term-line';
    term.dir = 'auto';
    term.textContent = item.source || 'Note';
    header.append(term);
    if (item.difficult) {
      const badge = document.createElement('small');
      badge.textContent = 'Difficult';
      header.append(badge);
    }
    if (item.source) {
      const listen = button('Listen', () => speaker.play(item.source,state.book.language,message=>set('#review-speech',message)));
      listen.setAttribute('aria-label','Listen '+item.source);
      header.append(listen);
    }
    details.className = 'review-details';
    for (const [kind,value] of [['meaning',item.meaning],['context',item.context],['note',item.note]]) {
      if (!value || kind==='context' && value===item.source) continue;
      const text = document.createElement('p');
      text.className = kind;
      text.dir = 'auto';
      text.textContent = value;
      details.append(text);
    }
    details.hidden = state.flash;
    li.append(header, details);
    if (state.flash) li.append(button('Show meaning', e => {
      details.hidden = !details.hidden;
      e.currentTarget.textContent = details.hidden ? 'Show meaning' : 'Hide meaning';
    }));
    li.append(button('Page ' + number.format(item.page), () => handle(async () => {
      closeDialog($('#vocabulary'));
      await go(item.page);
      const group = state.data?.groups?.[item.group];
      if (group && group.words.map(word => word[0]).join(' ') === item.groupText && item.indices?.length) {
        const mode = item.id.split(':').at(-2);
        if (['word','sentence','paragraph'].includes(mode)) state.mode = mode;
        press('[data-mode]', 'mode', state.mode);
        await pick(item.group, item.indices[0], true, false);
      }
    })));
    if (item.saved) li.append(button('Remove from list', () => handle(async () => {
      const row = await change('learning', [state.book.key, item.id], old => old ? {...old, saved: false,
        updated: Date.now(), deleted: !old.note && !old.color && !old.difficult} : null);
      state.annotations = state.annotations.filter(x => x.id !== item.id);
      if (row) state.annotations.push(row);
      renderVocabulary();
      if (state.selected) personalButtons();
    })));
    list.append(li);
  }
}

let nativeExportBusy=false;
async function download(blob, name) {
  if(nativeAndroid){
    if(nativeExportBusy){toast('An export is already being saved.');return;}
    nativeExportBusy=true;
    try{
      toast('Preparing export on this device…',0);
      const saved=await saveAndroidExport(blob,name,nativeDevice,(written,total)=>{
        toast('Preparing export · '+Math.round(100*written/Math.max(1,total))+'%',0);
      });
      toast(saved?'Export saved.':'Export cancelled.');
    }catch(error){toast(error?.message||'Unable to export this file.');}
    finally{nativeExportBusy=false;}
    return;
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.append(link);
  link.click();
  const url = link.href;
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 120000);
}

function csvExport() {
  const quote = value => {
    let safe = String(value ?? '');
    if (/^[=+\-@\t\r]/.test(safe)) safe = "'" + safe;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  const lines = vocabularyRows().filter(row => row.saved)
    .map(row => [row.source, row.meaning, row.context, row.page, row.note].map(quote).join(','));
  if (!lines.length) return toast('No saved words to export.');
  download(new Blob([lines.join('\r\n')+'\r\n'], {type: 'text/csv;charset=utf-8'}), 'Book-Worm-Anki.csv');
}

function edit(note) {
  if (!state.selected || !state.answer) return;
  const {selected, answer, book, target} = state;
  state.editing = {selected, answer, book, note, target};
  set('#editor-title', note ? 'Personal note' : 'Edit translation');
  set('#edit-label', note ? 'Note' : 'Translation · ' + targetNames[target]);
  show('#source-label', !note);
  $('#source').value = answer.source || answer.original;
  const item = state.annotations.find(x => x.id === selected.id && !x.deleted);
  $('#edit-value').value = note ? item?.note || '' : answer.meaning || '';
  $('#edit-value').required = !note;
  show('#term-option',!note && selected.mode === 'word');
  $('#term-share').checked = false;
  const editing = state.editing;
  if (!note && selected.mode === 'word') void handle(async () => {
    const shared = await get('corrections',[book.key,await termId(selected.original,target)]);
    if (state.editing !== editing) return;
    editing.shared = Boolean(shared);
    $('#term-share').checked = editing.shared;
  });
  dialog('#editor');
}

function handle(action) {
  return Promise.resolve().then(action).catch(error => toast(errorText(error)));
}

on('#start-import','click', () => $('#import-file').click());
on('#import','click', () => $('#import-file').click());
on('#shelf','click', () => handle(async () => { await library(); dialog('#library'); }));
let pendingPdf;
function importFile(file, language, destination, initialLayout) {
  if (!file || state.pending) return;
  const task = state.pending = (async () => {
    toast('Importing on this device…', 0);
    const id = await importData(file, state.book, openPdf, language);
    if (destination || initialLayout) await change('books', id, book => ({...book, ...(destination&&{translationTarget:targetLanguage(destination)}),
      ...(initialLayout && !book.comic && {comic:readingSettings(comicPresets[initialLayout],book.pages)})}));
    closeDialog($('#library'));
    await openBook(id);
    toast('Import complete.');
  })();
  void task.catch(error => {closeDialog($('#library'));toast(errorText(error));}).finally(() => { state.pending = null; });
}
$('#import-target').replaceChildren(...Array.from($('#setup-target').options, option => option.cloneNode(true)));
on('#import-file','change', async e => {
  let file = e.currentTarget.files[0];
  e.currentTarget.value = '';
  if (!file || state.pending) return;
  if (/\.zip$/i.test(file.name)) {
    const task = state.pending = unwrapBook(file);
    try { file = await task; }
    catch (error) { closeDialog($('#library')); toast(errorText(error)); return; }
    finally { state.pending = null; }
  }
  if (!/\.(pdf|epub|cbz)$/i.test(file.name)) {
    importFile(file);
    return;
  }
  pendingPdf = file;
  const comic=/\.cbz$/i.test(file.name);
  let strip=false;
  if(comic||/\.pdf$/i.test(file.name)){
    const task=state.pending=(async()=>{let doc;try{doc=comic?await openArchive(file,'cbz','en-comic'):await openPdf(file);
      for(let n=1;n<=Math.min(4,doc.numPages);n++)if(isTallPage((await doc.getPage(n)).getViewport({scale:1})))return true;
    }catch{}finally{await doc?.destroy();}return false;})();
    try{strip=await task;}finally{state.pending=null;}
  }
  if(pendingPdf!==file)return;
  $('#source-language').value = comic||strip ? 'en-comic' : 'en';
  $('#import-layout').value=strip?'webtoon':comic?'manga':'study';
  set('#import-name',file.name);
  $('#import-target').value = state.defaultTarget;
  languageHint();
  dialog('#import-language');
});
function languageHint() {
  $('#language-hint').hidden = translationSource($('#source-language').value) !== $('#import-target').value;
}
on('#source-language','change',languageHint);
on('#import-target','change',languageHint);
on('#import-language','close', () => { pendingPdf = undefined; });
on('#import-language form','submit', e => {
  e.preventDefault();
  const file = pendingPdf;
  pendingPdf = undefined;
  closeDialog($('#import-language'));
  importFile(file, $('#source-language').value, $('#import-target').value, $('#import-layout').value);
});
function saveTranslationPreference(target, enabled) {
  stopRange();
  state.target = targetLanguage(target);
  state.allowOnline = enabled;
  if(!enabled){translationSession?.clear();translationConnection?.reset();}
  else warmOnlineTranslation();
  $('#online-permission').checked = enabled;
  const current = state.book;
  if (!current) state.defaultTarget = state.target;
  const destination = state.target;
  return Promise.all([
    put('prefs', {key:'tapTranslation', value:{target:state.defaultTarget, enabled, saveOffline:state.saveOffline, schema:2}}),
    current && change('books', current.key, row => row && {...row,translationTarget:destination})
  ]);
}

function showTranslationSetup() {
  $('#setup-target').value = state.target;
  $('#setup-target').hidden = false;
  $('label[for="setup-target"]').hidden = false;
  dialog('#translation-setup');
}

function finishTranslationSetup(enabled) {
  $('#translation-setup').dataset.configured = 'true';
  const target = $('#setup-target').value;
  const selected = state.selected;
  resetSelection();
  closeDialog($('#translation-setup'));
  void handle(async () => {
    await saveTranslationPreference(target, enabled);
    await renderPageTranslation();
    if (selected) await pick(selected.g, selected.w, false);
  });
}
on('#translation-setup form','submit', e => {
  e.preventDefault();
  finishTranslationSetup(state.allowOnline);
});
on('#setup-offline','click', () => closeDialog($('#translation-setup')));
async function translateSelection() {
  const {book, selected, pickTicket, target} = state;
  if (!state.allowOnline || !book || !selected || state.answer?.meaning ||
      verticalOcrIssue(selected, book) || target === translationSource(book.language) ||
      !supportsOnline(selected.requestedMode) || !/\p{L}/u.test(selected.original)) return;
  set('#translate-online', 'Try again');
  let parts;
  try {
    parts = requestParts(selected, book.language);
  } catch (error) {
    set('#meaning', error.message);
    show('#translate-online', false);
    return;
  }
  if (!navigator.onLine) {
    set('#meaning', 'Connect to the internet for new translations.');
    show('#translate-online');
    return;
  }
  state.translationRequest?.abort();
  const request = state.translationRequest = new AbortController();
  show('#translate-online', false);
  set('#meaning', 'Translating…');
  const waiting=nativeAndroid?setTimeout(()=>{if(!request.signal.aborted&&pickTicket===state.pickTicket)set('#meaning','Waiting for MyMemory…');},2200):null;
  try {
    const answer = await translateOnline(book, selected, target, request.signal, (index, total) => {
      if (total > 1) set('#meaning', 'Translating part ' + index + ' of ' + total + '…');
    }, state.saveOffline,translationSession);
    if (request.signal.aborted || pickTicket !== state.pickTicket) return;
    translationConnection?.used();
    state.answer = answer;
    renderAnswer(answer);
    if (state.saveOffline) void renderPageTranslation().catch(error => toast(errorText(error)));
  } catch (error) {
    if (!request.signal.aborted && pickTicket === state.pickTicket) {
      set('#meaning', error.message);
      show('#translate-online');
    }
  } finally {
    clearTimeout(waiting);
    if (state.translationRequest === request) state.translationRequest = null;
  }
}
on('#translate-online','click', () => void translateSelection());
for (const [selector, include] of [['#export', true], ['#export-data', false]]) {
  on(selector,'click', () => handle(async () => {
    const book = state.book;
    if (!book) return;
    await flushComicProgress();
    const blob = await exportBook(book, include);
    const title = book.title.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 100);
    await download(blob, title + (include ? '' : '-data') + '.smartbook');
  }));
}
on('#persist','click', () => handle(async () => {
  const granted = await navigator.storage.persist();
  await storageInfo();
  toast(granted ? 'Persistent storage enabled.' : 'Storage request declined. Keep a backup on your device.');
}));
on('#prev','click', () => handle(() => stepPage(-1)));
on('#next','click', () => handle(() => stepPage(1)));
on('#comic-launch','click',comicDialog);
on('#comic-layout-open','click',comicDialog);
on('#comic-options','click',()=>{closeDialog($('#preferences'));comicDialog();});
on('#comic-progress','input',e=>set('#comic-position',e.target.value+' / '+state.book.pages));
on('#comic-progress','change',e=>handle(()=>go(Number(e.target.value))));
on('#comic-bookmark','click',()=>handle(toggleComicBookmark));
function studyReading(target){
  if(!comicActive())return;
  state.returnComic=structuredClone(state.comic);
  return setComic({mode:'study'},false,target);
}
on('#comic-study','click',()=>handle(async()=>{await studyReading();openPanel();}));
on('#comic-return','click',()=>handle(async()=>{
  if(!state.returnComic)return;
  const rect=sheet.getBoundingClientRect(),root=scroll.getBoundingClientRect();
  const offset=normalizedOffset((root.top-rect.top)/Math.max(1,rect.height));
  await setComic(state.returnComic,false,{offset});
}));
for(const btn of $$('[data-comic-preset]'))btn.addEventListener('click',()=>{closeDialog($('#comic-preferences'));void handle(()=>setComic(comicPresets[btn.dataset.comicPreset]));});
on('#comic-apply','click',()=>{const p={};for(const name of ['mode','direction','fit','tone'])p[name]=$('#comic-'+name).value;p.cover=$('#comic-cover').checked;p.tap=$('#comic-tap').checked;closeDialog($('#comic-preferences'));void handle(()=>setComic(p));});
function comicFocus(on) {
  document.documentElement.classList.toggle('comic-immersive',on);
  show('#comic-exit-focus',on);
  if(on)scroll.focus({preventScroll:true});
}
on('#comic-exit-focus','click',()=>comicFocus(false));
on('#comic-deck','click',e=>{
  if(!comicActive()||e.target.closest('button')||performance.now()<suppressClick)return;
  const rect=scroll.getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width;
  if(document.documentElement.classList.contains('comic-immersive')&&(deck.strip||(x>=.25&&x<=.75))){comicFocus(false);return;}
  const frame=e.target.closest('.comic-page');
  // A bubble near an image edge is still text, not a navigation gesture.
  // Optional edge taps work in the outer margins; swipe/arrow still turn pages.
  if(!frame){
    if(!deck.strip&&state.comic.tap&&state.comic.zoom<=1&&(x<.25||x>.75))
      void handle(()=>stepPage((x>.75?1:-1)*(state.rtlPages?-1:1)));
    return;
  }
  const r=frame.getBoundingClientRect();
  const point={x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height};
  const offset=normalizedOffset(point.y-Math.min(.12,scroll.clientHeight/(r.height*2)));
  clearTimeout(pendingScan);
  const key=state.book.key;
  pendingScan=setTimeout(()=>{if(comicActive()&&state.book.key===key&&frame.isConnected&&performance.now()>=suppressClick)
    void handle(()=>studyReading({n:Number(frame.dataset.page),offset,point}));},300);
});
window.addEventListener('pagehide',()=>{void flushComicProgress();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)void flushComicProgress();});
on('#page','change', e => handle(() => go(Number(e.target.value))));
on('#page','keydown', e => { if (e.key === 'Enter') e.target.blur(); });
on('#contents','click', () => { closeDialog($('#preferences')); contents(); });
for (const [selector,step] of [['#word-back',-1],['#word-forward',1]]) {
  on(selector,'click', () => {
    const move = adjacentWord(state.data,state.selected,state.book?.language,step);
    if (move) void handle(() => pick(move.g,move.w));
  });
}
on('#dismiss','click', () => { closePanel(); $('#open-panel').focus({preventScroll:true}); });
on('#open-panel','click', () => {
  if(comicActive()){void handle(async()=>{await studyReading();openPanel();});return;}
  if (!$('#ocr-selection').hidden) {
    endRegionSelection();
    openPanel();
    return;
  }
  const open = compact.matches ? layout.classList.contains('sheet-open') : !layout.classList.contains('panel-closed');
  if (open) closePanel();
  else openPanel(true);
});
on('#minus','click', () => fit((comicActive()?state.comic.zoom:state.zoom) - .2));
on('#plus','click', () => fit((comicActive()?state.comic.zoom:state.zoom) + .2));
on('#fit','click', () => {
  if(comicActive()){void handle(()=>setComic({fit:'width',zoom:1})).then(syncZoom);return;}
  state.fitPage = false;
  fit(1);
});
on('#fit-page','click', () => {
  if(comicActive()){void handle(()=>setComic({fit:state.comic.fit==='page'?'width':'page',zoom:1})).then(syncZoom);return;}
  state.fitPage = !state.fitPage;
  fit(1);
});
function focusReader(enabled) {
  document.documentElement.classList.toggle('reader-only', enabled);
  $('#focus-reader').setAttribute('aria-pressed', String(enabled));
  $('#full').setAttribute('aria-label', enabled ? 'Exit focus mode' : 'Full screen');
  if (enabled) closePanel();
  handle(paint);
}
on('#focus-reader','click', () => { closeDialog($('#preferences')); focusReader(true); });
on('#full','click', () => handle(async () => {
  if(comicActive()){comicFocus(!document.documentElement.classList.contains('comic-immersive'));return;}
  if (document.documentElement.classList.contains('reader-only')) return focusReader(false);
  if (document.fullscreenElement) return document.exitFullscreen();
  if (document.fullscreenEnabled && document.documentElement.requestFullscreen) {
    try { await document.documentElement.requestFullscreen(); return; } catch { /* Use the reader layout on iOS. */ }
  }
  focusReader(true);
}));
on('#panel-size','input', e => {
  document.documentElement.style.setProperty('--sheet-max', Number(e.target.value) + 'dvh');
  if (state.selected) keepWordVisible(state.selected.g, state.selected.w);
});
on('#process','click', () => {
  if (state.ocr?.n === state.page) {
    stopOcr();
    setData(state.row);
  } else void recognize(state.page, false, true);
});
const panelIcon = $('#open-panel svg');
const regionLayer = $('#ocr-selection');
const regionOutline = $('#ocr-outline');
let regionStart, regionAI;
function endRegionSelection() {
  regionLayer.hidden = true;
  regionOutline.hidden = true;
  regionStart = null;
  scroll.classList.remove('selecting-ocr');
  $('#open-panel').replaceChildren(panelIcon);
  $('#open-panel').setAttribute('aria-label', 'Study panel');
}
function regionPoint(event) {
  const rect = regionLayer.getBoundingClientRect();
  const clamp = value => Math.max(0, Math.min(1, value));
  return {x: clamp((event.clientX - rect.left) / rect.width),
    y: clamp((event.clientY - rect.top) / rect.height)};
}
function dragRegion(event) {
  const point = regionPoint(event);
  return {x: Math.min(regionStart.x, point.x), y: Math.min(regionStart.y, point.y),
    w: Math.abs(regionStart.x - point.x), h: Math.abs(regionStart.y - point.y)};
}
on('#comic-ocr','click', () => void recognize(state.page, false, true, undefined, 'en-comic'));
on('#select-ocr','click', () => {
  regionAI=null;
  state.view = 'pdf';
  renderView();
  closePanel();
  toast('Drag around the text or speech bubble.');
  regionOutline.hidden = true;
  regionLayer.hidden = false;
  scroll.classList.add('selecting-ocr');
  set('#open-panel', '×');
  $('#open-panel').setAttribute('aria-label', 'Cancel selection');
});
on('#ocr-selection','pointerdown', e => {
  if (!e.isPrimary || e.button !== 0) return;
  e.stopPropagation();
  regionStart = {...regionPoint(e), id:e.pointerId};
  regionLayer.setPointerCapture(e.pointerId);
});
on('#ocr-selection','pointermove', e => {
  if (regionStart?.id !== e.pointerId) return;
  const {x,y,w,h} = dragRegion(e);
  Object.assign(regionOutline.style, {left:x*100+'%', top:y*100+'%', width:w*100+'%', height:h*100+'%'});
  regionOutline.hidden = false;
});
on('#ocr-selection','pointercancel', endRegionSelection);
on('#ocr-selection','click', e => e.stopPropagation());
on('#ocr-selection','pointerup', e => {
  if (regionStart?.id !== e.pointerId) return;
  e.stopPropagation();
  const region = dragRegion(e);
  if (region.w * regionLayer.clientWidth < 7 || region.h * regionLayer.clientHeight < 7) {
    regionStart = null;
    regionOutline.hidden = true;
    return;
  }
  suppressClick = performance.now() + 450;
  endRegionSelection();
  if (regionAI) return void handle(()=>regionAI(region));
  toast('Scanning selection…');
  void recognize(state.page, false, true, region);
});
on('#restore','click', () => handle(async () => {
  const {book,page} = state;
  const row = await change('pages', [book.key,page], current => current ? {...current, active: 'prepared'} : null);
  if (book.key === state.book?.key && page === state.page) {
    resetSelection();
    setData(row);
  }
}));
on('#sheet','click', e => {
  if (!state.book || !regionLayer.hidden || (e.detail && performance.now() < suppressClick)) return;
  const direct = e.target.closest('.hit');
  clearTimeout(pendingScan);
  if (direct && !e.detail) {
    void handle(() => pick(Number(direct.dataset.g), Number(direct.dataset.i)));
    return;
  }
  if (!e.detail || Number(sheet.dataset.page) !== state.page) return;
  const rect = sheet.getBoundingClientRect();
  // Safari can retarget a touch to an adjacent button. Prefer the actual finger position.
  const finger = lastTap && performance.now()-lastTap.t < 400 &&
    Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y) < 24 ? lastTap : null;
  const point = {x:((finger?.x ?? e.clientX)-rect.left)/rect.width,
    y:((finger?.y ?? e.clientY)-rect.top)/rect.height,
    width:rect.width, height:rect.height, scale:viewport?.scale || 1};
  const nearby = nearestWord(state.data, point, state.book.language, 7);
  if (nearby && !needsComicRefresh(state.data)) {
    void handle(() => pick(nearby.g, nearby.w));
    return;
  }
  const ticket = state.pageTicket;
  // Leave room for the second tap of the reader's zoom gesture.
  pendingScan = setTimeout(() => {
    if (state.pageTicket !== ticket || !regionLayer.hidden || performance.now() < suppressClick) return;
    resetSelection();
    decorateBoxes();
    toast('Reading text near your tap…');
    const vertical = state.book.language === 'ja-vertical';
    void recognize(state.page, false, true, scanAround(point, vertical,state.tallCurrent||state.book.language==='en-comic'||['ko','zh'].includes(bookLanguage(state.book.language))), undefined, point);
  }, 300);
});
for (const btn of $$('button[data-mode]')) btn.addEventListener('click', () => {
  state.mode = btn.dataset.mode;
  press('[data-mode]', 'mode', state.mode);
  if (state.selected) handle(() => pick(state.selected.g,state.selected.w,false,true));
});
for (const btn of $$('button[data-view]')) btn.addEventListener('click', () => {
  closeDialog($('#preferences'));
  const requested=btn.dataset.view;
  if(comicActive()){void handle(async()=>{await studyReading();state.view=requested;renderView();});return;}
  state.view = requested;
  renderView();
});
on('#mobile-switch','click', e => {
  const pages = $('#pages');
  const showTranslation = pages.dataset.mobileFa !== 'true';
  pages.dataset.mobileFa = String(showTranslation);
  e.currentTarget.textContent = showTranslation ? 'Original' : 'Translation';
  if (!showTranslation) void paint().catch(error => toast(errorText(error)));
});
const speaker = nativeAndroid ? createAndroidSpeaker(nativeDevice) : createSpeaker(window);
on('#speak','click', () => {
  if (state.answer) speaker.play(state.answer.source || state.answer.original, state.book.language,
    message => set('#speech-status',message));
});
on('#vocabulary','close',speaker.stop);
on('#save-word','click', () => {
  const {answer,selected,book} = state;
  if (!answer) return;
  handle(() => annotate(old => ({saved: !old.saved,
    source: answer.source || answer.original, meaning: answer.meaning || ''}), selected, answer, book));
});
on('#difficult','change', e => {
  const checked = e.target.checked;
  handle(() => annotate(() => ({difficult: checked})));
});
for (const btn of $$('[data-color]')) btn.addEventListener('click', () => handle(() => annotate(() => ({color: btn.dataset.color}))));
on('#write-note','click', () => edit(true));
on('#correct','click', () => edit(false));
on('#editor form','submit', e => {
  e.preventDefault();
  handle(async () => {
    const {book, selected, answer, note, target} = state.editing;
    const value = $('#edit-value').value.trim(), source = $('#source').value.trim() || answer.original;
    if (!note && !value) return;
    if (note) await annotate(() => ({note: value}), selected, answer, book);
    else {
      const id = translationId(selected.id, target);
      if (selected.mode === 'word' && $('#term-share').checked) {
        const term = await termId(selected.original,target);
        await put('corrections',{id:term,key:[book.key,term],book:book.key,meaning:value,source,updated:Date.now()});
      }
      else if (state.editing.shared) {
        const term = await termId(selected.original,target);
        await change('corrections',[book.key,term],()=>null);
      }
      await put('corrections', {id, key: [book.key,id], book: book.key, meaning: value, source, updated: Date.now()});
    }
    closeDialog($('#editor'));
    if (!note && state.book?.key === book.key && state.selected?.id === selected.id) {
      await pick(selected.g, selected.w, false);
      void renderPageTranslation().catch(error => toast(errorText(error)));
    }
  });
});
on('#review','click', () => handle(async () => {
  const book = state.book;
  if (!book) return;
  state.annotations = await all('learning', book.key);
  if (state.book?.key !== book.key) return;
  renderVocabulary();
  dialog('#vocabulary');
}));
on('#search','input', renderVocabulary);
on('#filter','change', renderVocabulary);
on('#flash','click', e => {
  state.flash = !state.flash;
  e.currentTarget.setAttribute('aria-pressed', String(state.flash));
  renderVocabulary();
});
on('#csv','click', csvExport);
for (const btn of $$('[data-close]')) btn.addEventListener('click', () => closeDialog(btn.closest('dialog')));
function readingDirection(rtl) {
  state.rtlPages = rtl;
  $('#rtl-pages').checked = rtl;
  $('.pager').classList.toggle('manga-order', rtl);
  set('#prev', rtl ? '›' : '‹');
  set('#next', rtl ? '‹' : '›');
}
on('#rtl-pages','change', e => {
  if(comicActive()){void handle(()=>setComic({direction:e.currentTarget.checked?'rtl':'ltr'}));return;}
  state.defaultRtl=e.currentTarget.checked;readingDirection(state.defaultRtl);
  void handle(() => put('prefs', {key:'rtlPages', value:state.defaultRtl}));
});
on('#online-permission','change', e => {
  state.translationRequest?.abort();
  const selected = state.selected;
  if (selected) resetSelection();
  const saved = saveTranslationPreference(state.target, e.currentTarget.checked);
  void handle(() => saved);
  if (selected) void handle(() => pick(selected.g, selected.w, false, false));
});
on('#save-offline-translations','change', e => {
  state.saveOffline = e.currentTarget.checked;
  void handle(() => put('prefs',{key:'tapTranslation',value:{target:state.defaultTarget,enabled:state.allowOnline,saveOffline:state.saveOffline,schema:2}}));
});
on('#setup-translation','click', () => {
  closeDialog($('#preferences'));
  showTranslationSetup();
});
function settingsPage(name) {
  for(const button of $$('[data-settings-page]')) {
    const active=button.dataset.settingsPage===name;
    button.setAttribute('aria-pressed',String(active));
    document.getElementById(button.getAttribute('aria-controls')).hidden=!active;
  }
  $('.settings-body').scrollTop=0;
}
for(const button of $$('[data-settings-page]')) button.addEventListener('click',()=>settingsPage(button.dataset.settingsPage));
on('#settings','click', () => {
  const hasBook=Boolean(state.book && !$('#reader').hidden);
  for(const id of ['#book-summary','#book-options'])show(id,hasBook);
  $('#range-open').disabled=!hasBook;
  show('#prepare-hint',!hasBook);
  show('#no-book-reading',!hasBook);
  settingsPage('general');
  dialog('#preferences');
});
function setAppearance(patch) {
  appearance=applyAppearance({...appearance,...patch},systemColor.matches);
  return put('prefs',{key:'appearance',value:appearance});
}
on('#appearance-mode','change',e=>{const mode=e.target.value;void handle(()=>setAppearance({mode}));});
for(const button of $$('.theme-card'))button.addEventListener('click',()=>void handle(()=>setAppearance({palette:button.dataset.palette})));
systemColor.addEventListener('change',()=>{if(appearance.mode==='system')applyAppearance(appearance,systemColor.matches);});
on('#settings-library','click',()=>{closeDialog($('#preferences'));void handle(async()=>{await library();dialog('#library');});});
on('#auto-ocr','change', e => handle(async () => {
  state.autoOcr = e.target.checked;
  await put('prefs', {key:'autoOCR',value:state.autoOcr});
  if (!state.autoOcr) {
    stopOcr();
    if (state.book && !comicActive()) setData(state.row);
  } else if (state.book && !state.row && !comicActive()) void recognize(state.page);
  else scheduleNext();
}));
on('#install','click', () => handle(async () => {
  if (!state.installPrompt) return show('#install-guide');
  const prompt = state.installPrompt;
  state.installPrompt = null;
  await prompt.prompt();
  const result = await prompt.userChoice;
  if (result.outcome === 'accepted') setInstallStatus('requested');
}));
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); state.installPrompt = e; });
window.addEventListener('appinstalled', () => setInstallStatus('installed'));
window.addEventListener('keydown', e => {
  if(e.key==='Escape'&&document.documentElement.classList.contains('comic-immersive')){comicFocus(false);return;}
  if (e.key === 'Escape' && !$('#ocr-selection').hidden) {
    endRegionSelection();
    return;
  }
  if (e.key === 'Escape' && document.documentElement.classList.contains('reader-only')) focusReader(false);
  if (e.key === 'Escape' && compact.matches && !document.querySelector('dialog[open]')) closePanel();
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || !state.book || document.querySelector('dialog[open]') ||
      e.target.matches('input, textarea, select, button')) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    handle(() => stepPage((e.key === 'ArrowRight' ? 1 : -1) * (state.rtlPages ? -1 : 1)));
  } else if(comicActive()&&['PageDown','PageUp','Home','End','b','B'].includes(e.key)){
    e.preventDefault();
    if(e.key==='Home'||e.key==='End')void handle(()=>go(e.key==='Home'?1:state.book.pages));
    else if(e.key.toLowerCase()==='b')void handle(toggleComicBookmark);
    else if(deck.strip)scroll.scrollBy(0,(e.key==='PageDown'?1:-1)*scroll.clientHeight*.85);
    else void handle(()=>stepPage(e.key==='PageDown'?1:-1));
  }
});

let touch, lastTap, pendingScan, suppressClick = 0;
on('#scroll','pointerdown', e => {
  clearTimeout(pendingScan);
  if (e.pointerType !== 'touch') { lastTap = null; return; }
  if (touch) { touch.multi = true; return; }
  touch = {id:e.pointerId,x:e.clientX,y:e.clientY,multi:false};
});
on('#scroll','pointercancel', e => { if (touch?.id === e.pointerId) touch = null; });
on('#scroll','pointerup', e => {
  if (e.pointerType !== 'touch' || touch?.id !== e.pointerId) return;
  const start = touch;
  touch = null;
  if (start.multi) { suppressClick = performance.now() + 400; return; }
  const dx = e.clientX - start.x, dy = e.clientY - start.y;
  if ((!comicActive()||!deck.strip) && Math.abs(dx) > 85 && Math.abs(dx) > 2.4 * Math.abs(dy) && (comicActive()?state.comic.zoom:state.zoom) <= 1 &&
      scroll.scrollWidth <= scroll.clientWidth + 3 && (window.visualViewport?.scale || 1) <= 1.03) {
    suppressClick = performance.now() + 400;
    handle(() => stepPage((dx < 0 ? 1 : -1) * (state.rtlPages ? -1 : 1)));
    return;
  }
  if (Math.hypot(dx,dy) > 12) { suppressClick = performance.now() + 250; return; }
  const now = performance.now();
  if (lastTap && now - lastTap.t < 290 && Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y) < 34) {
    lastTap = null;
    suppressClick = now + 450;
    if (compact.matches) closePanel();
    fit((comicActive()?state.comic.zoom:state.zoom) > 1 ? 1 : 1.85, {x:e.clientX,y:e.clientY});
  } else lastTap = {t: now,x:e.clientX,y:e.clientY};
});
on('#scroll','dblclick', e => {
  clearTimeout(pendingScan);
  if (!e.sourceCapabilities?.firesTouchEvents && !e.target.matches('.hit')) fit((comicActive()?state.comic.zoom:state.zoom) > 1 ? 1 : 1.8, {x:e.clientX,y:e.clientY});
});

let resize;
function repaint() {
  clearTimeout(resize);
  resize = setTimeout(() => handle(async () => {
    const rect=sheet.getBoundingClientRect(),root=scroll.getBoundingClientRect();
    const offset=!comicActive()&&state.tallCurrent?normalizedOffset((root.top-rect.top)/Math.max(1,rect.height)):null;
    await paint();
    if(offset!==null){const next=sheet.getBoundingClientRect();scroll.scrollTop+=next.top-root.top+offset*next.height;state.studyTiles?.refresh();}
    if (state.selected) keepWordVisible(state.selected.g, state.selected.w);
  }), 110);
}
if (window.ResizeObserver) new ResizeObserver(repaint).observe(scroll);
else window.addEventListener('resize', repaint);

function connection() {
  $('#connection').classList.toggle('online', navigator.onLine);
  set('#connection span', navigator.onLine ? 'Online' : 'Offline');
}
if(nativeAndroid){
  installThemedSelects();
  const back=$('#comic-return');
  document.querySelector('.head-actions').prepend(back);
  // Keep the text node intact for the existing interface locale implementation.
  const relabel=()=>{const name=back.textContent.trim().replace(/^←\s*/,'');back.title=name;back.setAttribute('aria-label',name);};
  new MutationObserver(relabel).observe(back,{childList:true,characterData:true,subtree:true});
  relabel();
  window.bookWormNativeBack=()=>{
    if(state.pending || nativeExportBusy){toast('Finish importing or exporting first.');return true;}
    const modal=[...document.querySelectorAll('dialog[open]')].at(-1);
    if(modal){closeDialog(modal);return true;}
    if(!$('#ocr-selection').hidden){endRegionSelection();return true;}
    if(document.documentElement.classList.contains('comic-immersive')){comicFocus(false);return true;}
    if(document.documentElement.classList.contains('reader-only')){focusReader(false);return true;}
    if(layout.classList.contains('sheet-open')){closePanel();return true;}
    if(state.returnComic){$('#comic-return').click();return true;}
    void flushComicProgress().catch(()=>{});
    return false;
  };
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState==='hidden'){
      translationSession?.clear();translationConnection?.reset();
      void flushComicProgress().catch(()=>{});
    }else warmOnlineTranslation();
  });
}
window.addEventListener('online',()=>{connection();warmOnlineTranslation();});
window.addEventListener('offline',connection);
connection();
compact.addEventListener('change',syncTranslationViewport);
viewport?.addEventListener('resize',syncTranslationViewport);
viewport?.addEventListener('scroll',syncTranslationViewport);

async function serviceWorker() {
  if(nativeAndroid){
    document.documentElement.dataset.nativeAndroid='true';
    // The APK already contains every reader/OCR asset; a service worker is
    // unnecessary and can pin stale assets across native app upgrades.
    show('#install',false); show('#install-guide',false); show('#update',false);
    show('#persist',false);
    $('#settings-guide').removeAttribute('target');
    if(nativeDevice)void nativeDevice.info().then(info=>{if(info.version)set('#about-version',info.version);}).catch(()=>{});
    setInstallStatus('ready');
    return;
  }
  if (!navigator.serviceWorker || !isSecureContext) {
    setInstallStatus('secure');
    return;
  }
  let reload = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reload) location.reload(); });
  const registration = await navigator.serviceWorker.register('./sw.js', {scope:'./', updateViaCache:'none'});
  const waiting = () => show('#update', Boolean(registration.waiting && navigator.serviceWorker.controller));
  registration.addEventListener('updatefound', () => registration.installing?.addEventListener('statechange', waiting));
  waiting();
  on('#apply-update','click', async () => {
    if (state.pending || $('#editor').open) {
      toast('Finish importing or editing first.');
      return;
    }
    await flushComicProgress().catch(() => {});
    await state.navigation.catch(() => {});
    reload = true;
    registration.waiting?.postMessage({type:'ACTIVATE'});
  });
  await navigator.serviceWorker.ready;
  setInstallStatus('ready');
}

show('#review', false);
on('#interface-language','change',e=>{
  const value=e.target.value;
  setInterface(value);
  if(state.book)progress(state.book);
  if(installStatusKey)setInstallStatus(installStatusKey);
  rangeLabel(minimized);
  void handle(()=>put('prefs',{key:'interfaceLanguage',value}));
});
void serviceWorker().catch(() => setInstallStatus('failed'));
await handle(async () => {
  setInterface((await get('prefs','interfaceLanguage'))?.value || 'en');
  rangeLabel(minimized);
  if(installStatusKey)setInstallStatus(installStatusKey);
  const [active, dark, ocr, books, target, tapTranslation, direction, savedAppearance] = await Promise.all([get('prefs','active'), get('prefs','dark'), get('prefs','autoOCR'), all('books'), get('prefs','translationTarget'), get('prefs','tapTranslation'), get('prefs','rtlPages'), get('prefs','appearance')]);
  const previous = tapTranslation?.value;
  // Earlier development previews automatically stored false. An explicit choice in
  // this independent setting is preserved; the new default is tap-to-translate.
  $('#online-permission').checked = state.allowOnline = previous?.schema === 2 ? previous.enabled !== false : true;
  $('#save-offline-translations').checked = state.saveOffline = previous?.schema === 2 && previous.saveOffline === true;
  state.defaultRtl=direction?.value===true;readingDirection(state.defaultRtl);
  state.defaultTarget = state.target = targetLanguage(tapTranslation?.value?.target ?? target?.value ?? 'en');
  state.autoOcr = ocr?.value ?? !nativeAndroid;
  $('#auto-ocr').checked = state.autoOcr;
  appearance=applyAppearance(appearanceSettings(savedAppearance?.value,dark?.value),systemColor.matches);
  const book = books.find(row => row.key === active?.value) || books.sort((a,b) => b.updated-a.updated)[0];
  if (book) await openBook(book.key);
  if (previous?.schema !== 2) await put('prefs', {key:'tapTranslation',value:{target:state.defaultTarget,enabled:state.allowOnline,saveOffline:state.saveOffline,schema:2}});
  $('#translation-setup').dataset.configured = 'true';
});

function stopRange() {
  job?.abort();
  job = null;
  minimized=false;
  rangeLabel(false);
  $('#range-export').onclick=null;
  $('#range-send').onclick=null;
  show('#range-export',false);
  rangeBusy(false);
}
on('#range-dialog','close',()=>{
  if (!minimized) stopRange();
});
on('#range-hide','click',()=>{
  minimized=true;
  rangeLabel(true);
  closeDialog($('#range-dialog'));
  toast('Translation continues. Open Settings to check progress or stop.');
});
on('#range-all','click',()=>{
  $('#range-from').value=1;
  $('#range-to').value=state.book.pages;
  invalidatePreview();
});
function invalidatePreview() {
  stopRange();
  set('#range-status','Check the new range before sending.');
}
on('#range-open','click', () => {
  closeDialog($('#preferences'));
  if (minimized) {
    minimized=false;
    dialog('#range-dialog');
    return;
  }
  const {book,page,target} = state;
  set('#range-target', uiMessage('range') + ' · ' + targetNames[target]);
  for (const field of $$('#range-dialog input')) {
    field.max = book.pages;
    field.value = page;
  }
  show('#range-chapter', Boolean(book.toc.length));
  show('#range-send',false);
  show('#range-stop',false);
  $('#range-check').disabled = false;
  set('#range-status','Check the range locally before sending any text.');
  dialog('#range-dialog');
});
on('#range-chapter','click', () => {
  const [start,end] = chapterRange(state.book,state.page);
  $('#range-from').value = start;
  $('#range-to').value = end;
  invalidatePreview();
});
on('#range-dialog','input',invalidatePreview);
on('#range-stop','click',()=> {
  stopRange();
  rangeBusy(false);
  set('#range-status','Stopped. Check the range again to continue from saved sections.');
});
function rangeBusy(busy) {
  for (const field of $$('#range-dialog input, #range-check, #range-all, #range-chapter')) field.disabled=busy;
  show('#range-stop',busy);
  show('#range-hide',busy);
  show('#range-send',false);
}

on('#range-check','click',async () => {
  stopRange();
  const controller = job = new AbortController();
  const {signal} = controller;
  const {book,pdf,target} = state;
  const from = $('#range-from').valueAsNumber, to = $('#range-to').valueAsNumber;
  const status = text => { if (!signal.aborted) set('#range-status',text); };
  rangeBusy(true);
  try {
    const plan = await inspectRange(book,target,from,to,async n=>{
      const row = await get('pages',[book.key,n]);
      const data = row?.active === 'ocr' ? row.ocr || row.prepared : row?.prepared || row?.ocr;
      if (data && !legacyComicOcr(book,data)) return data;
      if (pdf.hasNativeText?.(n)===false) return null;
      return nativeText(await pdf.getPage(n),bookOcr(book.language));
    },signal,n=>status('Checking page '+n+'…'));
    if (signal.aborted) return;
    rangeBusy(false);
    const skipped = plan.skipped ? ' Skipped '+plan.skipped+' pages or sections. Scan missing pages or select shorter passages.' : '';
    status(plan.requests+' new requests · '+number.format(plan.characters)+' characters. MyMemory limits apply.'+skipped);
    show('#range-export',plan.pages.some(page=>page.items.length));
    $('#range-export').onclick=()=>download(new Blob([bilingualText(plan)],{type:'text/plain;charset=utf-8'}),'Book-Worm-'+from+'-'+to+'-'+target+'.txt');
    if (!plan.requests) return;
    if (!navigator.onLine || target === translationSource(book.language)) {
      status('Connect to the internet and choose a different target language to prepare new translations.'+skipped);
      return;
    }
    show('#range-send');
    $('#range-send').onclick=async () => {
      if (signal.aborted || !navigator.onLine || job!==controller) return;
      rangeBusy(true);
      try {
        await runRange(plan,book,target,signal,(n,i)=>status('Page '+n+' · Request '+i+' of '+plan.requests));
        status('Saved for offline reading. Choose Bilingual or Translation to read.'+skipped);
        if (!signal.aborted) {
          if (minimized) {
            toast('Translations saved. Open Settings to view or export.');
            void renderPageTranslation().catch(error=>toast(errorText(error)));
          } else {
            state.view='both';
            renderView();
          }
        }
      } catch (error) {
        status(error.message+' Check the range again to resume.');
      } finally {
        if (!signal.aborted) rangeBusy(false);
      }
    };
  } catch (error) {
    if (!signal.aborted) {
      rangeBusy(false);
      status(error.message);
    }
  }
});

const aiProvider = $('meta[name="private-ai"]')?.content;
if (aiProvider) {
  const {previewCrop,askPrivateAI}=await import('./private-ai.mjs');
  show('#ai-word');
  show('#ai-region');
  const preview=$('#ai-preview');
  let payload, request;
  async function reviewAI(region) {
    const source=translationSource(state.book.language),target=state.target;
    if (source===target) return toast('Choose a different translation language first.');
    show('#ai-preview',Boolean(region));
    show('#ai-text',!region);
    payload={source,target};
    if (region) {
      if(state.studyTiles){
        const pg=await state.pdf.getPage(state.page),base=pg.getViewport({scale:1});
        const scale=Math.min(3,1000/Math.max(base.width*region.w,base.height*region.h));
        const vp=pg.getViewport({scale});
        preview.width=Math.max(1,Math.ceil(vp.width*region.w));preview.height=Math.max(1,Math.ceil(vp.height*region.h));
        await pg.render({canvasContext:preview.getContext('2d'),viewport:vp,transform:[1,0,0,1,-vp.width*region.x,-vp.height*region.y]}).promise;
      }else previewCrop(preview,sheet.querySelector('canvas'),region);
      payload.image=preview.toDataURL('image/jpeg',.86).split(',')[1];
    } else {
      payload.text=state.selected.original;
      set('#ai-text',payload.text);
    }
    set('#ai-send','Send to '+aiProvider+' · '+targetNames[target]);
    $('#ai-send').disabled=false;
    set('#ai-result','Review the selection. This request may incur a charge.');
    dialog('#ai-dialog');
  }
  on('#ai-word','click',()=>reviewAI());
  on('#ai-region','click',()=>{
    $('#select-ocr').click();
    regionAI=reviewAI;
  });
  on('#ai-dialog','close',()=>{
    request?.abort();
    request=payload=null;
    preview.width=preview.height=0;
    set('#ai-text','');
    set('#ai-result','');
  });
  on('#ai-send','click',async ()=>{
    const current=request=new AbortController();
    $('#ai-send').disabled=true;
    set('#ai-result','Translating…');
    try {
      const {result,calls,limit,tokens}=await askPrivateAI(payload,current.signal);
      if(request===current) set('#ai-result',result+'\n\n'+calls+' / '+limit+' requests today · '+tokens+' tokens');
    } catch (error) {
      if(request===current) {
        set('#ai-result',error.message);
        $('#ai-send').disabled=false;
      }
    }
  });
}
