# Achlysia v1.0.5 Benchmark Addendum

Date: 2026-12-11
Scope: targeted follow-up covering C02 fresh clone, Scholar live S01-S06, and the Lens probes via Poppler. Scout and MCP were not re-run, and [REPORT.md](./REPORT.md) was left unmodified.
Environment: Node `v24.18.0`, Windows `win32 x64`, Poppler `pdftotext version 26.09.0` (pinned CI archive `Release-26.09.0-0.zip`, SHA256 `7A6F256A0DDF7536182246A5733331BF4677CBCC34F4663774947AD34556C8D0` verified). The archive was extracted to an external scratch directory and injected per process via `PATH`, not installed system-wide. PowerShell `Expand-Archive` emitted a `Write-Progress` console error during extraction, while extraction finished and `pdftotext -v` ran cleanly.

## Release Hygiene Note

Tag `v1.0.5` points to commit `265c6e77f1d087ce1939ebef8ff5d39790fa095b` (`git rev-parse v1.0.5^{commit}`, exit `0`), while repository `HEAD` is at `865b46dd7ada68a60ea5a2a078542949b2b52821` (`git rev-parse HEAD`, exit `0`). Running `git describe --tags --exact-match HEAD` exits `128` (`fatal: no tag exactly matches '865b46dd7ada68a60ea5a2a078542949b2b52821'`).

`git diff --stat v1.0.5 HEAD` touches 8 files (`1810 insertions(+)`): `README.md`, `README.id.md`, `benchmark/achlysia-benchmark-prompt.md`, `benchmark/v1.0.5/REPORT.md`, `benchmark/v1.0.5/run-benchmark.sh`, and the three JSON files under `benchmark/v1.0.5/raw/`. `git diff --stat v1.0.5 HEAD -- scripts tests adapters references SKILL.md package.json .github evals examples` returns empty output (exit `0`), confirming the code diff between `v1.0.5` and `HEAD` is empty. `HEAD` is a docs-only commit created after tag `v1.0.5`. That is not a release defect and is recorded here for transparency. No tag was moved and no `v1.0.6` tag was cut.

## C02 Fresh Clone Reproducibility

| Check | Command | Exit | Duration | Result |
|---|---|---:|---:|---|
| Clone tag `v1.0.5` | `git clone --depth 1 --branch v1.0.5 https://github.com/SamuelEdowardo/achlysia ...` | `0` | `1929ms` | Clone `HEAD` `265c6e77f1d087ce1939ebef8ff5d39790fa095b` (annotated tag object `be50d24...` note printed) |
| Test suite in clone | `npm test` (sandboxed, no Poppler) | `0` | `6233ms` | `44/44` pass, `0` fail (`node:test` `duration_ms 2757.2132`) |
| Byte comparison | SHA256 across clone vs `git ls-files` | `0` | - | `39` files byte-identical, `4` differing, `6` only in working copy, `0` only in clone |

Byte-comparison breakdown (`raw/fresh-clone-npm-test.json`):

- `README.md` and `README.id.md` differ in content, matching the post-tag documentation commit.
- `evals/trigger-and-integrity-evals.json` and `examples/enchant-paraphrasing-example.md` differ in bytes only because the working tree has CRLF while the fresh clone has LF (`lfNormalizedEqual: true` for both, and `git diff --stat v1.0.5 HEAD` confirms identical committed blobs).
- The 6 files present only in the working copy are `benchmark/achlysia-benchmark-prompt.md`, `benchmark/v1.0.5/REPORT.md`, `benchmark/v1.0.5/run-benchmark.sh`, and the three pre-existing `benchmark/v1.0.5/raw/*.json` files.

## Scholar Live Second Sample (S01-S06)

Each live command ran once in sequence with a 70s timeout and without Poppler on `PATH`, matching the original setup. This is a second live sample at a different timestamp (`2026-12-11`), not a replacement for the `2026-12-10` run. The runner's first summary pass mis-read `S04` `title`/`venue`/`year` and `S05`/`S06` probe fields; those summary fields were re-parsed afterward from the captured `stdout` of the same single run without repeating any live call.

| ID | Original (`2026-12-10`) | Addendum (`2026-12-11`) | Wall Time (Orig / Add) | Notes and Verbatim Warnings/Errors |
|---|---|---|---:|---|
| `S01` | `12` (`openalex:5, crossref:5, doaj:3`) | `8` (`crossref:5, doaj:3`), exit `0` | `1363ms` / `16452ms` | `openalex` `HTTP 429 (Retry-After=35; retry wait 35000ms exceeds per-source 30000ms cap)`; `arxiv` `HTTP 429 (aborted 721ms retry: other sources already returned results)`; warning: `Partial results returned: openalex (HTTP 429 (Retry-After=35; retry wait 35000ms exceeds per-source 30000ms cap)); arxiv (HTTP 429 (aborted 721ms retry: other sources already returned results))` |
| `S02` | `20` (`5/5/5/5`) | `20` (`openalex:5, crossref:5, doaj:5, arxiv:5`), exit `0` | `1463ms` / `26198ms` | `errors: []`; `stderr` recorded arXiv `retry 1/2 (HTTP 429)` and `retry 2/2 (network)` |
| `S03` | `20` (`5/5/5/5`) | `10` (`crossref:5, doaj:5`), exit `0` | `1342ms` / `2727ms` | `openalex` `HTTP 429 (Retry-After=37; retry wait 37000ms exceeds per-source 30000ms cap)`; `arxiv` `HTTP 429 (aborted 749ms retry: other sources already returned results)`; warning: `Partial results returned: openalex (HTTP 429 (Retry-After=37; retry wait 37000ms exceeds per-source 30000ms cap)); arxiv (HTTP 429 (aborted 749ms retry: other sources already returned results))` |
| `S04` | `verified:true`, `VERIFIED_API`, `Array programming with NumPy`, `Nature`, `2020` | `verified:true`, `VERIFIED_API`, `Array programming with NumPy`, `Nature`, `2020`, exit `0` | `1018ms` / `2179ms` | `errors: []` |
| `S05` | exit `2`, `networkOk:false`, probes `3/4` (`garuda` failed) | exit `2`, `ok:false`, `networkOk:true`, probes `4/4` (`doaj`, `openalex`, `crossref`, `garuda` all `200`) | `1646ms` / `7542ms` | `ok:false` solely because `pdftotext` was absent from `PATH` |
| `S06` | exit `2`, `ok:false`, `pdftotextOk:false`, `networkOk:null` | exit `2`, `ok:false`, `pdftotextOk:false`, `networkOk:null` | `77ms` / `123ms` | Matches original offline baseline without Poppler |

In this sample, OpenAlex returned `429` with `Retry-After` above the `30000ms` per-source cap on 2 of 3 searches (`S01` and `S03`), and the `v1.0.5` fallback still returned `8` and `10` results from Crossref and DOAJ with explicit partial-result warnings naming `openalex` and the `Retry-After` values. No call stalled past `30s`, though `S01` (`16452ms`) and `S02` (`26198ms`) ran slower than the `2026-12-10` sample (`1.3-1.5s`).

## Lens via Poppler (`pdftotext version 26.09.0`)

All Lens extraction probes below exercised `backend: "pdftotext"` except `B01` (`pdf_inspect.mjs`) and `B03` (`--pure-js`). All `B01-B11` contracts passed.

| Probe | Command Summary | Exit | Duration | Backend | Key Result | Contract |
|---|---|---:|---:|---|---|---|
| `B01` | `pdf_inspect.mjs sample-10page-paper.pdf` | `0` | `142ms` | - | `estimatedPages: 10` | Pass |
| `B02` | `pdf_extract.mjs sample-10page-paper.pdf` | `0` | `389ms` | `pdftotext` | `totalChars: 927`, `totalChars === text.length` | Pass |
| `B03` | `pdf_extract.mjs sample-10page-paper.pdf --pure-js` | `0` | `271ms` | `pure-js-zlib` | `totalChars: 931`, delta `+4` vs `B02` (not whitespace-only) | Pass |
| `B04` | `--section` x 7 (`methods`, `results`, `conclusion`, `metodologi`, `"hasil dan pembahasan"`, `kesimpulan`, `abstract`) | `0` | `215-296ms` | `pdftotext` | `7/7` matched: `methods`/`metodologi` `184`, `results`/`hasil dan pembahasan` `193`, `conclusion`/`kesimpulan` `167`, `abstract` `98` | Pass |
| `B05` | `--section nonexistent` | `2` | `236ms` | `pdftotext` | `section_not_found`, `totalChars: 0`, warning lists available sections | Pass |
| `B06` | `--pages 1-2` | `0` | `227ms` | `pdftotext` | `extracted_ok`, `totalChars: 241` | Pass |
| `B07` | `--pages 99` | `2` | `134ms` | `pdftotext` | `page_out_of_range`, `totalChars: 0` | Pass |
| `B08` | `--pages 1-99` | `0` | `225ms` | `pdftotext` | `extracted_ok`, `totalChars: 927`, warning `clamped to 1-10` | Pass |
| `B09` | `--max-chars 500` | `0` | `246ms` | `pdftotext` | `totalChars: 500`, `fullChars: 927`, `truncated: true` | Pass |
| `B10` | `--brief` | `0` | `254ms` | `pdftotext` | `brief: true`, `briefScope: "abstract"`, `totalChars: 98` | Pass |
| `B11` | `node --test tests/pdf_tools.test.mjs` | `0` | `1640ms` | - | `10/10` pass (`0` fail) | Pass |
| Suite | `npm test` (Poppler on `PATH`) | `0` | `5293ms` | - | `44/44` pass (`0` fail) | Pass |
| Doctor | `scholarly_search.mjs doctor --offline` (Poppler on `PATH`) | `0` | - | - | `ok: true`, `localOk: true`, `pdftotextOk: true`, `networkOk: null` | Pass |

Two backend differences appeared on this fixture and synthetic check (neither breaks a contract, so no deduction is applied, and both are worth checking in a later release):

1. On `sample-10page-paper.pdf` (`B02` vs `B03`), `pdftotext` returned `927` chars (matching the `927`-char fixture figure noted earlier) while `pure-js-zlib` returned `931` chars. The difference is not whitespace-only: `pdftotext` truncates the page 1 abstract line at `"berisiko menja"`, dropping `"di MS."` (6 chars), while adding 2 extra blank newlines (`931 - 6 + 2 = 927`).
2. For `B12` (synthetic two-column stream from `tests/pdf_tools.test.mjs` wrapped in a minimal valid PDF), header and single-line Tm rows matched in both backends, while the `Td`/`T*` paragraph blocks differed in reading order: `pdftotext` merged rows horizontally (`"Column A paragraph one. Column B paragraph one.\nColumn A paragraph two. Column B paragraph two."`), whereas `pure-js-zlib` emitted them column-major (`"Column A paragraph one.\nColumn A paragraph two.\nColumn B paragraph one.\nColumn B paragraph two."`). This test is synthetic and proves nothing about real two-column papers.

## Score Recomputation

[REPORT.md](./REPORT.md) does not document its weighting formula (its 8 area scores sum to `72.0`, an unweighted mean of `9.0`, while its reported overall score is `8.9`). To keep the recomputation transparent, this addendum computes `overall_new = 8.9 + (sum of area deltas) / 8`, rounded half up to 1 decimal place.

| Area | Original (`REPORT.md`) | Addendum | Delta | Basis |
|---|---:|---:|---:|---|
| Test + Reproducibility | `8.5` | `9.5` | `+1.0` | C02 ran at tag `v1.0.5` (`265c6e7`): `44/44` pass; only content diffs are expected docs files; 2 CRLF-only files have identical committed blobs |
| Scout Genuine Routing | `10.0` | `10.0` | `0.0` | Unchanged (not re-run) |
| Scout Injection Guard | `9.0` | `9.0` | `0.0` | Unchanged (not re-run) |
| Scholar Live | `8.5` | `9.0` | `+0.5` | `S01-S03` all returned results without `>30s` stalls, `S04` verified `VERIFIED_API`, `S05` passed `4/4` probes; `S01`/`S03` OpenAlex `429` handled by Crossref+DOAJ fallback |
| Lens PDF | `8.5` | `9.0` | `+0.5` | Poppler `pdftotext 26.09.0` exercised; all `B01-B10` contracts held and `B11` passed (`10/10`) |
| MCP Server | `9.5` | `9.5` | `0.0` | Unchanged (not re-run) |
| Token Efficiency | `8.5` | `8.5` | `0.0` | Unchanged (not re-run) |
| Release Hygiene | `9.5` | `9.5` | `0.0` | Unchanged (`tag != HEAD` documented as post-tag docs commit with empty code diff; no deduction) |
| **Overall** | **8.9** | **9.2** | **+0.3** | `8.9 + (+2.0 / 8) = 9.15`, rounded half up to `9.2` (unweighted mean moves `9.0 -> 9.25`) |

Verdict: **GO as stable: the fresh clone at tag `v1.0.5` reproduces `44/44` and the live Scholar fallback returned results while OpenAlex was rate-limited.**

## What This Addendum Does NOT Prove

- Scout and MCP were not re-run in this addendum.
- Real complex multi-page two-column, scanned, and encrypted PDFs remain untested (`B12` used a synthetic 1-page stream).
- Two live Scholar samples do not establish availability over time, and search latency varied (`1.3-1.5s` in the original run vs `2.7-26.2s` here).
- Scholar queries through MCP stdio were not tested separately.
- Token-saving measurements (`C05`) were not re-run.
- Poppler `pdftotext` was exercised on Windows only and on one fixture plus one synthetic PDF.

## Raw Evidence

- [`raw/addendum-hygiene.json`](./raw/addendum-hygiene.json)
- [`raw/fresh-clone-npm-test.json`](./raw/fresh-clone-npm-test.json)
- [`raw/addendum-scholar-live.json`](./raw/addendum-scholar-live.json)
- [`raw/addendum-lens-poppler.json`](./raw/addendum-lens-poppler.json)
