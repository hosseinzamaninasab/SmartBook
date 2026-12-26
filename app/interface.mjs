// Only static reader controls are translated. Never modify user content or book text.
import {languageOrder,localeTag} from "./languages.mjs";
import {extraLocales} from "./interface-locales.mjs";
const labels = {
  "#settings-subtitle":["Personnalisez Book Worm.", "خصّص Book Worm."],
  "#settings-nav-general":["Général", "عام"],
  "#settings-general-title":["Général", "عام"],
  "#settings-nav-appearance":["Apparence", "المظهر"],
  "#settings-appearance-title":["Apparence", "المظهر"],
  "#settings-nav-reading":["Lecture", "القراءة"],
  "#settings-reading-title":["Lecture", "القراءة"],
  "#settings-nav-translation":["Traduction et OCR", "الترجمة والتعرّف"],
  "#settings-translation-title":["Traduction et OCR", "الترجمة والتعرّف"],
  "#settings-nav-offline":["Hors ligne et données", "دون اتصال والبيانات"],
  "#settings-offline-title":["Hors ligne et données", "دون اتصال والبيانات"],
  "#settings-general-help":["Choisissez la langue des commandes du lecteur.", "اختر لغة عناصر التحكم في القارئ."],
  "#settings-language-label":["Langue de l’interface", "لغة الواجهة"],
  "#settings-appearance-help":["Choisissez une palette et un environnement clair ou sombre.", "اختر لوحة ألوان ووضعًا فاتحًا أو داكنًا."],
  "#appearance-mode-label":["Mode de couleur", "وضع الألوان"],
  "#appearance-system":["Système", "النظام"],
  "#appearance-light":["Clair", "فاتح"],
  "#appearance-dark":["Sombre", "داكن"],
  "#theme-palette-label":["Thèmes", "السمات"],
  "#palette-emerald":["Émeraude et or", "زمردي وذهبي"],
  "#palette-terracotta":["Terracotta", "طيني"],
  "#palette-neon":["Néon", "نيون"],
  "#palette-amber":["Orange ambré", "برتقالي كهرماني"],
  "#palette-ocean":["Océan nocturne", "محيط ليلي"],
  "#palette-plum":["Prune velours", "أرجواني مخملي"],
  "#appearance-note":["Les thèmes modifient l’interface, pas les couleurs des pages.", "تغيّر السمات الواجهة دون تغيير ألوان صفحات الكتاب."],
  "#settings-reading-help":["Ajustez la mise en page et la navigation de vos livres.", "اضبط تخطيط الكتب والتنقل بينها."],
  "#reading-view-label":["Vue d’étude", "عرض الدراسة"],
  "#focus-reader":["Mode concentration", "وضع التركيز"],
  "#no-book-reading":["Ouvrez un livre pour voir ses options de lecture.", "افتح كتابًا لعرض خيارات القراءة."],
  "#reading-direction-label":["Pages de droite à gauche", "الصفحات من اليمين إلى اليسار"],
  "#reading-direction-help":["Tournez les pages dans le sens du manga.", "اقلب الصفحات باتجاه قراءة المانغا."],
  "#settings-translation-help":["Gérez la reconnaissance de texte et la traduction en ligne.", "تحكّم في التعرّف على النص والترجمة عبر الإنترنت."],
  "#auto-ocr-label":["OCR automatique", "التعرّف التلقائي على النص"],
  "#auto-ocr-help":["Analysez automatiquement cette page et la suivante.", "امسح هذه الصفحة والتالية تلقائيًا."],
  "#online-label":["Traduction automatique en ligne", "الترجمة التلقائية عبر الإنترنت"],
  "#online-help":["Touchez le texte pour le traduire immédiatement avec MyMemory. Seul le texte sélectionné est envoyé.", "المس النص لترجمته فورًا عبر MyMemory. لا يُرسل إلا النص المحدد."],
  "#save-offline-label":["Enregistrer les traductions pour la lecture hors ligne","حفظ الترجمات للقراءة دون اتصال"],
  "#save-offline-help":["Les prochaines traductions sont enregistrées sur cet appareil. Désactivé par défaut ; les anciennes traductions restent disponibles.","تُحفظ الترجمات التالية تلقائيًا على هذا الجهاز. معطل افتراضيًا؛ تبقى الترجمات السابقة متاحة."],
  "#settings-offline-help":["Lisez partout et préservez votre bibliothèque.", "اقرأ في أي مكان واحمِ مكتبتك."],
  "#install":["Installer l’application", "تثبيت التطبيق"],
  "#install-guide":["Sur Android, utilisez le menu de Chrome. Sur iPhone ou iPad, dans Safari, touchez Partager puis Sur l’écran d’accueil.", "على أندرويد، استخدم قائمة Chrome. على آيفون أو آيباد، افتح Safari واختر مشاركة ثم إضافة إلى الشاشة الرئيسية."],
  "#settings-library":["Bibliothèque et sauvegardes", "المكتبة والنسخ الاحتياطية"],
  "#settings-guide-label":["Transférer les livres entre appareils", "نقل الكتب بين الأجهزة"],
  '#settings-nav-short-general':['Général','عام'],
  '#settings-nav-short-appearance':['Style','المظهر'],
  '#settings-nav-short-reading':['Lecture','قراءة'],
  '#settings-nav-short-translation':['Traduire','ترجمة'],
  '#settings-nav-short-offline':['Hors ligne','البيانات'],
  '#offline-translation-note':['Les traductions enregistrées sont disponibles hors ligne. Les nouvelles nécessitent Internet.','الترجمات المحفوظة متاحة دون اتصال. الترجمة الجديدة تحتاج إلى الإنترنت.'],
  'label[for="setup-target"]':['Traduire en','الترجمة إلى'],
  '#comic-title' :['Disposition de lecture','تخطيط القراءة'],
  '#comic-options':['Lecture de BD et manga','تخطيطات القصص المصورة'],
  '#comic-study':['Étude','دراسة'],
  '#comic-apply':['Appliquer','تطبيق'],
  '#comic-bookmarks-heading':['Pages favorites','الصفحات المرجعية'],
  '#import-layout-label':['Disposition de lecture','تخطيط القراءة'],
  '#welcome-title':['Votre bibliothèque','ابدأ مكتبتك'],
  '.welcome-card p':['Ouvrez un livre, un roman ou une BD. Touchez les mots pour les traduire et les enregistrer.','افتح كتابًا أو رواية أو قصة مصورة. اضغط على الكلمات لترجمتها وحفظها.'],
  '#start-import':['Importer un livre','استيراد كتاب'],
  '#shelf span':['Bibliothèque','المكتبة'],
  '#review span':['Réviser','مراجعة'],
  '#preferences h2':['Paramètres','الإعدادات'],
  '#library h2':['Bibliothèque','المكتبة'],
  '#import':['Importer','استيراد'],
  '#export':['Sauvegarde complète','نسخة احتياطية كاملة'],
  '#export-data':['Données d’étude','بيانات الدراسة'],
  '#import-language h2':['Langues du livre','لغات الكتاب'],
  'label[for="source-language"]':['Langue du livre','لغة الكتاب'],
  'label[for="import-target"]':['Traduire en','الترجمة إلى'],
  '#import-language .primary':['Ouvrir le livre','فتح الكتاب'],
  '#reading-mode [data-view="pdf"]':['Original','الأصل'],
  '#reading-mode [data-view="both"]':['Bilingue','ثنائي اللغة'],
  '#reading-mode [data-view="fa"]':['Traduction','الترجمة'],
  '#contents span':['Sommaire','الفهرس'],
  '#setup-translation':['Langue de traduction','لغة الترجمة'],
  '#translation-setup-title':['Paramètres de traduction','إعدادات الترجمة'],
  '#translation-setup p':['Touchez un mot, une phrase ou un paragraphe pour le traduire. Seul le texte sélectionné est envoyé à MyMemory. Modifiable dans les paramètres.','المس كلمة أو جملة أو فقرة لترجمتها. لا يُرسل إلى MyMemory إلا النص المحدد. يمكن تغيير ذلك في الإعدادات.'],
  '#import-privacy':['Touchez un mot, une phrase ou un paragraphe pour le traduire. Seul le texte sélectionné est envoyé à MyMemory. Modifiable dans les paramètres.','المس كلمة أو جملة أو فقرة لترجمتها. لا يُرسل إلى MyMemory إلا النص المحدد. يمكن تغيير ذلك في الإعدادات.'],
  '#translation-setup .primary':['Enregistrer la langue','حفظ اللغة'],
  '#setup-offline':['Annuler','إلغاء'],
  '[data-mode="word"]':['Mot','كلمة'],
  '[data-mode="sentence"]':['Phrase','جملة'],
  '[data-mode="paragraph"]':['Paragraphe','فقرة'],
  '#speak':['Écouter','استماع'],
  '#correct':['Modifier la traduction','تعديل الترجمة'],
  '#write-note':['Note','ملاحظة'],
  '#select-ocr':['Scanner une zone','مسح منطقة'],
  '#panel h2':['Étude','الدراسة'],
  '#range-all':['Livre entier','الكتاب بالكامل'],
  '#range-chapter':['Chapitre actuel','الفصل الحالي'],
  '#range-check':['Vérifier','تحقق'],
  '#range-hide':['Continuer à lire','متابعة القراءة'],
  '#range-stop':['Arrêter','إيقاف'],
  '#range-send':['Traduire en ligne et enregistrer','الترجمة عبر الإنترنت والحفظ'],
  '#range-export':['Exporter le texte bilingue','تصدير النص باللغتين'],
  '#range-dialog > p:not([id])':['Après confirmation, seul le texte non traduit est envoyé à MyMemory, sans images. Les résultats restent disponibles hors ligne. Gardez le lecteur ouvert.','بعد التأكيد يُرسل النص غير المترجم فقط إلى MyMemory دون صور، وتُحفظ النتائج للقراءة دون اتصال. أبق القارئ مفتوحًا.']
};
const controls=Object.entries({...Object.fromEntries(Object.keys(extraLocales).map(key=>[key,[]])),...labels}).map(([selector,translations])=>{
  const node=document.querySelector(selector);
  return [node,{en:node.textContent,fr:translations[0],ar:translations[1],...extraLocales[selector]}];
});
let uiLanguage='en';
const rtl=new Set(['fa','ar']);
const closeWords={en:'Close',fa:'بستن',de:'Schließen',ja:'閉じる',fr:'Fermer',ar:'إغلاق',ru:'Закрыть',ko:'닫기',zh:'关闭','zh-trad':'關閉'};
const categories={en:'Settings categories',fa:'دسته‌های تنظیمات',de:'Einstellungskategorien',ja:'設定のカテゴリ',fr:'Catégories des paramètres',ar:'فئات الإعدادات',ru:'Категории настроек',ko:'설정 카테고리',zh:'设置分类','zh-trad':'設定分類'};
export function setInterface(language) {
  if(!languageOrder.includes(language))language='en';
  uiLanguage=language;
  document.documentElement.lang=localeTag(language);
  document.documentElement.dir=rtl.has(language)?'rtl':'ltr';
  for(const [node,values] of controls) {
    node.textContent=values[language]||values.en;
    if(node.hasAttribute('lang')) node.lang=localeTag(language);
    if(node.hasAttribute('dir')) node.dir='auto';
  }
  document.querySelector('#interface-language').value=language;
  const title=document.querySelector('#preferences h2').textContent;
  document.querySelector('#settings').setAttribute('aria-label',title);
  document.querySelector('#settings').title=title;
  for(const btn of document.querySelectorAll('[data-close]'))btn.setAttribute('aria-label',closeWords[language]);
  document.querySelector('.settings-nav').setAttribute('aria-label',categories[language]);
  for(const btn of document.querySelectorAll('[data-settings-page]'))btn.setAttribute('aria-label',btn.querySelector('.settings-nav-label-full').textContent);
  for(const selector of ['#focus-reader','#contents']) {
    const el=document.querySelector(selector),label=el.textContent.replace('☰','').trim();
    el.setAttribute('aria-label',label);el.title=label;
  }
}
const dynamic={
  range:['Prepare translations for offline reading','آماده‌سازی ترجمه برای مطالعه آفلاین','Übersetzungen fürs Offline-Lesen vorbereiten','オフライン読書用に翻訳を準備','Préparer les traductions hors ligne','إعداد الترجمات للقراءة دون اتصال','Подготовить переводы для чтения офлайн','오프라인 읽기용 번역 준비','准备离线阅读译文','準備離線閱讀譯文'],
  progress:['Translation progress','پیشرفت ترجمه','Übersetzungsfortschritt','翻訳の進捗','Progression de la traduction','تقدم الترجمة','Ход перевода','번역 진행률','翻译进度','翻譯進度'],
  secure:['Open the app over HTTPS or localhost for offline access.','برای استفاده آفلاین، برنامه را با HTTPS یا localhost باز کنید.','Öffne die App über HTTPS oder localhost.','オフライン利用にはHTTPSまたはlocalhostで開いてください。','Ouvrez via HTTPS ou localhost.','افتح التطبيق عبر HTTPS أو localhost.','Откройте через HTTPS или localhost.','HTTPS 또는 localhost로 여세요.','通过 HTTPS 或 localhost 打开应用。','透過 HTTPS 或 localhost 開啟應用程式。'],
  ready:['Ready for offline reading.','آماده مطالعه آفلاین.','Bereit zum Offline-Lesen.','オフライン読書の準備完了。','Prêt pour la lecture hors ligne.','جاهز للقراءة دون اتصال.','Готово для чтения офлайн.','오프라인 읽기 준비 완료.','已可离线阅读。','已可離線閱讀。'],
  failed:['Offline setup failed. Reload while online.','آماده‌سازی آفلاین ناموفق بود. با اینترنت دوباره بارگذاری کنید.','Offline-Einrichtung fehlgeschlagen. Lade online neu.','オフライン設定に失敗しました。オンラインで再読み込みしてください。','La configuration hors ligne a échoué. Rechargez en ligne.','تعذّر الإعداد دون اتصال. أعد التحميل عند الاتصال.','Не удалось настроить офлайн. Перезагрузите онлайн.','오프라인 설정 실패. 연결 후 새로고침하세요.','离线设置失败，请联网重新加载。','離線設定失敗，請連線重新載入。'],
  requested:['Installation requested.','درخواست نصب ثبت شد.','Installation angefordert.','インストールを要求しました。','Installation demandée.','تم طلب التثبيت.','Установка запрошена.','설치를 요청했습니다.','已请求安装。','已要求安裝。'],
  installed:['App installed.','برنامه نصب شد.','App installiert.','アプリをインストールしました。','Application installée.','تم تثبيت التطبيق.','Приложение установлено.','앱이 설치되었습니다.','应用已安装。','應用程式已安裝。']
};
export function uiMessage(key){const row=dynamic[key];return row?.[languageOrder.indexOf(uiLanguage)]||row?.[0]||'';}
export function rangeLabel(active) {
  document.querySelector('#range-open').textContent=uiMessage(active?'progress':'range');
}
export function settingsStatus(key){return uiMessage(key);}
export function readingProgress(read,total) {
  const count=new Intl.NumberFormat(localeTag(uiLanguage));
  const a=count.format(read),b=count.format(total);
  const messages={en:a+' of '+b+' pages read',fa:a+' از '+b+' صفحه مطالعه شده',de:a+' von '+b+' Seiten gelesen',ja:b+'ページ中'+a+'ページ読了',fr:a+' / '+b+' pages lues',ar:a+' من '+b+' صفحات مقروءة',ru:a+' из '+b+' страниц прочитано',ko:b+'페이지 중 '+a+'페이지 읽음',zh:'已读 '+a+' / '+b+' 页','zh-trad':'已讀 '+a+' / '+b+' 頁'};
  return messages[uiLanguage]||messages.en;
}
