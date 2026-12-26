// Only static reader controls are translated. Never modify user content or book text.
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
  "#online-label":["Traduction avec MyMemory", "الترجمة بواسطة MyMemory"],
  "#online-help":["Le texte sélectionné est envoyé uniquement si la traduction en ligne est activée.", "يُرسل النص المحدد فقط عند تفعيل الترجمة عبر الإنترنت."],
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
  '#translation-setup-title':['Toucher pour traduire','اضغط للترجمة'],
  '#translation-setup p':['Si aucune traduction locale n’est disponible, le texte sélectionné est envoyé à MyMemory. Vous pouvez désactiver cette option dans les paramètres.','إذا لم تتوفر ترجمة محلية، يُرسَل النص المحدد إلى MyMemory. يمكنك تعطيل ذلك من الإعدادات.'],
  '#translation-setup .primary':['Activer la traduction','تفعيل الترجمة'],
  '#setup-offline':['Rester hors ligne','البقاء دون اتصال'],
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
  '#range-send':['Traduire avec MyMemory','ترجم باستخدام MyMemory'],
  '#range-export':['Exporter le texte bilingue','تصدير النص باللغتين'],
  '#range-dialog > p:not([id])':['Seul le texte manquant est envoyé à MyMemory, sans images. Gardez le lecteur ouvert. Le navigateur peut suspendre les onglets inactifs.','يُرسل النص غير المترجم فقط إلى MyMemory دون صور. أبقِ القارئ مفتوحًا، فقد يوقف المتصفح علامات التبويب غير النشطة.']
};
const controls=Object.entries(labels).map(([selector,translations])=>{
  const node=document.querySelector(selector);
  return [node,[node.textContent,...translations]];
});
export function setInterface(language) {
  const index=['en','fr','ar'].indexOf(language);
  if(index<0) return;
  document.documentElement.lang=language;
  document.documentElement.dir=index===2?'rtl':'ltr';
  for(const [node,values] of controls) {
    node.textContent=values[index];
    if(node.hasAttribute('lang')) node.lang=language;
    if(node.hasAttribute('dir')) node.dir='auto';
  }
  document.querySelector('#interface-language').value=language;
  document.querySelector('#settings').setAttribute('aria-label',document.querySelector('#preferences h2').textContent);
  const close={en:'Close',fr:'Fermer',ar:'إغلاق'}[language];
  document.querySelector('#preferences [data-close]').setAttribute('aria-label',close);
  document.querySelector('.settings-nav').setAttribute('aria-label',{en:'Settings categories',fr:'Catégories des paramètres',ar:'فئات الإعدادات'}[language]);
  for(const btn of document.querySelectorAll('[data-settings-page]'))btn.setAttribute('aria-label',btn.querySelector('.settings-nav-label-full').textContent);
  for(const selector of ['#focus-reader','#contents']) {const el=document.querySelector(selector);const label=el.textContent.replace('☰','').trim();el.setAttribute('aria-label',label);el.title=label;}
}

export function rangeLabel(active) {
  const language=document.documentElement.lang;
  const labels=active?{en:'Translation progress',fr:'Progression',ar:'تقدم الترجمة'}:
    {en:'Translate pages',fr:'Traduire des pages',ar:'ترجمة الصفحات'};
  document.querySelector('#range-open').textContent=labels[language] || labels.en;
}

export function settingsStatus(key) {
  const language=document.documentElement.lang;
  const values={
    secure:['Open the app over HTTPS or localhost for offline access.','Ouvrez l’application via HTTPS ou localhost pour lire hors ligne.','افتح التطبيق عبر HTTPS أو localhost للقراءة دون اتصال.'],
    ready:['Ready for offline reading.','Prêt pour la lecture hors ligne.','جاهز للقراءة دون اتصال.'],
    failed:['Offline setup failed. Reload while online.','La configuration hors ligne a échoué. Rechargez en ligne.','تعذّر الإعداد دون اتصال. أعد التحميل عند الاتصال.'],
    requested:['Installation requested.','Installation demandée.','تم طلب التثبيت.'],
    installed:['App installed.','Application installée.','تم تثبيت التطبيق.']
  };
  return values[key]?.[Math.max(0,['en','fr','ar'].indexOf(language))]||'';
}
export function readingProgress(read,total) {
  const locale=document.documentElement.lang;
  const count=new Intl.NumberFormat(locale);
  const a=count.format(read),b=count.format(total);
  return locale==='fr'?a+' / '+b+' pages lues':locale==='ar'?a+' من '+b+' صفحات مقروءة':a+' of '+b+' pages read';
}
