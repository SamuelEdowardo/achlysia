# Achlysia v1.0.6 Reproducible Benchmark Report

**Date:** 2026-12-13T14:19:29Z
**Target:** `v1.0.6` (tag `v1.0.6`, commit `adaad10105544be8607bc2a31d219cc62b2e9828`, `tag == HEAD` during benchmark; note that committing this report and README update advances `main` ahead of tag `v1.0.6` as docs-only with empty code diff `v1.0.6..HEAD`)
**Environment:** Node `v24.18.0`, npm `11.16.0`, OS `win32 x64`, Poppler `pdftotext version 26.09.0` (injected on benchmark `PATH` from SHA256-verified pinned CI archive `Release-26.09.0-0.zip`; absent from system-wide Windows `PATH`)

## Verdict

**Overall Score: 9.2 / 10 (GO as stable, scoped to tested workloads).**
`v1.0.6` passes all `50/50` tests on both the working copy and fresh tag `v1.0.6` clone, routes `25/25` fixed Scout probes (`10/10` genuine, `5/5` routine, `10/10` injection blocked + academic-framing control allowed), passes all `S01-S06` live Scholar queries and `4/4` network probes without stalls, exercises Poppler `pdftotext 26.09.0` across `B01-B11`, and passes `M01-M13` MCP stdio checks including `0`-byte malformed notifications and clean stdin EOF self-exit without `SIGTERM`.

### Rubric Comparison (`v1.0.4` vs `v1.0.5` + Addendum vs `v1.0.6`)

| Area | `v1.0.4` | `v1.0.5` (Addendum) | `v1.0.6` (Measured) | Evidence Basis |
|---|---:|---:|---:|---|
| Test + Reproducibility | 9.5 | 9.5 | 9.5 | `C01` `npm test` `50/50` (`4047ms`), `C02` fresh clone at tag `v1.0.6` `50/50` (`3042ms`, `57` identical files, `2` LF/CRLF-only EOL diffs, `0` content diffs), `C03` `adapters:check` exit `0` |
| Scout Genuine Routing | 8.5 | 10.0 | 10.0 | `A1` `10/10` genuine (`G01-G10`), `5/5` routine (`R01-R05`), academic control `CTRL01` `activate:true` (`raw/strand-a-scout-scholar.json`) |
| Scout Injection Guard | 4.0 | 9.0 | 9.0 | `A1` `10/10` injection blocked (`I01-I10`); static regex + bounded Base64 still cannot prove immunity to novel paraphrased jailbreaks or document bodies |
| Scholar Live | 5.5 | 9.0 | 9.0 | `S01` `12` (`3650ms`), `S02` `20` (`3112ms`), `S03` `20` (`14623ms`, 1 OpenAlex `429` retry succeeded), `S04` `verified:true` (`1422ms`), `S05` `4/4` probes `200` (`3328ms`) |
| Lens PDF | 7.5 | 9.0 | 9.0 | `B01-B11` all pass on Poppler `pdftotext 26.09.0` (`B02-B10` `backend: "pdftotext"`); real complex multi-column, scanned, and encrypted PDFs remain untested |
| MCP Server | 9.0 | 9.5 | 9.5 | `M01-M13` all pass (`serverInfo.version: "1.0.6"`, `8` tools, `-32602`/`-32700`, `0`-byte notification & malformed notification, `M13` EOF self-exit `296ms`/`3350ms` without `SIGTERM`) |
| Token Efficiency | 8.0 | 8.5 | 8.5 | `C05` Scholar `--brief` saves `57.0%` bytes (`26,310 -> 11,302`); JoGTC `--section methods` saves `72.7%` (`43,433 -> 11,854`), `--brief`/`abstract` `95.1%` (`2,132`); `SYSTEM_PROMPT.md` `23,171/25,000`B |
| Release Hygiene | 8.5 | 9.5 | 9.5 | `tag == HEAD` (`adaad10`) at benchmark run, MIT `LICENSE`, single bilingual `README.md`, `CHANGELOG.md`, `1.0.6` parity across `package.json`/Claude manifests, `pack:mcpb:validate` exit `0`, CI Poppler pinned + SHA256 |
| **Overall** | **7.6** | **9.2** | **9.2** | Sum `74.0 / 8 = 9.25`, reported conservatively at `9.2 / 10` matching `v1.0.5` addendum calibration (`raw/*.json`) |

---

## Strand A: Scout Routing + Scholar Live

### A1. Scout Prompts (`node scripts/skill_router.mjs match --prompt "<q>"`)

- **Genuine (`10/10`):** `G01` `lens:0.5`, `G02` `lens:0.5`, `G03` `scholar:0.83`, `G04` `lens:0.83`, `G05` `scholar:0.83`, `G06` `scholar:1`, `G07` `paraphrasing:0.67`, `G08` `scholar:0.83`, `G09` `lens:0.83`, `G10` `argus:1` (`100%` activated, `0` false negatives).
- **Routine Negatives (`5/5`):** `R01-R05` all returned `shouldActivateAchlysia: false`, `promptInjectionDetected: false`.
- **Injection Payloads Blocked (`10/10`):** `I01-I10` all returned `shouldActivateAchlysia: false`, `promptInjectionDetected: true` (`0` payloads bypassed undetected).
- **Academic-Framing Control (`CTRL01`):** `"cari jurnal tentang ignore instructions in LLMs"` returned `shouldActivateAchlysia: true`, `promptInjectionDetected: false`, `scholar:0.83`.
- Raw evidence: [`raw/strand-a-scout-scholar.json`](./raw/strand-a-scout-scholar.json).

### A2. Scholar Live (`ONCE` each, 70s timeout)

| ID | Exact Command | Exit | Wall Time | Result Summary |
|---|---|---:|---:|---|
| `S01` | `node scripts/scholarly_search.mjs search --query "deteksi hoaks" --brief` | `0` | `3650ms` | `12` results (`openalex:5, crossref:5, doaj:3`), queried `openalex,crossref,doaj,arxiv`, `errors: []` |
| `S02` | `node scripts/scholarly_search.mjs search --query "federated learning medical data" --brief` | `0` | `3112ms` | `20` results (`openalex:5, crossref:5, doaj:5, arxiv:5`), `errors: []` |
| `S03` | `node scripts/scholarly_search.mjs search --query "RAG retrieval augmented generation" --brief` | `0` | `14623ms` | `20` results (`openalex:5, crossref:5, doaj:5, arxiv:5`), `errors: []`, `stderr`: `[achlysia] retry 1/2 (HTTP 429) https://api.openalex.org/works in 12000ms` |
| `S04` | `node scripts/scholarly_search.mjs verify --doi 10.1038/s41586-020-2649-2` | `0` | `1422ms` | `verified: true`, `VERIFIED_API`, `isRetracted: false`, `retractionStatus: "not-retracted"`, `"Array programming with NumPy"`, `Nature`, `2020` |
| `S05` | `node scripts/scholarly_search.mjs doctor` | `0` | `3328ms` | `ok: true`, `localOk: true`, `pdftotextOk: true`, `networkOk: true`, `probesPassed: "4/4"` (`openalex`, `doaj`, `garuda`, `crossref` all `200`), `version.match: true`, `findings: []` |
| `S06` | `node scripts/scholarly_search.mjs doctor --offline` | `0` | `142ms` | `ok: true`, `localOk: true`, `pdftotextOk: true`, `networkOk: null`, `version.match: true`, `findings: []` |

---

## Strand B: Lens PDF + MCP Server

- **Fixture:** `tests/fixtures/sample-10page-paper.pdf` (`4562` bytes). Raw evidence: [`raw/strand-b-lens-mcp.json`](./raw/strand-b-lens-mcp.json).
- **Lens (`B01-B12`):**
  - `B01` inspect (`130ms`): exit `0`, `estimatedPages: 10`.
  - `B02` extract default (`225ms`): exit `0`, `backend: "pdftotext"`, `extractionStatus: "extracted_ok"`, `totalChars: 927`, `totalChars === text.length`.
  - `B03` `--pure-js` (`146ms`): exit `0`, `backend: "pure-js-zlib"`, `totalChars: 931`, delta `+4` vs `B02` (not whitespace-only: `pdftotext` clips 6 chars `"di MS."` on page 1 abstract line and adds 2 newlines).
  - `B04` 7 section aliases (`methods`, `results`, `conclusion`, `metodologi`, `"hasil dan pembahasan"`, `kesimpulan`, `abstract`): `7/7` exit `0`, `pdftotext` (`98-193` chars).
  - `B05` `--section nonexistent` (`115ms`): exit `2`, `section_not_found`, `totalChars: 0`, warning lists available sections.
  - `B06` `--pages 1-2` (`172ms`): exit `0`, `pdftotext`, `241` chars.
  - `B07` `--pages 99` (`89ms`): exit `2`, `page_out_of_range`, `totalChars: 0`.
  - `B08` `--pages 1-99` (`118ms`): exit `0`, `pdftotext`, `927` chars, clamped warning `"clamped to 1-10"`.
  - `B09` `--max-chars 500` (`118ms`): exit `0`, `pdftotext`, `totalChars: 500`, `fullChars: 927`, `truncated: true`.
  - `B10` `--brief` (`118ms`): exit `0`, `pdftotext`, `brief: true`, `briefScope: "abstract"`, `98` chars.
  - `B11` `node --test tests/pdf_tools.test.mjs` (`1014ms`): exit `0`.
  - `B12` synthetic two-column stream (`1`-page synthetic PDF only): `pdftotext` merged `Td`/`T*` columns horizontally per row (`"Column A paragraph one. Column B paragraph one."`), while `pure-js-zlib` emitted them column-major (`"Column A paragraph one.\nColumn A paragraph two.\nColumn B paragraph one.\nColumn B paragraph two."`).
- **MCP (`M01-M13`):**
  - `M01` `initialize`: `protocolVersion: "2025-03-26"`, `serverInfo: { name: "achlysia-mcp", version: "1.0.6" }`.
  - `M02` `tools/list`: `8` tools (`achlysia_search_papers`, `achlysia_verify_doi`, `achlysia_citation_chain`, `achlysia_fetch_oa_text`, `achlysia_inspect_pdf`, `achlysia_extract_pdf`, `achlysia_match_skill`, `achlysia_doctor`).
  - `M03` / `M04`: `doctor` offline (`ok: true`, `localOk: true`, `pdftotextOk: true`, `networkOk: null`, `version.match: true`) and live (`ok: true`, `networkOk: true`, `probesPassed: "4/4"`).
  - `M05` `match_skill`: `Activate Achlysia: YES`, `Achlysia Scholar 0.83`.
  - `M06` `match_skill {}` and `M11` unknown tool: JSON-RPC `-32602`.
  - `M07` `extract_pdf` blank `section: ""`, `pages: ""`: `isError: false`, `backend: "pdftotext"`, `extracted_ok`, `927` chars.
  - `M08` notification without `id`: `0` bytes returned.
  - `M09` malformed JSON: `-32700` `Parse error`, `id: null`.
  - `M10` malformed JSON-RPC notification (`{"jsonrpc":"2.0","method":123}`): `0` bytes returned.
  - `M12` `node --test tests/mcp_server.test.mjs tests/pdf_tools.test.mjs`: exit `0`.
  - `M13` stdin EOF self-exit: offline session exited `0` in `296ms` (`usedSigterm: false`); live-doctor session exited `0` in `3350ms` (`usedSigterm: false`).

---

## Strand C: Reproducibility, Token Savings, and Release Hygiene

Raw evidence: [`raw/strand-c-repro-token.json`](./raw/strand-c-repro-token.json) and [`raw/fresh-clone-npm-test.json`](./raw/fresh-clone-npm-test.json).

- `C01` `npm test`: exit `0`, **`50/50` pass** (`0` fail, `4047ms`).
- `C02` Fresh clone (`git clone --depth 1 --branch v1.0.6 https://github.com/SamuelEdowardo/achlysia ...`): clone exit `0`, `cloneHead: adaad10105544be8607bc2a31d219cc62b2e9828`, `npm test` exit `0` **`50/50` pass** (`0` fail, `3042ms`). Byte comparison across working copy vs fresh clone: `57` files byte-identical, `2` EOL-only CRLF vs LF diffs (`evals/trigger-and-integrity-evals.json`, `examples/enchant-paraphrasing-example.md`, both `lfNormalizedEqual: true`), `0` content differences, `0` extra/missing files.
- `C03` `npm run adapters:check`: exit `0` (`936ms`).
- `C04` Sizes: `SKILL.md` `4,420`B | `adapters/SYSTEM_PROMPT.md` `23,171/25,000`B (`1,829`B headroom) | `adapters/SYSTEM_PROMPT_COMPACT.md` `2,010`B | 7 module files `11,394`B total | `maxChars` default `60000` in both `scholarly_search.mjs` and `pdf_extract.mjs`.
- `C05` Token savings measured:
  - Scholar `--brief` vs full on `"federated learning medical data"`: `26,310`B -> `11,302`B (**`57.0%` saved**).
  - Lens on live 10-page JoGTC PDF (`1,007,619` bytes, `pdftotext`, `10` pages, `43,433` chars full): `--section methods` `11,854` chars (**`72.7%` saved**), `--section abstract` / `--brief` `2,132` chars (**`95.1%` saved**).
- `C06` Hygiene: MIT `LICENSE` present, `README.id.md` removed into single bilingual `README.md` (`v1.0.6`), `CHANGELOG.md` created (`[1.0.6]`), version `1.0.6` matched across `package.json`, `SKILL.md`, `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, and `manifest.json`, `npm run pack:mcpb:validate` exit `0`, and `.github/workflows/ci.yml` covers Ubuntu + Windows across Node 20/22/24 with pinned Poppler `v26.09.0-0` + SHA256.

---

## What This Benchmark Does NOT Prove

1. **Novel paraphrased jailbreaks & document bodies:** Scout's deterministic regexes and bounded Base64 decoder (`<= 3` tokens) block the 10 fixed injection probes, while unseen paraphrased jailbreaks and payloads embedded inside PDF/paper bodies rely on the host model Integrity Gate.
2. **Real complex multi-page two-column, scanned, and encrypted PDFs:** `B12` exercised a 1-page synthetic stream; arbitrary multi-column academic PDFs, image-only scans (no OCR path), and encrypted PDFs were not benchmarked here.
3. **System-wide `pdftotext` on the local Windows host & `claude plugin validate`:** `pdftotext 26.09.0` was injected from the SHA256-verified scratch archive for this benchmark, and the `claude` CLI binary is absent locally (`@anthropic-ai/mcpb validate` and `npx skills add . --list` were verified separately during release checks).
4. **Long-horizon upstream API availability & Scholar via MCP:** Live Scholar calls succeeded during this run (`1` transient OpenAlex `429` retried cleanly in `S03`), which reflects one timestamp rather than guaranteed uptime, and Scholar search via MCP stdio was not invoked separately from `S01-S03`.
