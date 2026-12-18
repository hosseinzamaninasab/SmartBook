import {bookLanguage} from './languages.mjs';

const locales = {de:'de-DE', en:'en-US', ja:'ja-JP', ru:'ru-RU'};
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
      status('تلفظ در این مرورگر در دسترس نیست.');
      return;
    }
    const code = bookLanguage(language);
    const failed = 'پخش نشد. در تنظیمات گفتار دستگاه، صدای زبان کتاب را نصب کنید و دوباره بزنید.';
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
      status('در حال پخش…');
      if (engine.paused) engine.resume();
      engine.speak(utterance);
    } catch {
      active = null;
      status(failed);
    }
  }};
}
