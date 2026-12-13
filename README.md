# SmartBook AI

<p dir="ltr"><a href="#فارسی" lang="fa" dir="rtl">فارسی</a> · <a href="#english">English</a></p>

<div lang="fa" dir="rtl">

## فارسی

کتاب‌خوان آلمانی–فارسی SmartBook برای مطالعه با PDF اصلی طراحی شده است. روی واژه یا جمله بزنید تا ترجمهٔ موجود در همان صفحه نمایش داده شود. کتاب واردشده، ترجمه‌های آماده، واژه‌های ذخیره‌شده و یادداشت‌ها آفلاین هم در دسترس‌اند.

[باز کردن نسخهٔ وب](https://hosseinzamaninasab.github.io/SmartBook/) · [دانلود نسخه‌ها](https://github.com/hosseinzamaninasab/SmartBook/releases)

### شروع مطالعه

1. نسخهٔ وب را با مرورگر باز کنید و «وارد کردن کتاب» را بزنید.
2. فایل PDF یا بستهٔ خصوصی SmartBook را انتخاب کنید. اگر فایل ZIP فقط یک بستهٔ SmartBook داشته باشد، می‌توانید همان ZIP را انتخاب کنید.
3. بعد از ورود کتاب، برنامه آن را در همان مرورگر نگه می‌دارد. برای نصب روی آیفون و آیپد، از منوی اشتراک‌گذاری Safari گزینهٔ «افزودن به صفحهٔ اصلی» را بزنید. در Android از منوی Chrome گزینهٔ نصب یا افزودن به صفحهٔ اصلی را انتخاب کنید. [راهنمای فارسی نسخهٔ وب](https://hosseinzamaninasab.github.io/SmartBook/setup-fa.html)

در گوشی می‌توانید متن PDF را بزرگ کنید و روی واژه بزنید. پنل ترجمه بخشی از ارتفاع صفحه را می‌گیرد و کتاب جابه‌جا می‌شود تا واژهٔ انتخاب‌شده در بخش قابل‌دیدن بماند.

### حریم خصوصی و پشتیبان‌گیری

کتاب‌ها و داده‌های مطالعه در مرورگر خودتان ذخیره می‌شوند. کد عمومی شامل PDF کتاب و بسته‌های خصوصی نیست. برای انتقال کتاب و پیشرفت مطالعه، از «کتابخانه ← پشتیبان کامل» استفاده کنید. خروجی «فقط داده‌ها» برای دستگاهی است که همان PDF را دارد. قبل از پاک کردن داده‌های مرورگر یا عوض کردن نشانی برنامه، پشتیبان بگیرید.

[راهنمای قالب بسته و مهاجرت](PACKAGE.md) · [تغییرات نسخه‌ها](CHANGELOG.md) · [نقشهٔ راه](ROADMAP.md)

</div>

---

<div lang="en" dir="ltr">

## English

SmartBook is a German–Persian textbook reader that keeps the original PDF on screen. Select a word or sentence to see its available translation. Imported books, prepared translations, saved vocabulary, and notes are available offline.

[Open the web app](https://hosseinzamaninasab.github.io/SmartBook/) · [Download releases](https://github.com/hosseinzamaninasab/SmartBook/releases)

### Get started

1. Open the web app in your browser and choose **Import book** (<span lang="fa" dir="rtl">وارد کردن کتاب</span>).
2. Select a PDF or a private SmartBook package. You can also select a ZIP containing a single SmartBook package.
3. The app keeps the imported book in that browser. On iPhone and iPad, use Safari’s **Share → Add to Home Screen**. On Android, use **Install** or **Add to Home screen** from Chrome’s menu.

On a phone, zoom in to read small text and tap a word. The translation panel uses part of the screen and the reader scrolls the PDF to keep the selected word in view.

### Privacy and backups

Books and study data stay in your browser. The public download contains the reader. Use **Library → Full backup** (<span lang="fa" dir="rtl">کتابخانه ← پشتیبان کامل</span>) to move a book and its study data. Use a data-only backup if the destination browser already has the same PDF. Make a backup before clearing site data or changing the app’s address.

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
