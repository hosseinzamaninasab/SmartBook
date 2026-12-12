// General German interface and study vocabulary. No book excerpts.
const terms = new Map([
  ['Wortschatz', ['واژگان؛ دایرهٔ لغات', 'der Wortschatz', 'die Wortschätze']],
  ['Seite', ['صفحه', 'die Seite', 'die Seiten']],
  ['Seiten', ['صفحات', 'die Seite', 'die Seiten']],
  ['Übung', ['تمرین', 'die Übung', 'die Übungen']],
  ['Übungen', ['تمرین‌ها', 'die Übung', 'die Übungen']],
  ['Lösung', ['پاسخ؛ راه‌حل', 'die Lösung', 'die Lösungen']],
  ['Lösungen', ['پاسخ‌ها؛ راه‌حل‌ها', 'die Lösung', 'die Lösungen']],
  ['Aufgabe', ['تمرین؛ تکلیف', 'die Aufgabe', 'die Aufgaben']],
  ['Aufgaben', ['تمرین‌ها؛ تکلیف‌ها', 'die Aufgabe', 'die Aufgaben']],
  ['Beispiel', ['مثال؛ نمونه', 'das Beispiel', 'die Beispiele']],
  ['Beispiele', ['مثال‌ها؛ نمونه‌ها', 'das Beispiel', 'die Beispiele']],
  ['Absatz', ['بند؛ پاراگراف', 'der Absatz', 'die Absätze']],
  ['Satz', ['جمله', 'der Satz', 'die Sätze']],
  ['Sätze', ['جمله‌ها', 'der Satz', 'die Sätze']],
  ['Frage', ['پرسش', 'die Frage', 'die Fragen']],
  ['Fragen', ['پرسش‌ها', 'die Frage', 'die Fragen']],
  ['Antwort', ['پاسخ', 'die Antwort', 'die Antworten']],
  ['Inhaltsverzeichnis', ['فهرست مطالب', 'das Inhaltsverzeichnis', 'die Inhaltsverzeichnisse']],
  ['Kapitel', ['فصل', 'das Kapitel', 'die Kapitel']],
  ['Infobox', ['کادر اطلاعات', 'die Infobox', 'die Infoboxen']],
  ['Tabelle', ['جدول', 'die Tabelle', 'die Tabellen']],
  ['Studium', ['تحصیل دانشگاهی', 'das Studium', 'die Studien']],
  ['Ausbildung', ['آموزش؛ دورهٔ آموزش شغلی', 'die Ausbildung', 'die Ausbildungen']],
  ['Bildung', ['آموزش؛ تعلیم‌وتربیت', 'die Bildung']],
  ['Forschung', ['پژوهش', 'die Forschung', 'die Forschungen']],
  ['Schule', ['مدرسه', 'die Schule', 'die Schulen']],
  ['Schulen', ['مدرسه‌ها', 'die Schule', 'die Schulen']],
  ['Schulsystem', ['نظام آموزشی مدارس', 'das Schulsystem', 'die Schulsysteme']],
  ['Bildungssystem', ['نظام آموزشی', 'das Bildungssystem', 'die Bildungssysteme']],
  ['Unterricht', ['درس؛ تدریس', 'der Unterricht']],
  ['Fachhochschule', ['دانشگاه علوم کاربردی', 'die Fachhochschule', 'die Fachhochschulen']],
  ['Hochschule', ['مؤسسهٔ آموزش عالی', 'die Hochschule', 'die Hochschulen']],
  ['Studienmöglichkeiten', ['مسیرها یا گزینه‌های تحصیل دانشگاهی', 'die Studienmöglichkeit', 'die Studienmöglichkeiten']]
]);

export function glossary(word) {
  const clean = word.normalize('NFC').replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu,'');
  const value = terms.get(clean) || (clean.length > 1 && clean === clean.toLocaleUpperCase('de')
    ? terms.get(clean[0] + clean.slice(1).toLocaleLowerCase('de')) : undefined);
  if (!value) return;
  const [meaning, lemma, plural] = value;
  return {meaning,lemma,plural};
}
