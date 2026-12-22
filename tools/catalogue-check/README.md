# Catalogue check

Keeps `src/questions.js` honest against the **official Kanton Zürich Grundkenntnistest
question catalogue** — bound to the canton's *own* current PDF, so we can re-verify
quickly whenever they republish it without re-inventing the comparison each time.

Two steps: **extract** the official PDF into a stable format, then **validate** our
question set against it. A third command confirms the snapshot is still the live file.

## Files

| file | what it is |
| --- | --- |
| `source.json` | Single source of truth for *where* the catalogue lives: the canton's own `pdf_url` (zh.ch) and the human `page_url`. Both scripts read it. |
| `extract.py` | Downloads the PDF from `source.json` (or takes a local path) and writes `official-catalogue.txt` (raw text) + `official-catalogue.json` (structured `{n, section, level, question, options[], answer, image}` plus a `_meta` provenance block: `source_url`, `sha256`, `bytes`, `http_last_modified`, `extracted_at`). |
| `validate.mjs` | Compares everything a test-taker reads in German: each question, all four options, their order, the correct answer, and the section/level. Only case, spacing and punctuation are ignored. Exits non-zero on any difference not listed in `EXCEPTIONS`. Prints the snapshot's provenance on every run. |
| `check-source.mjs` | Fetches the live PDF at `source.json`'s `pdf_url` and compares it to the snapshot's recorded fingerprint (size + last-modified, or sha256 with `--hash`). Tells you if the canton has republished the catalogue. |
| `official-catalogue.txt` / `.json` | The committed snapshot of the official catalogue (regenerate with `extract.py`). |

## How the catalogue marks answers

Each question has four options `a) … b) … c) … d)` followed by a line
`Richtige Antwort: a|b|c|d` giving the correct one. A few picture questions
(flag / arms / map) print their options as images on one combined `a) b) c) d)` label
line and carry no option text — they are flagged `"image": true` and validated by
**answer index** rather than wording.

> Note: an older/mirror edition of the catalogue instead marked the correct option with
> a check mark (✔, U+2714) and the others with a private-use checkbox glyph. The current
> canton PDF (this tool's source) uses the explicit `Richtige Antwort:` line, which is
> what `extract.py` parses.

## Refresh + run

```bash
pip install pymupdf
# 1. Extract straight from the official zh.ch source (no argument needed):
python tools/catalogue-check/extract.py          # Windows: py tools\catalogue-check\extract.py
#    (or pass a local PDF path to extract from a file you already have)
# 2. Validate our question set against it:
npm run check:catalogue
# 3. Confirm the snapshot is still the live official file:
npm run check:catalogue:source            # add -- --hash for a byte-exact sha256 check
```

`validate.mjs` exits `1` if `DIFFERENCES > 0` and prints our text next to the official text
for each one. Fix `src/questions.js` to the official wording. The only reason to add an
entry to `EXCEPTIONS` is a typo in the official PDF. An entry holds both the official text
and our corrected text, so it stops applying if either one changes.

The check covers German only. English sits next to it in `questions.js` and has to be
updated by hand, as do the ten other languages in `src/<lang>.js`.

## Source

- Official page: <https://www.zh.ch/de/migration-integration/einbuergerung/grundkenntnistest.html>
- Catalogue PDF (canton's own, canonical — also in `source.json`):
  <https://www.zh.ch/content/dam/zhweb/bilder-dokumente/themen/migration-integration/einbuergerung/gkt/grundkenntnistest_kanton_zuerich.pdf>

## Current known state (snapshot in this repo)

Compared with the canton's current PDF (last-modified 2025-05-15) on 2026-12-22:
**350 questions, 0 differences.** The three picture questions (55, 110, 289) are checked
by answer letter only, because the PDF has no text for their options.

- Six typos in the official PDF are corrected on purpose: 5 d, 129 a, 129 b, 136 (question),
  167 d and 211 c. See `EXCEPTIONS`.
- **id175 (retirement age)** is `65 Jahre bei Frauen und Männern`. A different 65-page edition
  has the pre-reform 64/65, which is where an earlier wrong edit came from.
- Until 2026-12-22 some German texts were shortened versions of the official ones (18
  questions and 38 options). All twelve languages now carry the full wording. Only the German
  is checked against the PDF; the translations are not covered by `validate.mjs`.
