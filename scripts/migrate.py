"""Convert a SmartBook Python-era folder or ZIP into a private, version-1 package."""
import argparse
import ast
import hashlib
import json
from pathlib import Path, PurePosixPath
import re
import shutil
import sqlite3
import struct
import tempfile
import zipfile

MAGIC = b"SBPKG001"
LEGACY_BOOK = "c2425f3be07a9f6967e7ca8996261b3c31ed18bfbc15517bc64eddb2a717ea7f"



class Legacy:
    def __init__(self, path):
        self.path = path
        self.zip = zipfile.ZipFile(path) if path.is_file() else None
        self.prefix = ""
        if self.zip:
            roots = [n for n in self.zip.namelist()
                     if PurePosixPath(n).name == "book.pdf" and not n.endswith("/")]
            if len(roots) != 1:
                raise ValueError("Archive must contain exactly one book.pdf")
            self.prefix = roots[0].removesuffix("book.pdf")

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        if self.zip:
            self.zip.close()

    def exists(self, name):
        return self.prefix + name in self.zip.namelist() if self.zip else (self.path / name).is_file()

    def open(self, name):
        return self.zip.open(self.prefix + name) if self.zip else (self.path / name).open("rb")

    def read(self, name, default=None):
        if not self.exists(name):
            return default
        with self.open(name) as stream:
            return json.load(stream)

    def pages(self, directory):
        names = self.zip.namelist() if self.zip else (str(p.relative_to(self.path))
                                                         for p in (self.path / directory).glob("*.json"))
        expression = re.compile(re.escape(self.prefix + directory) + r"/(\d+)\.json$")
        return sorted(int(match[1]) for name in names if (match := expression.fullmatch(name)))


def digest(value, *, compact=False, sorted_keys=False, ascii_only=False):
    settings = {"ensure_ascii": ascii_only, "sort_keys": sorted_keys}
    if compact:
        settings["separators"] = (",", ":")
    return hashlib.sha256(json.dumps(value, **settings).encode()).hexdigest()


def joined(words, modern=False):
    pattern = r"(?<=[^\W\d_])-\s+(?=[a-zäöüß])" if modern else r"(?<=\w)-\s+(?=[a-zäöüß])"
    return re.sub(pattern, "", " ".join(words))


def segment(words):
    sentences, current = [], []
    for index, token in enumerate(words):
        current.append(index)
        if re.search(r'[.!?][»“”"]?$', token) and not re.fullmatch(
                r'(?:z|B|bzw|usw|ca|etw|jdn|jdm|Nr|\d+)\.', token, re.I):
            sentences.append(current)
            current = []
    if current:
        sentences.append(current)
    return sentences


def units(data, modern=False):
    groups = data["groups"]
    for index, group in enumerate(groups):
        words = [word[0] for word in group["words"]]
        ids = segment(words)

        def content(offset):
            j = index + offset
            return joined([w[0] for w in groups[j]["words"]], modern) if 0 <= j < len(groups) else ""

        yield {"page": data["page"], "kind": group["kind"], "before": content(-1), "after": content(1),
               "sentences": [joined([words[i] for i in sentence], modern) for sentence in ids], "words": words}


def recover_sqlite(legacy, pages, db_path, configs):
    with legacy.open("engine.py") as source:
        tree = ast.parse(source.read().decode("utf-8"))
    prompt = next(ast.literal_eval(statement.value) for statement in tree.body
                  if isinstance(statement, ast.Assign) and any(
                      isinstance(target, ast.Name) and target.id == "PROMPT" for target in statement.targets))
    edits, batches, found_edits, found_batches = [], {}, set(), set()
    with sqlite3.connect(Path(db_path).resolve().as_uri() + "?mode=ro", uri=True) as db:
        tables = {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        cached = {key: (json.loads(value), tokens) for key, value, tokens in
                  db.execute("SELECT key,result,tokens FROM cache")} if "cache" in tables else {}
        corrections = {key: json.loads(value) for key, value in
                       db.execute("SELECT key,value FROM edits")} if "edits" in tables else {}
    for page in pages:
        variants = [page.get("prepared"), page.get("ocr")]
        if not cached and not corrections:
            break
        for data in filter(None, variants):
            for old, new in zip(units(data), units(data, modern=True)):
                modern_id = digest(new, compact=True)
                for mode, count in (("word", len(old["words"])), ("sentence", len(old["sentences"])),
                                    ("paragraph", 1)):
                    for index in range(count):
                        key = digest([page["id"], old, mode, index])
                        if key in corrections:
                            edits.append({**corrections[key], "id": f"{modern_id}:{mode}:{index}", "updated": 1})
                            found_edits.add(key)
                for model, endpoint in configs:
                    key = digest([prompt, old, model, endpoint], sorted_keys=True, ascii_only=True)
                    if key in cached:
                        result, tokens = cached[key]
                        batches.setdefault(modern_id, {"id": modern_id, "result": result, "tokens": tokens, "updated": 1})
                        found_batches.add(key)
    print(f"SQLite: {len(found_edits)}/{len(corrections)} corrections and "
          f"{len(found_batches)}/{len(cached)} batches matched. The original database is retained.")
    return edits, list(batches.values()), len(corrections) + len(cached) - len(found_edits) - len(found_batches)


def migrate(args, legacy, scratch):
    pdf_path = scratch / "original.pdf"
    with legacy.open("book.pdf") as source, pdf_path.open("wb") as target:
        shutil.copyfileobj(source, target)
    with pdf_path.open("rb") as stream:
        file_id = hashlib.file_digest(stream, "sha256").hexdigest()
    is_unisicher = file_id == LEGACY_BOOK
    count = args.pages or (284 if is_unisicher else None)
    if not count:
        raise ValueError("Specify --pages for a different book")
    pages = []
    for index in sorted(set(legacy.pages("prepared") + legacy.pages("data"))):
        prepared = legacy.read(f"prepared/{index}.json")
        ocr = legacy.read(f"data/{index}.json")
        row = {"id": index, "active": "ocr" if ocr else "prepared"}
        if prepared:
            row["prepared"] = prepared
        if ocr:
            row["ocr"] = ocr
        pages.append(row)
    if args.prepared_overlay:
        by_page = {row["id"]: row for row in pages}
        for path in sorted(args.prepared_overlay.glob("*.json")):
            prepared = json.loads(path.read_text(encoding="utf-8"))
            index = prepared["page"]
            if not isinstance(index, int) or not 1 <= index <= count:
                raise ValueError(f"Invalid prepared page: {path.name}")
            row = by_page.setdefault(index, {"id": index, "active": "prepared"})
            row["prepared"] = prepared
        pages = [by_page[index] for index in sorted(by_page)]
    corrections, batches = [], []
    db = args.sqlite
    if not db and legacy.exists("study.sqlite3"):
        db = scratch / "study.sqlite3"
        for name in ("study.sqlite3", "study.sqlite3-wal", "study.sqlite3-shm"):
            if legacy.exists(name):
                with legacy.open(name) as source, (scratch / name).open("wb") as target:
                    shutil.copyfileobj(source, target)
    if db:
        configs = args.cache_provider or [("gpt-4.1-mini", "https://api.openai.com/v1")]
        corrections, batches, missing = recover_sqlite(legacy, pages, db, configs)
        if missing and not args.allow_partial_sqlite:
            raise ValueError("Unmatched data. Supply previous provider settings or explicitly allow a partial SQLite migration.")
    cells = legacy.read("cells.json", {})
    if args.cells_overlay:
        cells.update(json.loads(args.cells_overlay.read_text(encoding="utf-8")))
    metadata = json.loads(args.metadata.read_text(encoding="utf-8")) if args.metadata else {}
    manifest = {
        "format": "smartbook", "version": 1, "pdfBytes": 0 if args.data_only else pdf_path.stat().st_size,
        "book": {"id": file_id, "title": args.title or metadata.get("title", "SmartBook"),
                 "pages": count, "toc": metadata.get("toc", []),
                 "start": 8 if is_unisicher else 1, "starter": legacy.read("starter.json", {}),
                 "cells": cells, "instructions": legacy.read("instructions.json", {}),
                 "references": json.loads(args.references.read_text(encoding="utf-8")) if args.references else {}},
        "pages": pages, "corrections": corrections, "batches": batches,
        "learning": json.loads(args.learning_json.read_text(encoding="utf-8")) if args.learning_json else [],
    }
    if args.last_page:
        if not 1 <= args.last_page <= count:
            raise ValueError("Last page is out of range")
        manifest["progress"] = {"page": args.last_page, "visited": [args.last_page], "updated": 1}
    encoded = json.dumps(manifest, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode("utf-8")
    if len(encoded) > 32 * 2**20:
        raise ValueError("Metadata exceeds the supported package size")
    args.output.parent.mkdir(exist_ok=True, parents=True)
    with args.output.open("xb") as target:
        target.write(MAGIC + struct.pack("<I", len(encoded)) + encoded)
        if not args.data_only:
            with pdf_path.open("rb") as stream:
                shutil.copyfileobj(stream, target)
    print(f"{len(pages)} processed pages, {len(cells)} prepared cells; PDF SHA-256 {file_id}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("legacy", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--sqlite", type=Path, help="Closed legacy SQLite database, with any WAL alongside")
    parser.add_argument("--cache-provider", nargs=2, metavar=("MODEL", "BASE_URL"), action="append")
    parser.add_argument("--allow-partial-sqlite", action="store_true")
    parser.add_argument("--last-page", type=int)
    parser.add_argument("--pages", type=int)
    parser.add_argument("--title")
    parser.add_argument("--metadata", type=Path, help="Private JSON object with title and toc")
    parser.add_argument("--prepared-overlay", type=Path, help="Directory with additional prepared page JSON files")
    parser.add_argument("--learning-json", type=Path, help="Version-1 learning row array")
    parser.add_argument("--references", type=Path, help="Private JSON dictionary of verified source matches")
    parser.add_argument("--cells-overlay", type=Path, help="Private additions or corrections to legacy cell translations")
    parser.add_argument("--data-only", action="store_true")
    args = parser.parse_args()
    with Legacy(args.legacy) as legacy, tempfile.TemporaryDirectory() as temp:
        migrate(args, legacy, Path(temp))


if __name__ == "__main__":
    main()
