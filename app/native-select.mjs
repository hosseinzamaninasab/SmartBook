/** Android's platform select popup ignores the reader palette. Use a single,
 * accessible, themed dialog for each single-choice select, keeping the real
 * control (value, labels and existing change handlers) as the source of truth. */
export function installThemedSelects(doc=document){
  const dialog=doc.createElement('dialog');
  dialog.id='native-select-menu';
  const heading=doc.createElement('header');
  heading.className='dialog-head';
  const title=doc.createElement('h2');title.id='native-select-title';
  const close=doc.createElement('button');close.type='button';close.textContent='×';close.dataset.close='';
  heading.append(title,close);dialog.append(heading);
  const items=doc.createElement('div');items.className='native-select-items';
  dialog.append(items);dialog.setAttribute('aria-labelledby',title.id);
  doc.body.append(dialog);
  let select=null;
  const closeWords={en:'Close',fa:'بستن',de:'Schließen',ja:'閉じる',fr:'Fermer',ar:'إغلاق',ru:'Закрыть',ko:'닫기',zh:'关闭'};
  function open(el){
    if(dialog.open||el.disabled||el.multiple||el.size>1)return;
    select=el;items.replaceChildren();
    const label=el.getAttribute('aria-label')||el.labels?.[0]?.textContent?.trim().replace(el.textContent.trim(),'')||el.title||el.selectedOptions[0]?.textContent||'';
    title.textContent=label.trim()||el.selectedOptions[0]?.textContent||'';
    close.setAttribute('aria-label',closeWords[doc.documentElement.lang.split('-')[0]]||'Close');
    for(const option of el.options){
      if(option.hidden)continue;
      const button=doc.createElement('button');button.type='button';button.className='native-select-option';
      button.disabled=option.disabled||option.parentElement?.disabled===true;
      const label=doc.createElement('span');label.textContent=option.textContent;label.dir='auto';
      const mark=doc.createElement('span');mark.className='native-select-check';mark.setAttribute('aria-hidden','true');mark.textContent=option.selected?'✓':'';
      button.append(label,mark);
      button.setAttribute('aria-pressed',String(option.selected));
      button.addEventListener('click',()=>{
        const changed=el.selectedIndex!==option.index;
        el.selectedIndex=option.index;
        dialog.close();
        if(changed){
          el.dispatchEvent(new Event('input',{bubbles:true}));
          el.dispatchEvent(new Event('change',{bubbles:true}));
        }
      });
      items.append(button);
    }
    dialog.showModal();
    const selected=items.querySelector('[aria-pressed=true]:not(:disabled)');
    selected?.focus({preventScroll:true});selected?.scrollIntoView({block:'nearest'});
  }
  doc.addEventListener('pointerdown',event=>{
    const el=event.target.closest?.('select');
    if(!el||el.disabled||el.multiple||el.size>1)return;
    event.preventDefault();
    open(el);
  },true);
  doc.addEventListener('click',event=>{
    const el=event.target.closest?.('select');
    if(!el||el.disabled||el.multiple||el.size>1)return;
    event.preventDefault();open(el);
  },true);
  doc.addEventListener('keydown',event=>{
    const el=event.target.closest?.('select');
    if(!el||el.disabled||el.multiple||el.size>1||!['Enter',' ','ArrowDown','ArrowUp'].includes(event.key))return;
    if(event.ctrlKey||event.metaKey)return;
    event.preventDefault();open(el);
  },true);
  close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
  dialog.addEventListener('close',()=>{if(!dialog.open){select?.focus({preventScroll:true});select=null;}});
  return dialog;
}
