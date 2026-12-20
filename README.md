[![Book Worm — yellow reading glasses resting on an open book](app/assets/book-worm-cover.png)](https://hosseinzamaninasab.github.io/SmartBook/)

# Book Worm

**Read textbooks and general-interest books in their original layout. Tap a word to hear it, translate a sentence, and return later to review what you saved.**

[Open Book Worm](https://hosseinzamaninasab.github.io/SmartBook/) · [Releases](https://github.com/hosseinzamaninasab/SmartBook/releases) · [Contribute](#contribute)

<p dir="ltr"><a href="#english" lang="en">English</a> · <a href="#deutsch" lang="de">Deutsch</a> · <a href="#日本語" lang="ja">日本語</a> · <a href="#русский" lang="ru">Русский</a></p>

## English

Book Worm is an installable PDF reader for phones, tablets and computers. It keeps diagrams, illustrations, exercises and page numbers where the author put them. It also supports comics and manga. Speech bubbles, stylized lettering and vertical Japanese are active areas of development.

### Start reading

1. [Open the reader](https://hosseinzamaninasab.github.io/SmartBook/) and choose **Enable translation** for online translation or **Stay offline** for local reading.
2. Select **Import book** and choose a PDF. Set **Book language** and **Translate to** together. For example, read a German textbook in English and a Japanese manga in German. Each PDF remembers its own destination.
3. Tap a word or sentence. **Listen** uses your browser’s speech engine in the original language. Save words and notes, hide meanings during review, or export saved words for Anki.
4. On iPhone or iPad, open the site in Safari and choose **Share → Add to Home Screen**. On Android, use the browser’s install menu.

| Reading a PDF | Choose |
| --- | --- |
| Textbook, novel or general nonfiction | German, English, Russian or Japanese · Horizontal |
| English comic or webtoon | English · Comic / Manga |
| Japanese manga with vertical dialogue | Japanese · Vertical manga |
| Translation language | English, German, Japanese, Russian or Persian |

Book Worm opens in English. New books default to English as the translation language unless you have saved a different preference. Use the arrows beside a selected word to move one word at a time within its block. A missed word can be scanned by tapping nearby or drawing a box around a speech bubble. Check uncertain OCR against the page before saving it.

### Privacy and offline reading

- The PDF and OCR stay in your browser. Online translation sends selected text to MyMemory when no local translation is available. You can turn it off in Settings. Provider limits apply.
- Once offline setup finishes, imported books, notes and cached translations remain available on this device. Speech depends on your browser and installed voices. A system voice may need a connection.
- Back up your library before clearing browser data. **Library → Full backup** exports the PDF and study data as a private `.smartbook` file. Existing SmartBook packages and single-package ZIPs still work.

## Contribute

**Contributors who can improve OCR for comics and manga are especially welcome.** A missed line in a speech bubble or a Japanese word split across columns can change the meaning of an entire scene.

- Help detect small lettering, outlined text and low-contrast dialogue without selecting background art.
- Improve right-to-left column order and join words that wrap across vertical Japanese lines.
- Add a small, shareable test case with the expected text and tap positions. Compare accuracy, memory use and scan time on mobile before and after the change.

Start with [OCR and PDF rendering](app/pdf.mjs), [comic line detection](app/comic-lines.mjs), [Japanese segmentation](app/languages.mjs) or [tap selection](app/hit-test.mjs). Contributions to textbook layouts, speech and accessible review are also welcome.

[Report an issue](https://github.com/hosseinzamaninasab/SmartBook/issues/new) with your browser, device, language pair, steps and expected result. Please use a small original or public-domain test page. Keep private books, translations, study history and credentials out of issues and commits.

<details>
<summary>Developer guide · build, tests and migration</summary>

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


</details>

## Deutsch

Book Worm ist ein PDF-Reader für Lehrbücher, Romane und Sachbücher. Auch Comics und Manga lassen sich lesen. Die Erkennung von Sprechblasen und senkrechtem Text wird weiter verbessert.

Wähle beim PDF-Import die Buchsprache und die Zielsprache. Tippe auf ein Wort, um es anzuhören oder zu übersetzen. Gespeicherte Wörter und Notizen sind offline verfügbar. Bei aktivierter Online-Übersetzung geht ausgewählter Text an MyMemory, wenn keine lokale Übersetzung vorliegt.

Wir freuen uns über Fehlermeldungen, Sprachkorrekturen und Beiträge zum Code.

## 日本語

Book Worm は教科書や小説、一般書を元のレイアウトのまま読める PDF リーダーです。マンガやコミックにも対応しており、吹き出しや縦書きの認識は現在も改良中です。

PDF の読み込み時に原文の言語と翻訳先を選びます。縦書きのマンガには「Japanese · Vertical manga」を選んでください。単語をタップすると発音や訳を確認できます。保存した単語やメモはオフラインでも利用できます。オンライン翻訳を有効にすると、端末に訳がない場合に選択したテキストが MyMemory に送信されます。

不具合の報告、翻訳の改善、コードへの貢献を歓迎します。

## Русский

Book Worm — приложение для чтения учебников, художественной и научно-популярной литературы в формате PDF. Оно поддерживает комиксы и мангу. Мы продолжаем улучшать распознавание текста в репликах и вертикальных надписях.

При импорте PDF выберите язык книги и язык перевода. Нажмите на слово, чтобы услышать произношение или увидеть перевод. Сохранённые слова и заметки доступны без интернета. Если онлайн-перевод включён и локального перевода нет, выделенный текст отправляется в MyMemory.

Будем рады сообщениям об ошибках, переводам интерфейса и предложениям по улучшению кода.
