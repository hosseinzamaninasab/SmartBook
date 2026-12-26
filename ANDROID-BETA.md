# Book Worm for Android — development beta

The Android wrapper is developed only on `feature/android-beta`, based on the verified Book Worm web reader 2.3.0. The stable `main` and GitHub Pages deployment remain independent.

## Beta 4

- The online service remains MyMemory. When online translation is enabled, opening a book or beginning a tap OCR may warm its HTTPS connection with a header-only request: no book text, language pair or document identity is transmitted. This is nonblocking and rate limited.
- Repeating the same successful translation within the active reading session uses a bounded volatile cache, cleared on app background, book switch or online-translation disablement. Permanent offline storage still requires the existing explicit option. Identical pending taps do not restart the request. Status distinguishes OCR from waiting for the translation service; the 12-second timeout is identified clearly.
- Version `2.3.0-beta.4` (23004), application ID `io.github.hosseinzamaninasab.bookworm.beta.online`. Installs alongside earlier test packages. No provider switch or additional permissions.
- Cold HTTPS and external translation response times depend on the user's actual network. The device smoke test verifies the cache and request behavior with synthetic mocked translations, not the live provider's latency.

## Beta 3 (previous)

- Native English comic region OCR uses the Apache-2.0 [Tesseract4Android 4.9.0](https://github.com/adaptech-cz/Tesseract4Android) OpenMP library, pinned in Gradle and verified by SHA-256 in CI. It uses the bundled English model locally; no external OCR service or telemetry. The closed-bubble isolation approach is inspired by [Seeneva](https://github.com/Seeneva/seeneva-reader-android) (no code or models copied).
- One PDF region render, light/dark bubble normalization, word geometry, and bounded missing-line retries; the existing local WebAssembly engine remains the fallback for other layouts and languages. OCR timing is measured separately from network translation.
- Themed single-choice menus follow all six palettes and light/dark appearance; a compact accessible return-to-reading button sits in the header.
- Application ID `io.github.hosseinzamaninasab.bookworm.beta.comic`, name Book Worm Beta 3, version `2.3.0-beta.3` (23003). Installs alongside earlier betas without deleting their data.

## Beta 2 (previous)

- Android application ID: `io.github.hosseinzamaninasab.bookworm.beta.perf` (side-by-side performance beta; beta.1 stays installed and its data stays intact).
- Android version: `2.3.0-beta.2`, version code 23002, min SDK 24, target/compile SDK 36.
- Capacitor 8.7.2, JDK 21, Gradle 8.14.3, Node 24. The APK includes local HTML, fonts, PDF/image reader and offline OCR models; it does not load the public website in a remote WebView.
- Only Android's Internet permission is declared. Document import uses Android's file chooser, and export uses the Storage Access Framework, with bounded chunk transfer and explicit destination selection. No broad filesystem access, accounts, analytics, ads, or remote code updates.
- Native phone Back dismisses overlays before backgrounding the reader. Default automatic online translation sends only selected text to MyMemory; offline saving remains opt-in. Speech uses an installed offline Android TTS voice if available.
- Native recognition leases one worker per scan, reusing the last language for up to 45 seconds. The version-matched offline SIMD core is selected when supported and the original core is retained as a fallback. Automatic full-page/background OCR is off on new Android installs; tap OCR and the manual Scan page action remain available. Full-size source images remain intact.
- The APK is an experimental debug-signed beta with app-private storage; automatic Android cloud backup is disabled. Use the reader’s Full backup feature before uninstalling or migrating. Do not assume separate debug builds share a signing key. A consistent release signing key and production application ID will be agreed with the owner separately.

## Build

Install Android SDK 36 and build tools 36.0.0 under an SDK whose licenses you have accepted yourself, plus JDK 21 and Node 24.

```sh
npm ci
npm test
npm run android:debug
```

The debug APK is generated at `android/app/build/outputs/apk/debug/app-debug.apk`. For a non-production test package, use the `Android Beta` GitHub Actions artifact `Book-Worm-Android-beta` (includes SHA-256 and package metadata). No GitHub Release or store submission is done by this workflow.

## Phone-test checklist

1. Check the APK checksum, install the beta on an Android device with Android System WebView 120+.
2. Open with internet disabled; verify welcome, settings, font, branding, and language preferences.
3. Import a small personal PDF, EPUB, CBZ or ZIP that you have permission to use. Confirm original image quality, page layout, zoom, and speech bubble OCR in flight mode.
4. Enable internet and choose an appropriate translation target; tap a word, sentence and paragraph; toggle offline translation storage and verify saved text across restart in flight mode.
5. Export a full backup using Android’s Save dialog, inspect the saved file and import it. Confirm bookmarks, progress, notes and saved translations persist. Use a disposable test book before trying a large library.
6. Check native Back, orientation, keyboard, day/night themes, and local text-to-speech if your voice is installed.
7. Report device model, Android/System WebView version, exact step, and screenshot if something fails. Do not share private books or credentials in issues.

Built by Hossein Zamaninasab in collaboration with Zoro (AI assistant). The beta is not a Google Play release; production distribution requires the owner's review.
