# Optional private AI reader

This single-user Node 24 server listens on 127.0.0.1 only. Keep it on your own computer. Do not expose it to a network, proxy it or tunnel it. The public GitHub Pages app does not have this service. The private origin has separate browser storage. Use a book backup to move data.

1. Build with `npm run build`.
2. Inject these environment variables into the server process using your local secret manager. Never put secrets in frontend files, build variables, shell history or the repository.
   - `BW_PROVIDER` selects `openai`, `claude` or `gemini`.
   - `BW_MODEL` selects a provider model ID. Use a vision model for images.
   - `BW_KEY` is the provider credential.
   - `BW_PASSWORD` is a separate, random local password of at least 20 ASCII characters.
   - `BW_DAILY_LIMIT` is a positive integer number of requests. Set a provider spending cap separately.
3. Run `node scripts/serve.mjs`, open http://127.0.0.1:8765/SmartBook/ and sign in as `reader`. Use a separate port via SMARTBOOK_PORT for a clean browser origin if switching from the ordinary local reader.
4. Choose different source and target languages. Select text and choose **AI translation**, or choose **Read bubble with AI** and drag a box. Review the exact crop or text before sending. The result is a separate suggestion. Save a correction manually if it is useful.

Each send may cost money. Requests are limited to one at a time and at least two seconds apart. Each attempt reserves one request, including failures. Only UTC dates, request counts and returned token totals persist in usage.sqlite. The server does not log prompts or responses. A provider may retain content according to its own terms. Closing the dialog cannot cancel charges already incurred. MyMemory remains a separate preference. Disable it for private AI-only use. No automatic AI fallback.
