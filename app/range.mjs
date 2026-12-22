import {bookLanguage} from './languages.mjs';
import {selection, lookup} from './translation.mjs';
import {requestParts, translateAndCache} from './online.mjs';

export function chapterRange(book, page) {
  const starts = book.toc.map(([n]) => n).filter(n => n > 0 && n <= book.pages);
  return [Math.max(1,...starts.filter(n=>n<=page)), Math.min(book.pages+1,...starts.filter(n=>n>page))-1];
}

// Inspect locally first. Never send text from a page that was not in the preview.
export async function inspectRange(book, target, from, to, load, signal, progress) {
  if (![from,to].every(Number.isInteger) || from<1 || from>to || to>book.pages) throw Error('Check the page range.');
  const plan = {pages:[],requests:0,characters:0,skipped:0};
  for (let n=from;n<=to;n++) {
    signal.throwIfAborted();
    progress(n);
    const data = await load(n);
    const page = {n,items:[]};
    plan.pages.push(page);
    if (!data?.groups.length) { plan.skipped++; continue; }
    for (const [g,group] of data.groups.entries()) {
      signal.throwIfAborted();
      if (!group.words.length) continue;
      const pick = await selection(data.groups,n,g,0,'paragraph',bookLanguage(book.language));
      const {meaning} = await lookup(book,pick,undefined,target);
      const item = {pick:{mode:pick.mode,original:pick.original,batch:pick.batch},meaning,count:0};
      page.items.push(item);
      if (meaning || !/\p{L}/u.test(pick.original)) continue;
      try {
        item.count = requestParts(pick,book.language).filter(s=>/\p{L}/u.test(s)).length;
        plan.requests += item.count;
        plan.characters += Array.from(pick.original).length;
      } catch { plan.skipped++; }
    }
  }
  return plan;
}

export async function runRange(plan,book,target,signal,progress,translate=translateAndCache) {
  let done = 0;
  for (const {n,items} of plan.pages) {
    for (const item of items) {
      signal.throwIfAborted();
      if (!item.count || item.meaning) continue;
      const answer = await translate(book,item.pick,target,signal,i=>progress(n,done+i));
      item.meaning = answer.meaning;
      done += item.count;
    }
  }
}

export function bilingualText(plan) {
  return plan.pages.map(({n,items})=>{
    const lines=items.map(({pick,meaning})=>pick.original+'\n'+(meaning || '[Translation unavailable]'));
    return ['Page '+n,...(lines.length?lines:['[No recognized text]'])].join('\n\n');
  }).join('\n\n\n');
}
