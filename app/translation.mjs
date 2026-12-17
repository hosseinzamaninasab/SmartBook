import {usableTranslation} from './translation-quality.mjs';
import {bookLanguage, joinTokens, translationId} from './languages.mjs';
import {get} from './storage.mjs';
import {glossary} from './glossary.mjs';

export const join = tokens => tokens.join(' ').replace(/(?<=\p{L})-\s+(?=[a-zäöüß])/gu, '');
const abbreviation = /^(?:z|B|bzw|usw|ca|etw|jdn|jdm|Nr|\d+)\.$/i;
const entry = (value, label, original) => ({
  original, label, ...(typeof value === 'string' ? {meaning: value} : value)
});

export function segments(words, language = 'de') {
  if (language !== 'de' && typeof Intl.Segmenter === 'function') {
    const tokens = words.map(word => word[0]);
    const text = joinTokens(tokens, language);
    let cursor = 0, offset = 0;
    return Array.from(new Intl.Segmenter(language, {granularity: 'sentence'}).segment(text), part => {
      const indices = [];
      while (cursor < tokens.length && offset < part.index + part.segment.length) {
        indices.push(cursor);
        offset += tokens[cursor++].length + (language === 'ja' ? 0 : 1);
      }
      return indices;
    }).filter(indices => indices.length);
  }
  const groups = [];
  let current = [];
  words.forEach(([token], index) => {
    current.push(index);
    if (/[.!?。！？][」』»“”"]?$/.test(token) && !abbreviation.test(token)) {
      groups.push(current);
      current = [];
    }
  });
  if (current.length) groups.push(current);
  return groups;
}

export function unitFor(groups, page, index, language = 'de') {
  const group = groups[index];
  const words = group.words.map(word => word[0]);
  const ids = segments(group.words, language);
  const connect = tokens => language === 'de' ? join(tokens) : joinTokens(tokens, language);
  const content = group => group ? connect(group.words.map(word => word[0])) : '';
  return {ids, unit: {page, kind: group.kind, before: content(groups[index - 1]),
    after: content(groups[index + 1]), sentences: ids.map(set => connect(set.map(i => words[i]))), words,
    ...(language !== 'de' && {language})}};
}

async function digest(value) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(value)));
  return Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('');
}

export async function selection(groups, page, g, w, requestedMode, language = 'de') {
  const {unit, ids} = unitFor(groups, page, g, language);
  const si = ids.findIndex(indices => indices.includes(w));
  const mode = ['cell', 'exercise'].includes(requestedMode) ? 'paragraph' : requestedMode;
  const paragraph = language === 'de' ? join(unit.words) : joinTokens(unit.words, language);
  const original = {word: unit.words[w], sentence: unit.sentences[si], paragraph}[mode];
  const batch = await digest(unit);
  const identity = mode === 'word' ? w : mode === 'sentence' ? si : 0;
  return {unit, si, w, g, mode, requestedMode, original, paragraph, batch,
    id: batch + ':' + mode + ':' + identity,
    indices: mode === 'word' ? [w] : mode === 'sentence' ? ids[si] : unit.words.map((_, i) => i)};
}

function prepared(book, selected) {
  const {unit, mode, si, g, w, original, paragraph, requestedMode} = selected;
  if (requestedMode === 'cell' && unit.kind !== 'cell') return;
  const hint = Object.hasOwn(book.instructions, paragraph) && book.instructions[paragraph];
  if (requestedMode === 'exercise' && !hint) return;
  const starter = unit.page === 8 && book.starter[g];
  if (starter?.text === paragraph) {
    let value;
    if (mode === 'word') {
      const term = original.replace(/^[.,:;!?„“]+|[.,:;!?„“]+$/g, '').toLowerCase();
      value = starter.occurrences?.[w] || (starter.words && Object.hasOwn(starter.words, term) && starter.words[term]);
    }
    if (mode === 'sentence') value = starter.sentences?.[si];
    if (mode === 'paragraph') value = starter.sentences?.join(' ');
    if (value) return entry(value, 'ترجمهٔ آماده', original);
  }
  if (hint && mode !== 'word') {
    const value = mode === 'paragraph' ? hint.paragraph : hint.sentences?.[si];
    if (value) return entry(value, 'دستور تمرین', original);
  }
  const cell = Object.hasOwn(book.cells, paragraph) && book.cells[paragraph];
  if (cell?.meaning && (mode === 'paragraph' || mode === 'sentence' && unit.sentences.length === 1 ||
      mode === 'word' && cell.phrase)) {
    return entry(cell, mode === 'word' ? 'عبارت در بافت' : 'ترجمهٔ آماده', mode === 'word' ? paragraph : original);
  }
}

export function referenceKey(text) {
  return text.normalize('NFC').replace(/[„“»«]/g, '"').replace(/\s+/g, ' ').trim();
}

function reference(book, {paragraph, mode, unit, original}) {
  const key = referenceKey(paragraph);
  const value = Object.hasOwn(book.references, key) && book.references[key];
  if (!value?.meaning || !value.verified || unit.page !== value.page) return;
  if (mode === 'paragraph' || mode === 'sentence' && unit.sentences.length === 1 || mode === 'word' && value.phrase) {
    return entry(value, 'مرجع فارسی تطبیق‌یافته', mode === 'word' ? paragraph : original);
  }
}

function referencedWord(book, selected) {
  const match = book.references[referenceKey(selected.paragraph)];
  if (!match?.verified || match.page !== selected.unit.page || match.referenceEntry == null) return;
  const word = selected.original.normalize('NFC').replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu,'');
  for (const value of Object.values(book.references)) {
    if (!value?.verified || !value.phrase || value.page !== match.page ||
        value.referenceEntry !== match.referenceEntry || !value.meaning) continue;
    const forms = [value.lemma,value.plural].flatMap(form => typeof form === 'string' ? form.split(' / ') : [])
      .map(form => form.trim().replace(/^(?:der|die|das) /,''));
    if (forms.includes(word)) return entry(value, 'واژه در مثالِ مرجع', selected.original);
  }
}

function sentenceContext(book, selected, batch) {
  const sentence = {...selected, mode:'sentence', requestedMode:'sentence',
    original:selected.unit.sentences[selected.si]};
  const cached = batch?.result?.sentences?.[selected.si];
  const exact = prepared(book,sentence) || (usableTranslation(cached, sentence.original, 'fa') && entry(cached,'')) || reference(book,sentence);
  if (exact?.meaning) return {label:'ترجمهٔ جملهٔ انتخاب‌شده',meaning:exact.meaning};
  const paragraph = {...selected, mode:'paragraph', requestedMode:'paragraph',original:selected.paragraph};
  const block = prepared(book,paragraph) || (usableTranslation(batch?.result?.paragraph, paragraph.original, 'fa') && entry(batch.result.paragraph,'')) ||
    reference(book,paragraph);
  if (block?.meaning) return {label:'ترجمهٔ بند یا سلول',meaning:block.meaning};
}

export async function lookup(book, selected, stored, target = 'fa') {
  const {id, mode, original, batch, w, si, requestedMode, unit, paragraph} = selected;
  if (requestedMode === 'cell' && unit.kind !== 'cell') return {original, label: 'سلول جدول', missing: true,
    message: 'در این حالت روی متن یک سلول جدول بزنید.'};
  if (requestedMode === 'exercise' && !Object.hasOwn(book.instructions, paragraph)) return {
    original, label: 'دستور تمرین', missing: true, message: 'برای این بخش دستور تمرینِ تأییدشده‌ای در دسترس نیست.'
  };
  const correctionId = translationId(id, target);
  const batchId = translationId(batch, target);
  const correction = stored ? stored.corrections.get(correctionId) : await get('corrections', [book.key, correctionId]);
  if (correction) return entry(correction, 'اصلاح شخصی', original);
  const ready = target === 'fa' && prepared(book, selected);
  if (ready) return ready;
  const cached = stored ? stored.batches.get(batchId) : await get('batches', [book.key, batchId]);
  const value = {word: cached?.result?.words?.[w], sentence: cached?.result?.sentences?.[si],
    paragraph: cached?.result?.paragraph}[mode];
  if (usableTranslation(value, original, target)) return entry(value, 'ترجمهٔ ذخیره‌شده', original);
  if (target === bookLanguage(book.language)) return {original, label:'متن اصلی', missing:true,
    message:'زبان مبدأ و مقصد یکسان‌اند. برای ترجمه زبان دیگری انتخاب کنید.'};
  const verified = target === 'fa' && reference(book, selected);
  if (verified) return verified;
  if (mode === 'word' && target === 'fa') {
    const contextual = referencedWord(book,selected);
    if (contextual) return contextual;
    const context = sentenceContext(book,selected,cached);
    const general = bookLanguage(book.language) === 'de' && glossary(original);
    if (general) return {...entry(general,'واژه‌نامهٔ آفلاین',original),context};
    if (context) return {original,context,label:'معنیِ جمله یا عبارت',missing:true,
      message:'برای خود این واژه مدخل جداگانه‌ای ذخیره نشده است.'};
  }
  return {original, label:'ترجمه در دسترس نیست', missing:true,
    message:'برای این انتخاب ترجمه‌ای ذخیره نشده است. می‌توانید ترجمهٔ شخصی وارد کنید.'};
}

export async function pageTranslations(book, data) {
  if (!data) return [];
  const {all} = await import('./storage.mjs');
  const [corrections, batches] = await Promise.all(['corrections','batches'].map(name => all(name, book.key)));
  const stored = {corrections: new Map(corrections.map(x => [x.id, x])), batches: new Map(batches.map(x => [x.id, x]))};
  return Promise.all(data.groups.map(async (group, g) => {
    const picked = await selection(data.groups, data.page, g, 0, 'paragraph', bookLanguage(book.language));
    const result = await lookup(book, picked, stored);
    return {...result, kind: group.kind, y: group.words[0][2], x: group.words[0][1]};
  }));
}
