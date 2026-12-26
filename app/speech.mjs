import {bookLanguage} from './languages.mjs';

const locales = {fa:'fa-IR',fr:'fr-FR',ar:'ar-SA',de:'de-DE', en:'en-US', ja:'ja-JP', ru:'ru-RU',ko:'ko-KR',zh:'zh-CN'};
export function selectVoice(voices, language) {
  const code = bookLanguage(language);
  const local = voices.filter(v => v.localService && v.lang?.toLowerCase().split(/[-_]/)[0] === code);
  return local.find(v => v.default) || local.find(v => v.lang === locales[code]) || local[0];
}

export function createSpeaker(host) {
  const engine = host.speechSynthesis;
  let active;
  function stop() {
    if (!active) return;
    const old = active;
    active = null;
    engine.cancel();
    old.status('');
  }
  engine?.getVoices?.(); // Start loading voices before the first gesture.
  return {stop, play(text, language, status) {
    stop();
    if (!engine || !host.SpeechSynthesisUtterance || !text?.trim()) {
      status('Speech is unavailable in this browser.');
      return;
    }
    const code = bookLanguage(language);
    const failed = 'Playback failed. Install a voice for the book language in your device settings and try again.';
    try {
      // Stay inside the tap event on iOS, even if getVoices() is still empty.
      const utterance = new host.SpeechSynthesisUtterance(text.trim());
      const voice = selectVoice(engine.getVoices(), code);
      utterance.lang = voice?.lang || locales[code];
      if (voice) utterance.voice = voice;
      const job = active = {utterance,status};
      const finish = message => {
        if (active !== job) return;
        active = null;
        status(message);
      };
      utterance.onend = () => finish('');
      utterance.onerror = event => finish(['canceled','interrupted'].includes(event.error) ? '' : failed);
      status('Playing…');
      if (engine.paused) engine.resume();
      engine.speak(utterance);
    } catch {
      active = null;
      status(failed);
    }
  }};
}
