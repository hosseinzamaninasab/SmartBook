# SmartBook AI

<p dir="ltr"><a href="#english" lang="en">English</a> · <a href="#deutsch" lang="de">Deutsch</a> · <a href="#日本語" lang="ja">日本語</a> · <a href="#русский" lang="ru">Русский</a> · <a href="#فارسی" lang="fa" dir="rtl">فارسی</a></p>

<div lang="en" dir="ltr">

## English

SmartBook is a multilingual textbook reader that keeps the original PDF on screen and lets you choose the translation language. Select a word or sentence to see its available translation. Imported books, prepared translations, saved vocabulary, and notes are available offline.

[Open the web app](https://hosseinzamaninasab.github.io/SmartBook/) · [Download releases](https://github.com/hosseinzamaninasab/SmartBook/releases)

### Get started

1. Open the web app in your browser and choose **Import book** (<span lang="fa" dir="rtl">وارد کردن کتاب</span>).
2. Select a PDF or a private SmartBook package. You can also select a ZIP containing a single SmartBook package.
3. The app keeps the imported book in that browser. On iPhone and iPad, use Safari’s **Share → Add to Home Screen**. On Android, use **Install** or **Add to Home screen** from Chrome’s menu.

On a phone, zoom in to read small text and tap a word. The translation panel uses part of the screen and the reader scrolls the PDF to keep the selected word in view.

### Book language and online translation

Choose German, English, Japanese, or Russian as the PDF language. At setup or in Settings, choose English, German, Japanese, Russian, or Persian as the target. For example, choose German on import and English in Settings. OCR runs on your device. Choose the translation language at setup and enable online translation, or keep offline mode. If an enabled selection has no local translation, tapping it sends the selected text to MyMemory and caches the result for offline use. The service has length and usage limits. The interface and built-in page translations are currently in Persian.

### Comics and manga

Choose **English · Comic / Manga** when importing an English comic PDF. For an existing book or a missed bubble, open the study panel, choose the area OCR button, and drag around the text. Open Settings for the table of contents, reading modes and focus view. Settings can reverse page-turn gestures for manga.

Tap a missed word to scan the area around it. If needed, use area OCR to outline a speech bubble. You can change the language or turn off automatic online translation in Settings.

### Privacy and backups

Book files and study data are stored in your browser. The public download contains the reader. Use **Library → Full backup** (<span lang="fa" dir="rtl">کتابخانه ← پشتیبان کامل</span>) to move a book and its study data. Use a data-only backup if the destination browser already has the same PDF. Make a backup before clearing site data or changing the app’s address.

### Build and test

Development requires Node.js 22 or newer. The deployed reader runs in a browser.

```sh
npm ci
npm run build
npm test
npm start
```

Open <http://127.0.0.1:8765/SmartBook/> to preview the app. For browser tests, install Playwright’s browsers with `npx playwright install --with-deps` and run `npm run test:browser`. Set `SMARTBOOK_FIXTURE` to a private fixture path for book-specific checks. Use `SMARTBOOK_BROWSERS=chromium,firefox,webkit` to choose the browser engines.

For GitHub Pages, select **GitHub Actions** as the Pages source. Run **Deploy static reader to GitHub Pages** from `main` and enter `PUBLISH`. The same `dist/` build can be served on another HTTPS host.

### Migrate legacy study data

Use Python 3.11 or newer for the migration utility. Run the migration locally with the legacy ZIP or directory. Add `--sqlite` for a study database and `--data-only` for a package that excludes the PDF.

```sh
python3 scripts/migrate.py legacy-directory-or-zip Book-PRIVATE.smartbook
python3 scripts/migrate.py legacy-directory Book-Data-PRIVATE.smartbook \
  --sqlite study.sqlite3 --last-page 8 --data-only
```

If the old cache used a different provider, pass `--cache-provider MODEL BASE_URL`. Use `--allow-partial-sqlite` if you choose to export despite unmatched rows.

[Package format](PACKAGE.md) · [Test coverage](TESTING.md) · [Architecture](ARCHITECTURE.md) · [Changelog](CHANGELOG.md) · [Roadmap](ROADMAP.md)

</div>

---

<div lang="de" dir="ltr">

## Deutsch

SmartBook zeigt das Original-PDF an und übersetzt ausgewählte Wörter und Sätze in eine Sprache deiner Wahl. Als Zielsprache stehen Englisch, Deutsch, Japanisch, Russisch und Persisch zur Verfügung. Unterstützte Buchsprachen sind Deutsch, Englisch, Japanisch und Russisch.

[Web-App öffnen](https://hosseinzamaninasab.github.io/SmartBook/) · [Versionen herunterladen](https://github.com/hosseinzamaninasab/SmartBook/releases)

1. Öffne die Web-App und wähle **Buch importieren**. Wähle beim PDF-Import die Sprache des Buches. Private SmartBook-Pakete lassen sich ebenfalls importieren.
2. Tippe auf ein Wort und wähle den Wort- oder Satzmodus. Wähle die Zielsprache bei der Einrichtung. Wenn die Online-Übersetzung aktiviert ist und lokal keine Übersetzung vorliegt, wird der ausgewählte Text beim Antippen an MyMemory gesendet. Die Antwort wird für die Offline-Nutzung gespeichert.
3. Auf dem iPhone kannst du die App in Safari über **Teilen → Zum Home-Bildschirm** installieren.

Die Texterkennung läuft auf deinem Gerät. Für Manga gibt es beim Import einen Modus für vertikalen japanischen Text. Bücher und Lernfortschritt werden im Browser gespeichert. Erstelle vor dem Löschen der Browserdaten eine vollständige Sicherung aus der Bibliothek.

</div>

---

<div lang="ja" dir="ltr">

## 日本語

SmartBook は元の PDF を表示し、選択した単語や文を指定した言語に翻訳します。翻訳先は英語、ドイツ語、日本語、ロシア語、ペルシア語から選べます。書籍の対応言語はドイツ語、英語、日本語、ロシア語です。

[ウェブアプリを開く](https://hosseinzamaninasab.github.io/SmartBook/) · [リリースをダウンロード](https://github.com/hosseinzamaninasab/SmartBook/releases)

1. ウェブアプリで書籍のインポートを選び、PDF の言語を指定します。非公開の SmartBook パッケージも読み込めます。
2. 単語をタップして、単語または文のモードを選びます。初回の設定で翻訳先を選びます。オンライン翻訳が有効で保存済みの訳がない場合、タップすると選択したテキストが MyMemory に送信され、訳文はオフラインで使えるように保存されます。
3. iPhone では Safari の共有メニューから「ホーム画面に追加」を選ぶとインストールできます。

文字認識は端末上で行われます。漫画を読み込むときは日本語の縦書きモードを選べます。書籍と学習データはブラウザーに保存されます。ブラウザーデータを消去する前に、ライブラリーから完全バックアップを作成してください。

</div>

---

<div lang="ru" dir="ltr">

## Русский

SmartBook показывает исходный PDF и переводит выбранные слова и предложения на выбранный язык. Доступны английский, немецкий, японский, русский и персидский. Поддерживаются книги на немецком, английском, японском и русском языках.

[Открыть веб-приложение](https://hosseinzamaninasab.github.io/SmartBook/) · [Скачать выпуски](https://github.com/hosseinzamaninasab/SmartBook/releases)

1. Откройте веб-приложение и выберите импорт книги. При импорте PDF укажите язык текста. Можно также импортировать личный пакет SmartBook.
2. Нажмите на слово и выберите режим слова или предложения. Выберите язык перевода при настройке. Если онлайн-перевод включён, а сохранённого перевода нет, при касании выбранный текст отправляется в MyMemory, а ответ сохраняется для использования без интернета.
3. На iPhone откройте меню «Поделиться» в Safari и выберите «На экран „Домой“».

Распознавание текста выполняется на устройстве. При импорте манги доступен режим для вертикального японского текста. Книги и учебные данные сохраняются в браузере. Перед очисткой данных браузера создайте полную резервную копию в библиотеке.

</div>

---

<div lang="fa" dir="rtl">

## فارسی

کتاب‌خوان چندزبانهٔ SmartBook برای مطالعه با PDF اصلی طراحی شده است. روی واژه یا جمله بزنید تا ترجمهٔ موجود در همان صفحه نمایش داده شود. کتاب واردشده، ترجمه‌های آماده، واژه‌های ذخیره‌شده و یادداشت‌ها آفلاین هم در دسترس‌اند.

[باز کردن نسخهٔ وب](https://hosseinzamaninasab.github.io/SmartBook/) · [دانلود نسخه‌ها](https://github.com/hosseinzamaninasab/SmartBook/releases)

### شروع مطالعه

1. نسخهٔ وب را با مرورگر باز کنید و «وارد کردن کتاب» را بزنید.
2. فایل PDF یا بستهٔ خصوصی SmartBook را انتخاب کنید. اگر فایل ZIP فقط یک بستهٔ SmartBook داشته باشد، می‌توانید همان ZIP را انتخاب کنید.
3. بعد از ورود کتاب، برنامه آن را در همان مرورگر نگه می‌دارد. برای نصب روی آیفون و آیپد، از منوی اشتراک‌گذاری Safari گزینهٔ «افزودن به صفحهٔ اصلی» را بزنید. در Android از منوی Chrome گزینهٔ نصب یا افزودن به صفحهٔ اصلی را انتخاب کنید. [راهنمای فارسی نسخهٔ وب](https://hosseinzamaninasab.github.io/SmartBook/setup-fa.html)

فهرست و حالت‌های نمایش کتاب در تنظیمات قرار دارند. در گوشی می‌توانید متن PDF را بزرگ کنید و روی واژه بزنید. پنل ترجمه بخشی از ارتفاع صفحه را می‌گیرد و کتاب جابه‌جا می‌شود تا واژهٔ انتخاب‌شده در بخش قابل‌دیدن بماند.

### زبان کتاب و ترجمهٔ آنلاین

هنگام وارد کردن PDF، زبان متن را از بین آلمانی، انگلیسی، ژاپنی و روسی انتخاب کنید. در راه‌اندازی، زبان مقصد را انتخاب کنید و ترجمهٔ آنلاین را فعال کنید یا آفلاین ادامه دهید. OCR روی دستگاه اجرا می‌شود. اگر ترجمهٔ آنلاین فعال باشد و ترجمهٔ محلی پیدا نشود، با لمس واژه یا جمله متن انتخابی به MyMemory می‌رود و پاسخ برای استفادهٔ آفلاین ذخیره می‌شود. سرویس محدودیت مصرف و طول متن دارد. برای مانگا، هنگام ورود «ژاپنی عمودی» را انتخاب کنید. در حالت «بند» می‌توانید متن یک بلوکِ تشخیص‌داده‌شده را یکجا ترجمه کنید. نوشته‌های دست‌نویس و حباب‌های نزدیک ممکن است نیاز به بررسی داشته باشند.

### حریم خصوصی و پشتیبان‌گیری

فایل کتاب و داده‌های مطالعه در مرورگر خودتان ذخیره می‌شوند. کد عمومی شامل PDF کتاب و بسته‌های خصوصی نیست. برای انتقال کتاب و پیشرفت مطالعه، از «کتابخانه ← پشتیبان کامل» استفاده کنید. خروجی «فقط داده‌ها» برای دستگاهی است که همان PDF را دارد. قبل از پاک کردن داده‌های مرورگر یا عوض کردن نشانی برنامه، پشتیبان بگیرید.

[راهنمای قالب بسته و مهاجرت](PACKAGE.md) · [تغییرات نسخه‌ها](CHANGELOG.md) · [نقشهٔ راه](ROADMAP.md)

</div>
