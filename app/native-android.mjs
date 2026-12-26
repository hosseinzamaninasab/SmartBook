import {bookLanguage} from './languages.mjs';

export const exportChunkBytes = 256 * 1024;

export function isAndroidNative(host = globalThis) {
  return host.Capacitor?.isNativePlatform?.() === true && host.Capacitor?.getPlatform?.() === 'android';
}

export function androidPlugin(host = globalThis) {
  return isAndroidNative(host) ? host.Capacitor?.Plugins?.BookWormNative : undefined;
}

export function encodeChunk(bytes) {
  let binary = '';
  for (let start=0;start<bytes.length;start+=8192) {
    binary += String.fromCharCode(...bytes.subarray(start,start+8192));
  }
  return btoa(binary);
}

export function exportMime(blob, filename) {
  if (filename.toLowerCase().endsWith('.csv')) return 'text/csv';
  if (filename.toLowerCase().endsWith('.txt')) return 'text/plain';
  return 'application/octet-stream';
}

/**
 * Native app only: stage a bounded number of bytes per bridge message and then
 * let the user choose a destination via Android's Storage Access Framework.
 * Never sends the file to a server and never requests all-files storage access.
 */
export async function saveAndroidExport(blob, filename, plugin = androidPlugin(), progress = () => {}) {
  if (!plugin) throw Error('Android export is unavailable in this build.');
  const {token} = await plugin.beginExport({filename, mimeType:exportMime(blob,filename), size:blob.size});
  try {
    for (let offset=0;offset<blob.size;offset+=exportChunkBytes) {
      const bytes=new Uint8Array(await blob.slice(offset,offset+exportChunkBytes).arrayBuffer());
      const {written}=await plugin.appendExport({token,offset,base64:encodeChunk(bytes)});
      if (written!==offset+bytes.length) throw Error('The staged export did not match its original bytes.');
      progress(written,blob.size);
    }
    const answer=await plugin.finishExport({token});
    return answer.saved===true;
  } catch(error) {
    await plugin.cancelExport({token}).catch(()=>{});
    throw error;
  }
}

const speechLocales={fa:'fa-IR',fr:'fr-FR',ar:'ar-SA',de:'de-DE',en:'en-US',ja:'ja-JP',ru:'ru-RU',ko:'ko-KR',zh:'zh-CN','zh-trad':'zh-TW'};
export function androidSpeechLocale(language) {
  return speechLocales[language] || speechLocales[bookLanguage(language)] || 'en-US';
}

export function createAndroidSpeaker(plugin = androidPlugin()) {
  let serial=0, active=null;
  function stop() {
    serial++;
    if(active) { active(''); active=null; }
    if(plugin) void plugin.stopSpeech().catch(()=>{});
  }
  return {stop, play(text, language, status) {
    if(active)active('');
    const ticket=++serial;
    active=status;
    if(!plugin || !text?.trim()){ active=null; status('Android speech is unavailable.');return; }
    status('Playing…');
    void plugin.stopSpeech().then(()=>{
      if(ticket!==serial)return;
      return plugin.speak({text:text.trim(),language:androidSpeechLocale(language)});
    }).then(()=>{
      if(ticket===serial){active=null;status('');}
    }).catch(error=>{
      if(ticket===serial){active=null;status(error?.message || 'Android speech playback failed.');}
    });
  }};
}
