# Changelog

## 2.3.0 — Languages and offline translation preparation
- Add an About page with developer and AI collaborator credits, version, audience, and project links. Use the original green-and-gold book-and-glasses identity for application icons, the About cover, and offline assets.
- Recover short centered lines during English comic OCR and group adjacent dialogue within the same speech bubble without merging nearby unrelated text.
- Add Persian, German, Japanese, Russian, Korean and Simplified/Traditional Chinese to the localized main reader controls. Use consistent language ordering and add Persian OCR.
- Support Korean and both Chinese variants as translation targets, with provider language codes and script checks.
- Translate tapped words, sentences and supported paragraphs immediately by default, with a separate opt-in setting to save future results locally for offline reading. Disable automatic online translation at any time.
- Prepare selected page ranges online with explicit confirmation and keep translations for offline reading independently of both automatic translation and the offline-save setting.

## 2.2.0 — Settings and appearance
- Organize settings into General, Appearance, Reading, Translation & OCR, and Offline & data, with responsive navigation.
- Localize settings controls in English, French and Arabic without mixed-language labels.
- Add six persistent palettes and System, Light and Dark modes; preserve legacy dark-mode preferences and book page colors.
- Add a Library & backups shortcut plus browser tests for settings navigation, contrast, localization, viewport fit and preference persistence.

## 2.1.1 — Sharp webtoon strips and tap OCR
- Recognize very tall image-only PDFs at import and suggest the Webtoon layout.
- Render long strips at source-width/HiDPI resolution in bounded viewport bands in both reading and Study modes; original source bytes are unchanged.
- Tap lettering to enter Study at the selected position, scan a wider local bubble, and return to reading without resetting the strip.
- Scale full-page OCR by strip length, allow small region selections and retry sparse text. Bundle Korean and Simplified/Traditional Chinese offline OCR models; detect unusually tall CBZ images as webtoon layouts. Add synthetic image-only PDF tests for pixel fidelity, mobile tap OCR and source integrity.

## 2.1.0 — Comic reader
- Dedicated Manga, Comics and Manhwa/Manhua layouts; RTL/LTR navigation, cover-aware spreads, narrow-screen fallback, and continuous vertical scrolling.
- Page sizing, zoom, color filters, immersive mode, chapter-folder contents, bookmarks and exact scroll-position restore.
- Bounded image rendering for long archives; Study mode returns to the current page with OCR/translation preserved.
- Compatible backup and import of comic settings; new unit and synthetic browser fixtures.

## 2.0.0 · Multilingual reading

- Read and scan French and Arabic books offline. Select French or Arabic for the main controls. English remains the default.
- Preview a whole book, continue reading during translation and export bilingual text. Quotas, missing OCR and browser suspension may interrupt translation.

## 1.9.0 · OCR review and optional private AI

- Flag pages with many low-confidence words.
- Add an optional loopback-only server for explicit AI translation and speech-bubble previews. Public Pages stays independent.

## 1.8.0 · Translate pages

- Preview page and chapter ranges locally, translate missing sections, stop and resume from saved paragraphs.
- Reuse an approved word translation across one book and target language. Specific corrections still win.

## 1.7.1 · Passage translation

- Translate selected paragraphs across all supported source languages. Review the request count before sending long selections.
- Flag number differences in translations, including saved results.

## 1.7.0 · Comics and e-books

- Open CBZ and ZIP image collections in numeric order, with on-device OCR.
- Read DRM-free EPUB chapters with selectable text, chapter navigation and raster images.
- Import one supported book from a ZIP and restore archive-based books from offline backups.

## 1.6.0 · English reader

- English interface, installation guide and first-run defaults. Existing language choices are preserved.
- Refreshed library, reading controls, translation panel and settings.
- Improved proportional PDF word boxes and tap selection across overlapping lines, zoom levels and vertical Japanese fragments.
- Page translations now respect each book’s selected target.

## 1.5.0 · Book Worm

- نام تازهٔ برنامه با حفظ نشانی، کتابخانه و قالب پشتیبان قبلی.
- انتخاب زبان مبدأ و مقصد هنگام وارد کردن PDF و ذخیرهٔ مقصد برای هر کتاب.
- تلفظ در صفحه و مرور واژگان، حتی هنگام آماده‌نبودن فهرست صداها.
- کارت‌های مرور با معنی، متن نمونه، یادداشت و دسترسی به صفحهٔ کتاب.

## 1.4.1

- انتقال فهرست و حالت‌های نمایش به تنظیمات و ساده‌سازی پنل ترجمه به واژه، جمله و بند.
- شناسایی سطرهای کمیک انگلیسی از روی شکل حروف، حذف حاشیهٔ کادر از تصویر موقت و اسکن دوبارهٔ سطرهای ناقص.
- حفظ واژه‌های قبلی هنگام اسکن با لمس روی کمیک انگلیسی.

## 1.4.0

- انتخاب یک‌بارهٔ زبان مقصد و اجازهٔ ترجمهٔ آنلاین هنگام راه‌اندازی.
- نمایش ترجمه با لمس واژه، با اولویت ترجمه‌های آماده و ذخیره‌شده.
- اسکن نزدیک نقطهٔ لمس وقتی OCR صفحه واژه‌ای پیدا نکرده است.
- اسکن ناحیه‌ای صفحه‌های بلند کمیک انگلیسی و بازیابی خط جاافتاده در حباب‌های کم‌کنتراست.

## 1.3.3

- اسکن بلوکی کمیک انگلیسی، حذف کادرهای کم‌اطمینان و کادرهای بزرگ ناشی از تصویر، و اسکن جایگزین با کنتراست بیشتر.
- بررسی زبان نوشتاری خروجی ترجمه پیش از ذخیره و هنگام خواندن کش قدیمی.

## 1.3.2

- تشخیص جداگانهٔ بلوک‌های متن در اسکن کامل مانگای ژاپنی و حفظ حالت ستونی در اسکن یک حباب.
- جداسازی نوشته‌های قاب‌های دور از هم پیش از اتصال ستون‌های مجاور.

## 1.3.1

- پیوستن ستون‌های نزدیک ژاپنی پیش از بخش‌بندی واژه و جمله و انتخاب یک واژه از هر تکهٔ آن.
- درخواست اسکن دوباره برای OCR عمودی قدیمی و جلوگیری از ترجمهٔ واژه‌های عمودی با خوانش نامطمئن.

## 1.3.0

- حالت OCR انگلیسی برای کمیک، تشخیص متن یک ناحیه با کشیدن کادر، و نمایش واژه‌های تشخیص‌داده‌شده روی PDF.
- ذخیرهٔ اجازهٔ ترجمهٔ آنلاین در مرورگر با امکان لغو در تنظیمات.
- نمای مطالعهٔ کم‌حاشیه و ورق‌زدن اختیاری از راست به چپ.

## 1.2.0

- حالت OCR ژاپنی عمودی برای مانگا و ترجمهٔ آنلاین بلوک متن ژاپنی.

- انتخاب مقصد ترجمهٔ واژه و جمله از میان انگلیسی، آلمانی، ژاپنی، روسی و فارسی.
- ذخیرهٔ ترجمه‌ها و اصلاحات شخصی به تفکیک زبان مقصد.
- معرفی انگلیسی در ابتدای README پنج‌زبانه.

## 1.1.0

- انتخاب زبان PDF هنگام ورود و OCR محلی برای آلمانی، انگلیسی، ژاپنی و روسی.
- تشخیص مرز واژه و جمله در متن ژاپنی افقی و تشخیص جمله در انگلیسی و روسی.
- ترجمهٔ آنلاین اختیاری واژه و جمله به فارسی و ذخیرهٔ نتیجه برای مطالعهٔ آفلاین.

## 1.0.3

- پنل ترجمه در نمای گوشی فضای جداگانه می‌گیرد و هنگام زوم مرورگر در محدودهٔ دید باقی می‌ماند.
- هنگام باز شدن ترجمه، واژهٔ انتخاب‌شده در بخش قابل‌دیدن PDF قرار می‌گیرد.

## 1.0.2

- ورود مستقیم ZIP حاوی یک بستهٔ SmartBook و فعال‌بودن انتخاب آن در فایل‌گردان آیفون.

## 1.0.1

- نمایش PDF بر اساس عرضِ ناحیهٔ مطالعه، با کنترل جداگانه برای نمایش کل صفحه.
- واژه‌نامهٔ آفلاین، انتخاب واژهٔ منطبق در مثال مرجع و نمایش ترجمهٔ جمله هنگام نبود مدخل مستقل.
- راهنمای انتقال یک‌بارهٔ کتاب به گوشی.

## 1.0.0

- اجرای کتاب‌خوان در مرورگر با PDF.js و OCR آلمانی محلی.
- مهاجرت بستهٔ خصوصی، واردکردن PDF و OCR، ذخیرهٔ IndexedDB و پشتیبان قابل‌انتقال.
- خواندن آفلاین، نصب PWA، کش نسخه‌دار و به‌روزرسانی با تأیید خواننده.
- نمای آلمانی، فارسی و دوزبانه، پنل ترجمهٔ موبایل، پوستهٔ تیره و تنظیم بزرگ‌نمایی.
- اصلاح شخصی، اولویت‌بندی ترجمه‌های محلی، ذخیرهٔ واژگان، یادداشت، رنگ، مرور و CSV.
- ساخت تکرارپذیر، گردش‌کار آزمون، انتشار دستی GitHub Pages و راه‌انداز محلی همراه ZIP.
