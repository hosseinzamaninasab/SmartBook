# آزمون و محدودیت‌ها

## دادهٔ آزمون واقعی

PDF اصلی ۲۸۴ صفحه دارد. هش بایت‌های PDF در بسته پس از استخراج با هش ورودی برابر است. بستهٔ خصوصی ۱۲ صفحهٔ آمادهٔ درس اول، OCR قبلی صفحهٔ ۲۰ و ۲۶ تطبیق کنترل‌شده برای ۱۳ ردیف واژه و مثالِ صفحهٔ ۲۱ دارد. از ۲۵ فایل مرجع فارسی متن استخراج شد. تطبیق دستی مرحلهٔ حاضر برای بخش مشخصی از مرجع درس‌های ۱٫۱ و ۱٫۲ انجام شده است. فایل‌های مرجع در ساخت عمومی یا در رابط برنامه قرار ندارند.

دو آزمون نسخهٔ قدیمی در Linux با سرور محلی اجرا شدند. مهاجرت از ZIP اصلی و یک SQLite آزمایشی با اصلاح شخصی، کش و موقعیت خواندن تأیید شد. ZIP ورودی SQLite کاربر یا وضعیت مرورگر قدیمی را در خود نداشت.

## اجراهای محلی

| محیط | بررسی |
| --- | --- |
| Chromium 145، Linux | درس واقعی، هماهنگی واژه و PDF، عرض‌های ۳۶۰، ۳۹۰، ۴۳۰، ۷۶۸، ۱۰۲۴، ۱۳۶۶ و ۱۹۲۰ پیکسل CSS، تغییر جهت در شبیه‌سازی، ترجمه و یادداشت آفلاین، به‌روزرسانی Service Worker و بازگشایی کامل مرورگر، پشتیبان و بازیابی، حذف نسخهٔ تکراری PDF، مرجع تطبیق‌یافته و OCR آفلاین صفحهٔ ۲۲ |
| Firefox 146، Linux | درس واقعی، بزرگ‌نمایی، واژه، جمله، بند و سلول، ترتیب جهت نوشتار، نمای فارسی و دوزبانه، بازخوانی آفلاین |
| WebKit، Linux | درس واقعی از بستهٔ خصوصی، قطع دسترسی به سرور، ذخیرهٔ قطعه‌ای IndexedDB، بازخوانی، انتخاب لمسی و تطبیق مختصات در نمای شبیه‌سازی‌شدهٔ iPhone 13 |
| Linux x86-64 | اجرای راه‌انداز بدون Node/Python، نصب Service Worker، بازخوانی آفلاین و واردکردن بستهٔ خصوصی از دستگاه. درخواست مستقیم PDF به سرور با ۴۰۴ پاسخ داده شد. |
| GitHub Pages | مسیر پروژهٔ `/SmartBook/` در میزبان محلی بازآفرینی و آزموده شد. انتشار واقعی جداگانه انجام می‌شود. |

آزمون‌ها از Playwright، فایل خصوصی واقعی و اندازه‌گیری مختصات نسبت به بوم PDF استفاده می‌کنند. هر سه موتور روی Linux اجرا شدند. در WebKit قطع ارتباط با سرور شبیه‌سازی شد. شبیه‌سازی اندازه و لمس، آزمون فیزیکی گوشی یا تبلت نیست.

## موارد باقی‌مانده

- نصب واقعی از صفحهٔ اصلی، حرکات چندانگشتی روی سخت‌افزار، صدای آلمانی سیستم، و اجرای لانچرهای Windows و macOS به آزمون دستگاه نیاز دارند. استفاده در بعضی مرورگرها به HTTPS و تنظیمات ماندگاری محلی وابسته است.
- برای بیشتر صفحات ترجمهٔ آماده وجود ندارد. دقت OCR به کیفیت اسکن وابسته است و ساختار جدول و تمرین در صفحات عمومی باید بازبینی شود. راه‌انداز محلی در شبکهٔ LAN سرو نمی‌کند.
- PDF دارای رمز باید پیش از وارد کردن بدون رمز ذخیره شود. پشتیبان شخصی رمزگذاری داخلی ندارد.
- تولید ترجمهٔ AI، محاسبه و سقف هزینهٔ سرویس، همگام‌سازی، و پشتیبان ابری هنوز در نسخهٔ مرورگر فعال نشده‌اند.

## Book Worm 2.0

- Local Chromium at 390 CSS pixels with touch emulation. A two-page EPUB passed range preview, explicit send, reading during translation, bilingual text download and offline reload without resending saved text. Translation responses were mocked.
- Local offline OCR on synthetic French and Arabic lines returned the expected words. Mixed-direction pages, decorative lettering and low-resolution comics need further testing.
- Local private server tests covered access checks, request limits, persistent quota and mocked provider formats. Browser checks used simulated replies for text and selected image crops. No billable model call or physical iPhone test was performed.

## Book Worm 2.1 — Comic reader

Synthetic 26-page CBZ fixture covers right-to-left paging, cover-aware spreads, landscape pages, compact view, vertical positioning, bounded canvas count, offline reload, bookmark and backup round-trip, immersive mode and Study return. Additional unit tests check settings validation, page-size bounds and folder-based contents. No copyrighted sample was added.
