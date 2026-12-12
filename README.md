# SmartBook AI

کتاب‌خوان آلمانی–فارسی با PDF اصلی، ترجمهٔ محلی و یادداشت‌های آفلاین. این مخزن شامل برنامه و آزمون‌های آن است. بستهٔ شخصی کتاب جداگانه وارد می‌شود.

## شروع مطالعه

- **نسخهٔ وب** را از یک نشانی HTTPS باز کنید. «وارد کردن کتاب» را بزنید و بستهٔ خصوصی `.smartbook` یا یک PDF را انتخاب کنید.
- **نسخهٔ رایانه** را کامل استخراج کنید. در پوشهٔ `Local` راه‌انداز متناسب با سیستم را باز کنید و پنجره‌اش را باز بگذارید. نشانی ثابت برنامه `http://127.0.0.1:18765/SmartBook/` است. در Linux در صورت نیاز دسترسی اجرا بدهید. راه‌اندازهای Windows و macOS بدون امضای انتشار هستند.
- برای نصب خانگی در iOS/iPadOS از Safari و Share → Add to Home Screen استفاده کنید. در Android از منوی Chrome نصب یا افزودن به صفحهٔ اصلی را انتخاب کنید. جزئیات در [راهنمای فارسی](app/setup-fa.html) آمده است.
- برای جابه‌جایی، از «کتابخانه ← پشتیبان کامل» استفاده کنید. «فقط داده‌ها» را روی دستگاهی وارد کنید که همان PDF را دارد. پوشهٔ راه‌انداز را می‌توانید جای دیگری استخراج کنید، ولی برای بازیابی داده‌ها در همان مرورگر و همان نشانی بمانید.

## ساخت و آزمون

Node.js 22+ برای توسعهٔ پروژه لازم است. ساخت ورودی‌های محلی و قفل‌شده را به `dist/` کپی می‌کند و فهرست کش نسخه‌دار را تولید می‌کند. کتاب‌خوان در مرورگر به Node.js یا Python وابسته نیست.

```sh
npm ci
npm run build
npm test
npm start
npx playwright install --with-deps
npm run test:browser
```

`npm start` در `http://127.0.0.1:8765/SmartBook/` پیش‌نمایش توسعه می‌دهد. برای آزمون کامل محلی، متغیر `SMARTBOOK_FIXTURE` را به فایل خصوصی `.smartbook` تنظیم کنید. `SMARTBOOK_BROWSERS=chromium,firefox,webkit` انتخاب مرورگر را کنترل می‌کند. گزارش آزمون‌ها در [TESTING.md](TESTING.md) آمده است.

## انتشار

در مخزن مستقل SmartBook، منبع Pages را روی **GitHub Actions** قرار دهید. گردش‌کار **Deploy static reader to GitHub Pages** تنها با اجرای دستی از شاخهٔ `main` و ورود `PUBLISH` منتشر می‌کند. پوشهٔ `dist/` را روی میزبان HTTPS دیگر هم می‌توان سرو کرد. مسیرها نسبی‌اند. دسترسی GitHub Pages از مخزن خصوصی به طرح حساب بستگی دارد. [راهنمای رسمی GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## داده‌های محلی و مهاجرت

- PDF بدون تغییر در IndexedDB و با شناسهٔ SHA-256 ذخیره می‌شود. صفحه‌ها با PDF.js جداگانه خوانده می‌شوند. Tesseract.js آلمانی و فونت وزیرمتن همراه برنامه‌اند.
- برنامه بستهٔ `.smartbook`، PDF، JSON صفحهٔ OCR دارای شناسهٔ کتاب و JSON نسخهٔ ۱ بدون PDF را می‌پذیرد. برای داده‌های قدیمی از ابزار زیر با Python 3.11+ استفاده کنید. SQLite و داده‌های اضافه را فقط در رایانهٔ خودتان به ابزار بدهید.
- رمزگذاری فایل پشتیبان بر عهدهٔ محل نگهداری است. پاک‌کردن داده‌های سایت یا تغییر نشانی برنامه می‌تواند کتابخانهٔ مرورگر را از دسترس خارج کند. پشتیبان قابل‌انتقال بگیرید.

```sh
python3 scripts/migrate.py legacy-directory-or-zip Book-PRIVATE.smartbook
python3 scripts/migrate.py legacy-directory Book-Data-PRIVATE.smartbook \
  --sqlite study.sqlite3 --last-page 8 --data-only
```

در صورت پیکربندی مدل قدیمی متفاوت، `--cache-provider MODEL BASE_URL` را تنظیم کنید. ابزار شمار اصلاحات و دسته‌های ترجمهٔ تطبیق‌یافته را گزارش می‌کند. در صورت دادهٔ تطبیق‌نیافته، خروجی ناقص را فقط با `--allow-partial-sqlite` می‌سازد. برای فرمت فایل و ورود OCR، [PACKAGE.md](PACKAGE.md) را ببینید.

## نگهداری

[نقشهٔ راه](ROADMAP.md) · [تغییرات](CHANGELOG.md) · [معماری و مستندات](ARCHITECTURE.md)
