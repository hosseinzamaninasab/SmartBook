// Only static reader controls are translated. Never modify user content or book text.
const labels = {
  '#comic-title':['Disposition de lecture','تخطيط القراءة'],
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
}

export function rangeLabel(active) {
  const language=document.documentElement.lang;
  const labels=active?{en:'Translation progress',fr:'Progression',ar:'تقدم الترجمة'}:
    {en:'Translate pages',fr:'Traduire des pages',ar:'ترجمة الصفحات'};
  document.querySelector('#range-open').textContent=labels[language] || labels.en;
}
