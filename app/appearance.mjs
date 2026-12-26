// Global reader appearance; never modifies a document's own rendering.
export const palettes=Object.freeze(['emerald','terracotta','neon','amber','ocean','plum']);
export const colorModes=Object.freeze(['system','light','dark']);
export function appearanceSettings(value, legacyDark) {
  return {
    palette:palettes.includes(value?.palette)?value.palette:'emerald',
    mode:colorModes.includes(value?.mode)?value.mode:
      typeof legacyDark==='boolean'?(legacyDark?'dark':'light'):'system',
  };
}
export function darkAppearance(settings,systemDark=false) {
  return settings.mode==='dark'||(settings.mode==='system'&&systemDark);
}
export function applyAppearance(value,systemDark=false) {
  const settings=appearanceSettings(value);
  const root=document.documentElement;
  root.dataset.palette=settings.palette;
  root.classList.toggle('dark',darkAppearance(settings,systemDark));
  document.querySelector('#appearance-mode').value=settings.mode;
  for(const button of document.querySelectorAll('.theme-card[data-palette]')) {
    button.setAttribute('aria-pressed',String(button.dataset.palette===settings.palette));
  }
  // Match Android/iOS browser chrome without changing original book imagery.
  const color=getComputedStyle(root).getPropertyValue('--paper').trim();
  if(color) document.querySelector('meta[name=theme-color]')?.setAttribute('content',color);
  return settings;
}
