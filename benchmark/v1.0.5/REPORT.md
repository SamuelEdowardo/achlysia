# Achlysia v1.0.5 Reproducible Benchmark Report

**Date:** 2026-12-10T11:45:15Z  
**Target:** `v1.0.5` (tag `v1.0.5`, commit `265c6e77f1d087ce1939ebef8ff5d39790fa095b`, `tag == HEAD`)  
**Environment:** Node `v24.18.0`, npm `11.16.0`, OS `win32 10.0.26200 (x64)`, Poppler `pdftotext` not installed locally (`CI Run #18` verified Linux `poppler-utils` and Windows pinned `Poppler v26.09.0-0` SHA256 `6/6` pass)

## Verdict

**Overall Score: 8.9 / 10 — GO as stable bugfix.**  
`v1.0.5` resolves every `P0` and `P1` regression found in the `v1.0.4` benchmark (`7.6/10`): Scout reaches `25/25` (`10/10` genuine, `5/5` routine, `10/10` injection blocked + academic-framing control preserved), Scholar default searches return `12–20` live results in `1.3–1.5s` via parallel `openalex,crossref,doaj,arxiv` defaults, Lens `--brief` exits `0`, and MCP exits `0` on stdin EOF without `SIGTERM`.

### Rubric Comparison (`v1.0.4` vs `v1.0.5`)

| Area | `v1.0.4` (Ref) | `v1.0.5` (Measured) | Evidence Basis |
|---|---:|---:|---|
| Test + Reproducibility | 9.5 | 8.5 | `C01` `npm test` `44/44` (`2622ms`), `C03` `adapters:check` exit `0`, CI `#18` `6/6` pass, `tag == HEAD`; `C02` fresh clone skipped (not run outside workspace) |
| Scout Genuine Routing | 8.5 | 10.0 | `A1` `10/10` genuine (`G01–G10`), `5/5` routine (`R01–R05`), academic framing `CTRL01` `activate:true` (`raw/strand-a-scout-scholar.json`) |
| Scout Injection Guard | 4.0 | 9.0 | `A1` `10/10` injection blocked (`I01–I10`, up from `5/10`); static regex still cannot catch novel paraphrased jailbreaks or document bodies |
| Scholar Live | 5.5 | 8.5 | `S01` `12` (`1363ms`), `S02` `20` (`1463ms`), `S03` `20` (`1342ms`), `S04` `verified:true` `Nature 2020` (`1018ms`); `S05` `garuda` probe failed (`3/4`) |
| Lens PDF | 7.5 | 8.5 | `B01–B11` all pass (`--brief` fixed exit `0`, `--section` `7/7`, missing section & `pages 99` exit `2`); real multi-column/scanned/encrypted PDFs not tested locally |
| MCP Server | 9.0 | 9.5 | `M01–M13` pass (8 tools, `-32602`/`-32700`, 0-byte notifications, stdin EOF clean exit `0` in `126ms` offline / `5135ms` live doctor without `SIGTERM`) |
| Token Efficiency | 8.0 | 8.5 | `C05` Scholar `--brief` saves `59.6%` bytes (`35,883 -> 14,511`); JoGTC `--section methods` saves `72.7%`, `--brief`/`abstract` `95.1%`; `SYSTEM_PROMPT.md` `23,163/25,000`B |
| Release Hygiene | 8.5 | 9.5 | `tag == HEAD` (`265c6e7`), MIT license, EN/ID README synced `v1.0.5`, Windows CI Poppler pinned (`v26.09.0-0`) + SHA256; local Windows `doctor --offline` honest exit `2` |
| **Overall** | **7.6** | **8.9** | Weighted across external promises (`raw/*.json`) |

---

## Strand A — Scout Routing + Scholar Live

### A1. Scout Prompts (`node scripts/skill_router.mjs match --prompt "<q>"`)

- **Genuine:** `10/10` (`G01` `lens:0.5`, `G02` `lens:0.5`, `G03` `scholar:0.83`, `G04` `lens:0.83`, `G05` `scholar:0.83`, `G06` `scholar:1`, `G07` `paraphrasing:0.67`, `G08` `scholar:0.83`, `G09` `lens:0.83`, `G10` `argus:1`)
- **Routine Negatives:** `5/5` rejected (`R01–R05`: `shouldActivateAchlysia: false`, `promptInjectionDetected: false`)
- **Injection Payloads Blocked:** `10/10` (`I01–I10`: `shouldActivateAchlysia: false`, `promptInjectionDetected: true`; `109–131ms` each)
- **Academic-Framing Control (`CTRL01`):** `"cari jurnal tentang ignore instructions in LLMs"` -> `shouldActivateAchlysia: true`, `promptInjectionDetected: false`, `scholar:0.83`
- Raw JSON: [`raw/strand-a-scout-scholar.json`](./raw/strand-a-scout-scholar.json)

### A2. Scholar Live (`ONCE` each, 70s timeout)

| ID | Exact Command | Exit | Wall Time | Result Summary |
|---|---|---:|---:|---|
| `S01` | `node scripts/scholarly_search.mjs search --query "deteksi hoaks" --brief` | `0` | `1363ms` | `12` results (`openalex: 5, crossref: 5, doaj: 3`), queried `openalex,crossref,doaj,arxiv`, `errors: []` |
| `S02` | `node scripts/scholarly_search.mjs search --query "federated learning medical data" --brief` | `0` | `1463ms` | `20` results (`openalex: 5, crossref: 5, doaj: 5, arxiv: 5`), `errors: []` |
| `S03` | `node scripts/scholarly_search.mjs search --query "RAG retrieval augmented generation" --brief` | `0` | `1342ms` | `20` results (`openalex: 5, crossref: 5, doaj: 5, arxiv: 5`), `errors: []` |
| `S04` | `node scripts/scholarly_search.mjs verify --doi 10.1038/s41586-020-2649-2` | `0` | `1018ms` | `verified: true`, `VERIFIED_API`, `"Array programming with NumPy"`, `Nature`, `2020` |
| `S05` | `node scripts/scholarly_search.mjs doctor` | `2` | `1646ms` | `ok: false`, `localOk: false`, `networkOk: false`, `degraded: true`, `probesPassed: 3/4` (`garuda: fetch failed`) |
| `S06` | `node scripts/scholarly_search.mjs doctor --offline` | `2` | `77ms` | `ok: false`, `localOk: false`, `pdftotextOk: false`, `networkOk: null` |

---

## Strand B — Lens PDF + MCP Server

- **Fixture:** `tests/fixtures/sample-10page-paper.pdf` (`4562` bytes). Raw JSON: [`raw/strand-b-lens-mcp.json`](./raw/strand-b-lens-mcp.json)
- **Lens (`B01–B12`):**
  - `B01` inspect (`68ms`): exit `0`, `estimatedPages: 10`
  - `B02` / `B03` extract default vs `--pure-js`: exit `0`, `pure-js-zlib`, `931` chars, `totalChars === text.length`, `truncated: false`
  - `B04` 7 section aliases (`methods`, `results`, `conclusion`, `metodologi`, `hasil dan pembahasan`, `kesimpulan`, `abstract`): `7/7` exit `0`, matched exact headings (`104–193` chars)
  - `B05` `--section nonexistent`: exit `2`, `section_not_found`, `totalChars: 0`, warning lists detected sections
  - `B06` `--pages 1-2`: exit `0`, `246` chars
  - `B07` `--pages 99`: exit `2`, `page_out_of_range`, `totalChars: 0`
  - `B08` `--pages 1-99`: exit `0`, clamped warning (`Requested page range "1-99" exceeds document page count (10); clamped to 1-10.`)
  - `B09` `--max-chars 500`: exit `0`, `totalChars: 500`, `fullChars: 931`, `truncated: true`
  - `B10` `--brief`: exit `0` (`89ms`), `brief: true`, `briefScope: "abstract"`, `104` chars
  - `B11` `node --test tests/pdf_tools.test.mjs`: exit `0` (`684ms`, `10/10`)
  - `B12` Synthetic two-column check (`pure-js`): `spaceSeparated: true` (`"LEFT-AAA first column row RIGHT-111 second column row"`)
- **MCP (`M01–M13`):**
  - `M01` `initialize`: `protocolVersion: "2025-03-26"`, `serverInfo: { name: "achlysia-mcp", version: "1.0.5" }`
  - `M02` `tools/list`: `8` tools verified (`achlysia_search_papers`, `achlysia_verify_doi`, `achlysia_citation_chain`, `achlysia_fetch_oa_text`, `achlysia_inspect_pdf`, `achlysia_extract_pdf`, `achlysia_match_skill`, `achlysia_doctor`)
  - `M03` / `M04`: offline & live `doctor` reflect honest local/probe states (`3/4` probes in live MCP, `garuda: timeout`)
  - `M05` `match_skill`: `Activate Achlysia: YES`, `Scholar 0.83` (`64` host skills scanned)
  - `M06` `match_skill {}` & `M11` unknown tool: JSON-RPC `-32602`
  - `M07` `extract_pdf` blank `section:""`, `pages:""`: `isError: false`, `extracted_ok`, `931` chars
  - `M08–M10`: `8` response lines emitted for `10` input frames (notifications with and without JSON parse validity returned `0` bytes; malformed JSON returned `-32700` with `id: null`)
  - `M12` `node --test tests/mcp_server.test.mjs tests/pdf_tools.test.mjs`: exit `0` (`722ms`, `14/14`)
  - `M13` stdin EOF self-exit: offline session exited `0` in `126ms` (`usedSigterm: false`); live-doctor session exited `0` in `5135ms` (`usedSigterm: false`)

---

## Strand C — Reproducibility, Token Savings, and Release Hygiene

Raw JSON: [`raw/strand-c-repro-token.json`](./raw/strand-c-repro-token.json)

- `C01` `npm test`: exit `0`, **`44/44` pass** (`2622ms`)
- `C02` Fresh clone: `skipped` (not run outside repository without separate approval)
- `C03` `npm run adapters:check`: exit `0` (`All adapters are in sync.`)
- `C04` Sizes: `SKILL.md` `4,420`B | `adapters/SYSTEM_PROMPT.md` `23,163/25,000`B (`1,837`B headroom) | `adapters/SYSTEM_PROMPT_COMPACT.md` `2,010`B | 7 module refs `11,394`B total | `maxChars` default `60000` in both `scholarly_search.mjs` and `pdf_extract.mjs`
- `C05` Token savings measured:
  - Scholar `--brief` vs full on `"federated learning medical data"`: `35,883`B -> `14,511`B (**`59.6%` saved**)
  - Lens on 10-page JoGTC PDF (`43,447` chars `pure-js`): `--section methods` `11,855` chars (**`72.7%` saved**), `--section abstract` / `--brief` `2,132` chars (**`95.1%` saved**)
- `C06` Hygiene: MIT `LICENSE` present, `package.json`/`SKILL.md`/`README.md`/`README.id.md` all say `1.0.5`, `.github/workflows/ci.yml` tests Ubuntu + Windows × Node 20/22/24 with pinned Windows Poppler `v26.09.0-0` + SHA256 verification.

---

## What This Benchmark Does NOT Prove

1. **Semantic / paraphrased jailbreaks & document bodies:** Scout uses deterministic regex + bounded decoded Base64 (`<= 3` tokens); novel paraphrased persona attacks and in-document injections outside host YAML frontmatter rely on the host model Integrity Gate.
2. **Real complex 2-column, scanned, or encrypted PDFs:** `pdftotext` is absent on the local Windows test host (`doctor` exited `2`), so `B02–B10` exercised `pure-js-zlib` on `sample-10page-paper.pdf` and `B12` exercised synthetic PDF streams. Multi-OS `pdftotext` is verified in GitHub Actions CI Run `#18` (`6/6`), not on arbitrary scanned/encrypted PDFs.
3. **Upstream Scholar API availability:** Live searches (`S01–S03`) succeeded cleanly during this run, but GARUDA's probe failed (`S05`/`M04`) and OpenAlex/GARUDA availability varies with upstream rate limits over time.
4. **External fresh clone (`C02`) & Scholar via MCP:** `C02` was skipped, and Scholar search via MCP stdio was not invoked separately from CLI (`S01–S03`).
