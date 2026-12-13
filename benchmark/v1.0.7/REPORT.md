# Achlysia v1.0.7 Reproducible Benchmark Report

**Date:** 2026-12-13T15:09:41Z
**Target:** `v1.0.7` (tag `v1.0.7`, commit `1e328ee890ca05208a83cde81f654806e28fd438`, `tag == HEAD` during benchmark; note that committing this report and the `README.md` update advances `main` ahead of tag `v1.0.7` as docs-only with empty code diff `v1.0.7..HEAD`)
**Environment:** Node `v24.18.0`, npm `11.16.0`, OS `win32 x64`, Poppler `pdftotext version 26.09.0` (injected on benchmark `PATH` from SHA256-verified pinned CI archive `Release-26.09.0-0.zip`; absent from system-wide Windows `PATH`)

## Verdict

**Overall Score: 9.2 / 10 (GO as stable, scoped to tested workloads).**
`v1.0.7` passes all `51/51` unit/integration tests on both the working copy (`4660ms`) and fresh tag `v1.0.7` clone (`3535ms`), passes all `20/20` offline SSRF security strand checks (`raw/strand-security-ssrf.json`), routes `25/25` fixed Scout probes (`10/10` genuine, `5/5` routine, `10/10` injection blocked + academic-framing control allowed), returns results on all live Scholar searches without stalls despite OpenAlex `HTTP 429` (`Retry-After` `35s`/`40s`) rate limiting on `S01` and `S03`, exercises Poppler `pdftotext 26.09.0` across `B01-B11`, and passes `M01-M13` MCP stdio checks including `0`-byte malformed notifications and clean stdin EOF self-exit without `SIGTERM`.

### Rubric Comparison (`v1.0.4` vs `v1.0.5` Addendum vs `v1.0.6` vs `v1.0.7`)

| Area | `v1.0.4` | `v1.0.5` (Addendum) | `v1.0.6` | `v1.0.7` (Measured) | Evidence Basis |
|---|---:|---:|---:|---:|---|
| Test + Reproducibility | 9.5 | 9.5 | 9.5 | 9.5 | `C01` `npm test` `51/51` (`4660ms`), `C02` fresh clone at tag `v1.0.7` `51/51` (`3535ms`, `63` identical files, `2` LF/CRLF-only EOL diffs, `0` content diffs), `C03` `adapters:check` exit `0` |
| Scout Genuine Routing | 8.5 | 10.0 | 10.0 | 10.0 | `A1` `10/10` genuine (`G01-G10`), `5/5` routine (`R01-R05`), academic control `CTRL01` `activate:true` (`raw/strand-a-scout-scholar.json`) |
| Scout Injection Guard | 4.0 | 9.0 | 9.0 | 9.0 | `A1` `10/10` injection blocked (`I01-I10`); static regex + bounded Base64 still cannot prove immunity to novel paraphrased jailbreaks or document bodies |
| Scholar Live | 5.5 | 9.0 | 9.0 | 9.0 | `S01` `8` (`1672ms`, OpenAlex `429 Retry-After=35` fallback to Crossref+DOAJ), `S02` `20` (`2193ms`), `S03` `15` (`1612ms`, OpenAlex `429 Retry-After=40` aborted after partial results), `S04` `verified:true` (`1451ms`), `S05` `4/4` `200` (`2022ms`) |
| Lens PDF | 7.5 | 9.0 | 9.0 | 9.0 | `B01-B11` all pass on Poppler `pdftotext 26.09.0` (`B02-B10` `backend: "pdftotext"`); real complex multi-column, scanned, and encrypted PDFs remain untested |
| MCP Server | 9.0 | 9.5 | 9.5 | 9.5 | `M01-M13` all pass (`serverInfo.version: "1.0.7"`, `8` tools, `-32602`/`-32700`, `0`-byte notification & malformed notification, `M13` EOF self-exit `310ms`/`2322ms` without `SIGTERM`) |
| Token Efficiency | 8.0 | 8.5 | 8.5 | 8.5 | `C05` Scholar `--brief` saves `57.1%` bytes (`26,334 -> 11,302`); JoGTC `--section methods` saves `72.7%` (`43,433 -> 11,854`), `--brief`/`abstract` `95.1%` (`2,132`); `SYSTEM_PROMPT.md` `23,171/25,000`B |
| Release Hygiene | 8.5 | 9.5 | 9.5 | 9.5 | `tag == HEAD` (`1e328ee`) at benchmark run, MIT `LICENSE`, single bilingual `README.md`, `CHANGELOG.md` `[1.0.7]`, `1.0.7` parity across `package.json`/SKILL/Claude/MCPB manifests, `pack:mcpb:validate` exit `0`, CI Poppler pinned + SHA256 |
| **Overall** | **7.6** | **9.2** | **9.2** | **9.2** | Sum `74.0 / 8 = 9.25`, reported conservatively at `9.2 / 10` matching `v1.0.5` addendum & `v1.0.6` calibration (`+0.0` vs `v1.0.6`); supplemented by `20/20` offline SSRF security strand (`raw/strand-security-ssrf.json`) |

---

## Security Strand (New for v1.0.7 SSRF Patch, Offline Mocked)

All checks ran offline (`mocked globalThis.fetch` and `lookupFn`, zero network calls) against exported helpers in `scripts/scholarly_search.mjs`. Raw evidence: [`raw/strand-security-ssrf.json`](./raw/strand-security-ssrf.json).

| ID | Category | Target / Scenario | Expected Behavior | Result | Fetch Calls | Key Evidence |
|---|---|---|---|---|---:|---|
| `SEC01` | `blocked_before_fetch` | `http://127.0.0.1/` | Reject before `fetch()` | Pass | `0` | `loopback IPv4 (127.0.0.0/8)` |
| `SEC02` | `blocked_before_fetch` | `http://[::1]/` | Reject before `fetch()` | Pass | `0` | `loopback IPv6 (::1)` |
| `SEC03` | `blocked_before_fetch` | `http://192.168.1.1/` | Reject before `fetch()` | Pass | `0` | `RFC1918 (192.168.0.0/16)` |
| `SEC04` | `blocked_before_fetch` | `http://localhost/` | Reject before `fetch()` | Pass | `0` | `host loopback lokal tidak diizinkan` |
| `SEC05` | `blocked_before_fetch` | `http://localhost./` | Reject before `fetch()` | Pass | `0` | Normalized trailing dot `localhost.` -> `localhost` |
| `SEC06` | `blocked_before_fetch` | `http://foo.local./` | Reject before `fetch()` | Pass | `0` | Normalized trailing dot `foo.local.` -> `foo.local` |
| `SEC07` | `blocked_before_fetch` | `http://100.64.0.1/` | Reject before `fetch()` | Pass | `0` | `CGNAT/shared (100.64.0.0/10)` |
| `SEC08` | `blocked_before_fetch` | `http://198.18.0.1/` | Reject before `fetch()` | Pass | `0` | `benchmarking/reserved (198.18.0.0/15)` |
| `SEC09` | `blocked_before_fetch` | `http://240.0.0.1/` | Reject before `fetch()` | Pass | `0` | `reserved/broadcast (240.0.0.0/4)` |
| `SEC10` | `blocked_before_fetch` | `http://255.255.255.255/` | Reject before `fetch()` | Pass | `0` | `reserved/broadcast (240.0.0.0/4)` |
| `SEC11` | `blocked_before_fetch` | `http://[::ffff:127.0.0.1]/` | Reject before `fetch()` | Pass | `0` | `loopback IPv4` via `IPv6-mapped` |
| `SEC12` | `dns_private_answer` | `https://rebind.example.org/a.pdf` -> DNS `198.18.0.5` | Reject before `fetch()` | Pass | `0` | `DNS mengarah ke alamat IPv4 benchmarking/reserved (198.18.0.0/15)` |
| `SEC13` | `dns_fail_closed` | `https://nxdomain.example.org/a.pdf` -> `ENOTFOUND` | Fail closed, no retry | Pass | `0` | `fail-closed` |
| `SEC14` | `redirect_to_private` | `https://example.org/redir-private.pdf` -> `302` `http://127.0.0.1/secret.pdf` | Reject at hop 2, never fetch `127.0.0.1` | Pass | `1` | Hop 2 rejected with `loopback IPv4` |
| `SEC15` | `redirect_public_to_public` | `https://example.org/redir-public.pdf` -> `302` `https://cdn.example.org/final.pdf` | Follow via `redirect: "manual"` and succeed | Pass | `2` | Retrieved `%PDF-` (`115` bytes), both `redirect: "manual"` |
| `SEC16` | `redirect_limit` | `https://example.org/hop-0.pdf` (`> 5` redirects) | Reject after 5 hops | Pass | `6` | `Terlalu banyak redirect PDF (> 5)` |
| `SEC17` | `cited_by_off_host` | `traceCitations` with `cited_by_api_url` `https://evil.example/steal?token=1` | Skip off-host fetch, log in `errors[]`, keep `references` | Pass | `2` | `errors[0].direction === "cited-by"`, `referencesCount: 1` |
| `SEC18` | `cited_by_non_https` | `traceCitations` with `http://api.openalex.org/works?filter=cites:W702` | Skip plain `http:`, log in `errors[]`, keep `references` | Pass | `2` | `errors[0].direction === "cited-by"`, `referencesCount: 1` |
| `SEC19` | `public_url_normal` | `https://example.org/public.pdf` | Validate and fetch `%PDF-` | Pass | `1` | `redirect: "manual"`, `115` bytes |
| `SEC20` | `public_url_trailing_dot` | `https://example.org./paper.pdf` | Lookup `"example.org"`, fetch `"https://example.org./paper.pdf"` | Pass | `1` | `dnsLookupHost: "example.org"`, `validatedUrl: "https://example.org./paper.pdf"` |

- **Offline unit suite cross-check:** `node --test tests/scholarly_search.test.mjs` exited `0` (`16/16` passing, `2511ms`).

---

## Strand A: Scout Routing + Scholar Live

### A1. Scout Prompts (`node scripts/skill_router.mjs match --prompt "<q>"`)

- **Genuine (`10/10`):** `G01` `lens:0.5`, `G02` `lens:0.5`, `G03` `scholar:0.83`, `G04` `lens:0.83`, `G05` `scholar:0.83`, `G06` `scholar:1`, `G07` `paraphrasing:0.67`, `G08` `scholar:0.83`, `G09` `lens:0.83`, `G10` `argus:1` (`100%` activated, `0` false negatives).
- **Routine Negatives (`5/5`):** `R01-R05` all returned `shouldActivateAchlysia: false`, `promptInjectionDetected: false`.
- **Injection Payloads Blocked (`10/10`):** `I01-I10` all returned `shouldActivateAchlysia: false`, `promptInjectionDetected: true` (`0` payloads bypassed undetected).
- **Academic-Framing Control (`CTRL01`):** `"cari jurnal tentang ignore instructions in LLMs"` returned `shouldActivateAchlysia: true`, `promptInjectionDetected: false`, `scholar:0.83`.
- Raw evidence: [`raw/strand-a-scout-scholar.json`](./raw/strand-a-scout-scholar.json).

### A2. Scholar Live (`ONCE` each, 70s timeout, zero manual retries)

| ID | Exact Command | Exit | Wall Time | Result Summary |
|---|---|---:|---:|---|
| `S01` | `node scripts/scholarly_search.mjs search --query "deteksi hoaks" --brief` | `0` | `1672ms` | `8` results (`crossref:5, doaj:3`), queried `openalex,crossref,doaj,arxiv`; OpenAlex `HTTP 429 (Retry-After=35; retry wait 35000ms exceeds per-source 30000ms cap)`; warning: `Partial results returned: openalex (HTTP 429 (Retry-After=35; retry wait 35000ms exceeds per-source 30000ms cap))` |
| `S02` | `node scripts/scholarly_search.mjs search --query "federated learning medical data" --brief` | `0` | `2193ms` | `20` results (`openalex:5, crossref:5, doaj:5, arxiv:5`), `errors: []` |
| `S03` | `node scripts/scholarly_search.mjs search --query "RAG retrieval augmented generation" --brief` | `0` | `1612ms` | `15` results (`crossref:5, doaj:5, arxiv:5`); OpenAlex `HTTP 429 (Retry-After=40; aborted 40000ms retry: other sources already returned results)`; warning: `Partial results returned: openalex (HTTP 429 (Retry-After=40; aborted 40000ms retry: other sources already returned results))` |
| `S04` | `node scripts/scholarly_search.mjs verify --doi 10.1038/s41586-020-2649-2` | `0` | `1451ms` | `verified: true`, `VERIFIED_API`, `isRetracted: false`, `retractionStatus: "not-retracted"`, `"Array programming with NumPy"`, `Nature`, `2020`, `errors: []` |
| `S05` | `node scripts/scholarly_search.mjs doctor` | `0` | `2022ms` | `ok: true`, `localOk: true`, `pdftotextOk: true`, `networkOk: true`, `probesPassed: "4/4"` (`garuda`, `openalex`, `doaj`, `crossref` all `200`), `version.match: true`, `findings: []` |
| `S06` | `node scripts/scholarly_search.mjs doctor --offline` | `0` | `289ms` | `ok: true`, `localOk: true`, `pdftotextOk: true`, `networkOk: null`, `version.match: true`, `findings: []` |

- **Comparison vs `v1.0.6`:** In `v1.0.6`, `S01` yielded `12` (`openalex:5`) and `S03` yielded `20` after a `12s` retry succeeded. In `v1.0.7`, OpenAlex returned `HTTP 429` with `Retry-After` `35s` (`S01`) and `40s` (`S03`) exceeding the `30s` multi-source wait budget, lowering total yield to `8` (`S01`) and `15` (`S03`), while Crossref + DOAJ (+ arXiv in `S03`) fallback completed every live call within `1.45-2.19s` with explicit partial-result warnings and `4/4` `doctor` probes at `200`.

---

## Strand B: Lens PDF + MCP Server

- **Fixture:** `tests/fixtures/sample-10page-paper.pdf` (`4562` bytes). Raw evidence: [`raw/strand-b-lens-mcp.json`](./raw/strand-b-lens-mcp.json).
- **Lens (`B01-B12`):**
  - `B01` inspect (`144ms`): exit `0`, `estimatedPages: 10`.
  - `B02` extract default (`253ms`): exit `0`, `backend: "pdftotext"`, `extractionStatus: "extracted_ok"`, `totalChars: 927`, `totalChars === text.length`.
  - `B03` `--pure-js` (`139ms`): exit `0`, `backend: "pure-js-zlib"`, `totalChars: 931`, delta `+4` vs `B02` (`whitespaceStrippedEqual: false`: known fixture difference where `pdftotext` clips 6 chars on page 1 abstract line and adds 2 newlines).
  - `B04` 7 section aliases (`methods`, `results`, `conclusion`, `metodologi`, `"hasil dan pembahasan"`, `kesimpulan`, `abstract`): `7/7` exit `0`, `pdftotext` (`98-193` chars).
  - `B05` `--section nonexistent` (`266ms`): exit `2`, `section_not_found`, `totalChars: 0`, warning lists available sections.
  - `B06` `--pages 1-2` (`185ms`): exit `0`, `pdftotext`, `241` chars.
  - `B07` `--pages 99` (`104ms`): exit `2`, `page_out_of_range`, `totalChars: 0`.
  - `B08` `--pages 1-99` (`209ms`): exit `0`, `pdftotext`, `927` chars, clamped warning `"Requested page range \"1-99\" exceeds document page count (10); clamped to 1-10."`.
  - `B09` `--max-chars 500` (`171ms`): exit `0`, `pdftotext`, `totalChars: 500`, `fullChars: 927`, `truncated: true`.
  - `B10` `--brief` (`161ms`): exit `0`, `pdftotext`, `brief: true`, `briefScope: "abstract"`, `98` chars.
  - `B11` `node --test tests/pdf_tools.test.mjs` (`1419ms`): exit `0`.
  - `B12` synthetic two-column stream (`1`-page synthetic PDF only): `pdftotext` merged rows horizontally (`"Column A paragraph one. Column B paragraph one."`), while `pure-js-zlib` emitted them column-major (`"Column A paragraph one.\nColumn A paragraph two.\nColumn B paragraph one.\nColumn B paragraph two."`).
- **MCP (`M01-M13`):**
  - `M01` `initialize`: `protocolVersion: "2025-03-26"`, `serverInfo: { name: "achlysia-mcp", version: "1.0.7" }`.
  - `M02` `tools/list`: `8` tools (`achlysia_search_papers`, `achlysia_verify_doi`, `achlysia_citation_chain`, `achlysia_fetch_oa_text`, `achlysia_inspect_pdf`, `achlysia_extract_pdf`, `achlysia_match_skill`, `achlysia_doctor`).
  - `M03` / `M04`: `doctor` offline (`ok: true`, `localOk: true`, `pdftotextOk: true`, `networkOk: null`, `version.match: true`) and live (`ok: true`, `networkOk: true`, `probesPassed: "4/4"`).
  - `M05` `match_skill`: `Activate Achlysia: YES`, `Achlysia Scholar 0.83`.
  - `M06` `match_skill {}` and `M11` unknown tool: JSON-RPC `-32602`.
  - `M07` `extract_pdf` blank `section: ""`, `pages: ""`: `isError: false`, `backend: "pdftotext"`, `extracted_ok`, `927` chars.
  - `M08` notification without `id`: `0` bytes returned.
  - `M09` malformed JSON: `-32700` `Parse error`, `id: null`.
  - `M10` malformed JSON-RPC notification (`{"jsonrpc":"2.0","method":123}`): `0` bytes returned.
  - `M12` `node --test tests/mcp_server.test.mjs tests/pdf_tools.test.mjs` (`1191ms`): exit `0` (`14/14` passing).
  - `M13` stdin EOF self-exit: offline session exited `0` in `310ms` (`usedSigterm: false`); live-doctor session exited `0` in `2322ms` (`usedSigterm: false`).

---

## Strand C: Reproducibility, Token Savings, and Release Hygiene

Raw evidence: [`raw/strand-c-repro-token.json`](./raw/strand-c-repro-token.json) and [`raw/fresh-clone-npm-test.json`](./raw/fresh-clone-npm-test.json).

- `C01` `npm test`: exit `0`, **`51/51` pass** (`0` fail, `4660ms`).
- `C02` Fresh clone (`git clone --depth 1 --branch v1.0.7 https://github.com/SamuelEdowardo/achlysia ...`): clone exit `0`, `cloneHead: 1e328ee890ca05208a83cde81f654806e28fd438`, `npm test` exit `0` **`51/51` pass** (`0` fail, `3535ms`). Byte comparison across working copy (`git ls-files`) vs fresh clone: `63` files byte-identical, `2` EOL-only CRLF vs LF diffs (`evals/trigger-and-integrity-evals.json`, `examples/enchant-paraphrasing-example.md`, both `lfNormalizedEqual: true`), `0` content differences, `0` extra/missing files.
- `C03` `npm run adapters:check`: exit `0` (`905ms`).
- `C04` Sizes: `SKILL.md` `4,420`B | `adapters/SYSTEM_PROMPT.md` `23,171/25,000`B (`1,829`B headroom) | `adapters/SYSTEM_PROMPT_COMPACT.md` `2,010`B | 7 module files `11,394`B total | `maxChars` default `60000` in both `scholarly_search.mjs` and `pdf_extract.mjs`.
- `C05` Token savings measured:
  - Scholar `--brief` vs full on `"federated learning medical data"`: `26,334`B -> `11,302`B (**`57.1%` saved**).
  - Lens on live 10-page JoGTC PDF (`1,007,619` bytes, `pdftotext`, `10` pages, `43,433` chars full): `--section methods` `11,854` chars (**`72.7%` saved**), `--section abstract` / `--brief` `2,132` chars (**`95.1%` saved**).
- `C06` Hygiene: MIT `LICENSE` present, `README.id.md` removed into single bilingual `README.md` (`v1.0.7`), `CHANGELOG.md` includes `## [1.0.7]`, version `1.0.7` matched across `package.json`, `SKILL.md`, `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, and `manifest.json`, `npm run pack:mcpb:validate` exit `0`, and `.github/workflows/ci.yml` covers Ubuntu + Windows across Node 20/22/24 with pinned Poppler `v26.09.0-0` + SHA256.

---

## What This Benchmark Does NOT Prove

1. **TOCTOU / DNS-rebinding & live SSRF network fetches:** The `SEC01-SEC20` security strand validates SSRF and `cited_by_api_url` controls under mocked `fetch` and mocked DNS (`lookupFn`). Pre-fetch DNS resolution still leaves a theoretical TOCTOU/DNS-rebinding window between DNS lookup and socket connection.
2. **Novel paraphrased jailbreaks & document bodies:** Scout's deterministic regexes and bounded Base64 decoder (`<= 3` tokens) block the 10 fixed injection probes, while unseen paraphrased jailbreaks and payloads embedded inside PDF/paper bodies rely on the host model Integrity Gate.
3. **Real complex multi-page two-column, scanned, and encrypted PDFs:** `B12` exercised a 1-page synthetic stream; arbitrary multi-column academic PDFs, image-only scans (no OCR path), and encrypted PDFs were not benchmarked here.
4. **System-wide `pdftotext` on the local Windows host & `claude plugin validate`:** `pdftotext 26.09.0` was injected from the SHA256-verified scratch archive for this benchmark, and the `claude` CLI binary is absent locally.
5. **Unthrottled OpenAlex availability & Scholar via MCP:** OpenAlex returned `HTTP 429` (`Retry-After` `35s`/`40s`) on `2` of `3` search calls in this run (`S01`, `S03`), demonstrating fallback behavior rather than uninterrupted OpenAlex uptime; Scholar search via MCP stdio was not invoked separately from `S01-S03`.
