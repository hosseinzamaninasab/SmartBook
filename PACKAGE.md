# SmartBook package version 1

A package is a single binary file with extension `.smartbook`.

1. Eight ASCII bytes `SBPKG001`.
2. Unsigned 32-bit little-endian length of the UTF-8 manifest.
3. Manifest as UTF-8 JSON, capped at 32 MiB.
4. The original, unchanged book file. The legacy field name `pdfBytes` applies to every format. Omit it for a data-only backup and set `pdfBytes` to zero.

`book.id` is the lower-case SHA-256 of the entire original file. For EPUB and comic archives, `book.format` is `epub` or `cbz`. Image ZIPs keep their original bytes and use `cbz`. Omit the format for PDF. Imports verify the hash when bytes are present and verify page count through the corresponding reader for a new book. Data-only imports require an existing identical book. A plaintext JSON import can use the same schema with `pdfBytes: 0` for the currently open book.

The optional `book.language` field uses `de`, `en`, `en-comic`, `ja`, `ja-vertical`, or `ru`. The comic English mode uses `en` for online translation. Both Japanese modes use `ja` for online translation. Existing packages without a language default to German when imported into an empty library.

Example manifest fields:

```json
{
  "format":"smartbook",
  "version":1,
  "pdfBytes":0,
  "book":{"id":"<64 lowercase hex characters>","title":"My book","pages":50,
          "start":1,"toc":[[1,"Start"]],"starter":{},"cells":{},"instructions":{},"references":{}},
  "pages":[],
  "learning":[],
  "corrections":[],
  "batches":[],
  "progress":{"page":1,"visited":[1],"updated":0}
}
```

A page row has `id` (reader page number, one-based), `active` (`prepared` or `ocr`) and at least one of `prepared` and `ocr`. Each page object has `page`, `method`, and ordered `groups`. A group has `kind` (`paragraph`, `cell`, `caption` or `heading`) and ordered `words`. Each word is `[surface,left,top,width,height,confidence]` with the four box values as fractions of the displayed page. A word split across Japanese columns may add a seventh value containing the bounding boxes of its remaining fragments. Each fragment uses the same four normalized coordinates. To import a standalone page JSON add `document` equal to the open book's hash. The migration utility also supports the historical Uni Sicher identifier for the exact matching PDF.

Exact German reading-unit text keys prepared cells and exercise instructions. A reference entry requires its matching page number and `verified: true`. Personal correction IDs combine a contextual batch hash with selection mode and index. In the case of personal-data imports on top of existing data, the newer timestamp wins for matching items, including removals. A backup can restore to an empty browser, or merge into the same book. Backups have no built-in encryption.

`scripts/migrate.py` accepts a legacy directory or ZIP, optional private overlays, and SQLite. Historical failures and API credentials are excluded. Imported content is rendered as text and the package is never fetched by the application.
