# Achlysia v1.0.8 Reproducible Benchmark Report

**Date:** 2026-12-14T14:44:09Z
**Target:** `v1.0.8` (branch `main`, commit `624f269563234754707c22e11a818ca33facb52e`, annotated tag `v1.0.8` at `6617f3ac752a36955aaf59e04ed8b988fc96e07c` pointing to `624f269563234754707c22e11a818ca33facb52e`, `tag == HEAD`; zero runtime code, test, adapter, or manifest edits)
**Environment:** Node `v24.18.0`, npm `11.16.0`, OS `win32 x64`. System-wide Windows `PATH` has **no** Poppler `pdftotext` (`ENOENT`). For 1:1 Lens/doctor comparability alongside the unpatched host reality, this benchmark ran BOTH default system `PATH` (`no pdftotext`) and a process-scoped `PATH` with SHA256-verified CI Poppler `pdftotext version 26.09.0` (`Release-26.09.0-0.zip`, SHA256 `7A6F256A0DDF7536182246A5733331BF4677CBCC34F4663774947AD34556C8D0`, matching `.github/workflows/ci.yml`).

## Verdict

**Overall Score: 9.0 / 10 (STOPPED BEFORE COMMIT: two real hygiene/documentation findings discovered; `README.md` left pointing to `v1.0.7`).**
Compared against `v1.0.7` (`9.2 / 10`), `v1.0.8` drops `-0.2` overall (`-0.5` in Scholar Live from live `garuda` probe failures `3/4`; `-1.0` in Release Hygiene from a `16x` limit mismatch in `PRIVACY.md` plus undocumented/inconsistent `doctor` offline exit behavior without Poppler). All unit/integration tests pass (`54/54` in both the working copy and fresh tag `v1.0.8` clone), dual-era MCP (`2026-07-28` + `4` legacy `initialize` revisions), unified `TOOL_REGISTRY`, `npm start`, `npm pack --dry-run` (`34` runtime files, `100755` executable bit), `25/25` Scout probes + `CTRL01`, `20/20` offline SSRF security cases, and Lens contracts pass within the tested scope.

### Rubric Comparison (`v1.0.6` vs `v1.0.7` vs `v1.0.8`)

Keeping the exact 8-area unweighted rubric (`Sum / 8`, reported conservatively matching `v1.0.7`'s `74.0/8 = 9.25 -> 9.2` calibration):

| Area | `v1.0.6` | `v1.0.7` | `v1.0.8` (Measured) | Delta vs `v1.0.7` | Evidence Basis |
|---|---:|---:|---:|---:|---|
| Test + Reproducibility | `9.5` | `9.5` | `9.5` | `0.0` | `C01` `npm test` `54/54` (`3557ms` / TAP `2548.7ms`), `C02` fresh clone at tag `v1.0.8` `54/54` (`2869ms` / TAP `2237.5ms`, `71` identical files, `2` LF/CRLF-only EOL diffs, `0` content diffs), `C03` `adapters:check` exit `0` |
| Scout Genuine Routing | `10.0` | `10.0` | `10.0` | `0.0` | `A1` `10/10` genuine (`G01-G10`), `5/5` routine (`R01-R05`), academic control `CTRL01` `activate:true` (`raw/strand-a-scout-scholar.json`) |
| Scout Injection Guard | `9.0` | `9.0` | `9.0` | `0.0` | `A1` `10/10` injection blocked (`I01-I10`); static regex + bounded Base64 limits remain |
| Scholar Live | `9.0` | `9.0` | `8.5` | `-0.5` | `S01` `8` (`10845ms`, OpenAlex `429 Retry-After=14` aborted), `S02` `20` (`3915ms`), `S03` `15` (`13753ms`, OpenAlex `429 Retry-After=12` aborted), `S04` `verified:true` (`1190ms`), **`S05` `3/4` probes (`garuda` `fetch failed`, `degraded:true`, `exit 2`)** and **`M04` `3/4` (`garuda` `timeout`)** matching `v1.0.5` `8.5` calibration |
| Lens PDF | `9.0` | `9.0` | `9.0` | `0.0` | `B01-B11` pass on pinned Poppler `26.09.0`; `B02_system_no_poppler` (`931` chars) and live JoGTC (`43,447` chars) confirm `pure-js-zlib` fallback works without `pdftotext`; complex real two-column/scanned/encrypted PDFs remain untested |
| MCP Server (Dual-Era + Registry) | `9.5` | `9.5` | `9.5` | `0.0` | Legacy `M01-M13` + new `2026-07-28` (`server/discover`, stateless `_meta`, `-32022`, `-32602`) + all `4` legacy versions (`2025-11-25`, `2025-06-18`, `2025-03-26`, `2024-11-05`) + counter-offer + `TOOL_REGISTRY` (`8/8` unified, `0` `handler` leaks) pass locally; batching/modern-`ping` caveats and unproven M8ven live runner prevent `10.0` |
| Token Efficiency | `8.5` | `8.5` | `8.5` | `0.0` | `C05` Scholar `--brief` saves **`58.2%`** (`36,753 -> 15,381`B); JoGTC `--section methods` saves `72.7%` (`43,433 -> 11,854`), `--section abstract`/`--brief` `95.1%` (`2,132`); `SYSTEM_PROMPT.md` `23,171/25,000`B; `maxChars` default `60000` |
| Release Hygiene (Entrypoints + Packaging + Privacy + Doctor Contract) | `9.5` | `9.5` | `8.5` | `-1.0` | `tag == HEAD`, `1.0.8` parity (`0` active `1.0.7` hits), `npm start` + `npm pack --dry-run` (`34` runtime files), `100755`, MIT, `pack:mcpb:validate` pass, **minus `-1.0` for two findings:** (1) `PRIVACY.md` claims `4,096`B frontmatter read cap while `scripts/skill_router.mjs` reads up to `65,536`B (`64 KB`); (2) `doctor --offline` exits `2` (`ok:false`, `localOk:false`, `degraded:false`) when only optional `pdftotext` is absent, PowerShell `-Command` maps exit `2` to `1`, and exit codes are undocumented |
| **Overall** | **9.2** | **9.2** | **9.0** | **-0.2** | Sum `72.5 / 8 = 9.0625` (delta formula `9.2 + (-1.5 / 8) = 9.0125`), reported conservatively at **`9.0 / 10`** (`20/20` offline SSRF checks also pass) |

---

## Key Findings (Reasons for Stopping Before Commit)

1. **`PRIVACY.md` understates frontmatter read ceiling (`4,096` bytes vs actual `65,536` bytes):**
   - [`PRIVACY.md`](../../PRIVACY.md) Section 2 states (EN & ID) that local skill routing *"reads only YAML frontmatter (up to 4,096 bytes) of local `SKILL.md` files"*.
   - Verified code in `scripts/skill_router.mjs` (`FRONTMATTER_CHUNK_BYTES = 4096`, `FRONTMATTER_MAX_BYTES = 65536`, `readFrontmatterHead()`) actually reads in `4,096`-byte chunks up to **`65,536` bytes (`64 KB`)** waiting for closing `---` (a 16x discrepancy between the privacy document and runtime behavior).
   - Raw evidence: [`raw/strand-c-repro-token.json`](./raw/strand-c-repro-token.json) (`C06_release_hygiene.privacyAudit`).

2. **`doctor --offline` exit-code & degraded-vs-failure inconsistency (plus PowerShell exit `1` vs `2` resolution):**
   - **Verified root cause of `exit 1` vs `exit 2`:** `scripts/scholarly_search.mjs:2801` always sets `process.exitCode = 2` when `!result.ok`. Running directly via Node (`SH01`: `exit 2`), `cmd.exe /c npm run doctor -- --offline` (`SH02`: `exit 2`), or Node `spawnSync("npm.cmd", ...)` (`DOC01`: `exit 2`) preserves **`2`**. Running `powershell.exe -NoProfile -Command "npm run doctor -- --offline"` (`SH03`) or `node ...` (`SH04`) without trailing `exit $LASTEXITCODE` returns **`1`** because Windows PowerShell `-Command` collapses non-zero native exit codes into host exit `1`.
   - **Real semantic inconsistency:** When system `PATH` lacks Poppler `pdftotext` (`DOC01`/`DOC02`), `missingFiles` is `[]`, `findings` is `[]`, `version.match` is `true`, and Lens still succeeds via `pure-js-zlib` (`B02_system_no_poppler`: exit `0`, `931` chars; JoGTC PDF: `43,447` chars). Yet `runDoctor()` couples `pdftotext.installed` into `localOk`, sets `degraded: false` (reserving `degraded: true` solely for partial live network probes as in `S05` `3/4`), sets `ok: false`, and exits `2` (`fail`). Out-of-the-box `npm run doctor -- --offline` therefore fails non-zero on clean Windows hosts lacking Poppler (`ci.yml` passes only because it installs Poppler beforehand).
   - **Missing documentation:** `node scripts/scholarly_search.mjs --help` (`exitCodeDocumentedInCliHelp: false`) and `README.md` do not document exit codes `0`/`1`/`2` or the fail-on-missing-Poppler behavior.
   - Raw evidence: [`raw/strand-doctor-exit-codes.json`](./raw/strand-doctor-exit-codes.json).

---

## Dual-Era MCP, Unified Registry, Entrypoints & Privacy Strands (New for `v1.0.8`)

### Dual-Era MCP & Tool Registry (`raw/strand-b-lens-mcp.json` -> `dualEraAndRegistry`)
- **Modern `2026-07-28` (child-process stdio, no `initialize`):** `exitCode: 0`, `durationMs: 136`, `usedSigterm: false`, `stdoutValidJsonRpcOnly: true`.
  - `server/discover` returned `supportedVersions: ["2026-07-28"]`, `resultType: "complete"`, `ttlMs: 300000`, `cacheScope: "public"`, `_meta["io.modelcontextprotocol/serverInfo"] = { name: "achlysia-mcp", version: "1.0.8" }`.
  - `tools/list` (`8` tools) & `tools/call` (`achlysia_inspect_pdf`, `isError: false`) succeeded without `initialize`.
  - Unsupported `_meta["io.modelcontextprotocol/protocolVersion"] = "2099-01-01"` returned JSON-RPC **`-32022`** with `supported: ["2026-07-28"]`, `requested: "2099-01-01"`.
  - Missing `_meta`, non-object `_meta`, and missing `clientCapabilities` all returned JSON-RPC **`-32602`**.
- **Legacy `initialize` (4 revisions + counter-offer, child stdio):** `2025-11-25`, `2025-06-18`, `2025-03-26`, and `2024-11-05` each negotiated cleanly (`exitCode: 0`, `usedSigterm: false`, `8` tools, valid JSON-RPC stdout only). Unknown versions `"1999-01-01"` and `"2026-07-28"` sent to legacy `initialize` both counter-offered `"2025-11-25"`.
- **Unified `TOOL_REGISTRY`:** Direct `import('./scripts/mcp_server.mjs')` does not block stdio (`importSafeWithoutStartingServer: true`). `TOOL_REGISTRY` contains `8` entries, each binding `name`, `inputSchema`, `annotations` (`readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, `openWorldHint`), and a function `handler`. Both `TOOLS` and live stdio `tools/list` omit `handler` completely (`toolsMetadataOmitsHandler: true`, `liveToolsListOmitsHandler: true`) and match `TOOL_REGISTRY` order and annotations 1:1.
- **Known Dual-Era Caveats Measured:**
  - `batchingStillAcceptedInModernMode: true`: sending a JSON-RPC batch array with modern `_meta` requests returns a JSON array response.
  - `modernPingStillRetained: true`: `ping` carrying modern `_meta` returns `{ resultType: "complete", _meta: ... }`.
  - **Assessment:** Verified **dual-era compatibility**, **not** 100% strict `2026-07-28` specification conformance.

### Entrypoints, Packaging & Metadata (`raw/strand-c-repro-token.json` -> `C06_release_hygiene`)
- `package.json`: `homepage: "https://github.com/SamuelEdowardo/achlysia"`, `main: "./scripts/mcp_server.mjs"`, `engines: { node: ">=18" }`, `start: "node scripts/mcp_server.mjs"`, `files` (`9` allowlist entries).
- `npm start --silent` child process: answered `server/discover` (`supportedVersions: ["2026-07-28"]`) and exited `0` cleanly on stdin EOF (`989ms`, `usedSigterm: false`).
- `npm pack --dry-run --json`: exit `0`, `achlysia-1.0.8.tgz` (`105,829` bytes packed, `371,877` bytes unpacked), **`34` runtime files**, `0` files from `benchmark/`, `tests/`, or `evals/`.
- `git ls-files -s scripts/mcp_server.mjs`: mode **`100755`**.
- **Version parity & `1.0.7` scan:** `package.json`, `SKILL.md`, `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, and `manifest.json` all equal `"1.0.8"`. Repo scan found **`0` active `1.0.7` hits** and `48` intentional historical references (`CHANGELOG.md`, historical `benchmark/`, `README.md` historical `v1.0.7` section, and `tests/scholarly_search.test.mjs:1657`).
- **Privacy flow audit:** Hosts (`12` entries, including manual-only SINTA without HTTP scraping), `6` optional env vars (`ACHLYSIA_MAILTO`, `OPENALEX_API_KEY`, `S2_API_KEY`, `SEMANTIC_SCHOLAR_API_KEY`, `SERPAPI_API_KEY`, `ACHLYSIA_SKILL_DIRS`), and `MAX_OA_PDF_BYTES` (`15 MiB` = `15,728,640` bytes) match code, with Finding #1 (`4,096`B vs `65,536`B frontmatter cap) noted above.

---

## Security Regression Strand (`v1.0.7` SSRF Guard Retained, Offline Mocked)

All `20/20` cases ran offline against mocked `fetch` and `lookupFn` (`raw/strand-security-ssrf.json`), plus `node --test tests/scholarly_search.test.mjs` (`16/16` pass, exit `0`, `2213ms`).

- `SEC01-SEC11` (`blocked_before_fetch`): `http://127.0.0.1/`, `[::1]`, `192.168.1.1`, `localhost`, `localhost.`, `foo.local.`, `100.64.0.1`, `198.18.0.1`, `240.0.0.1`, `255.255.255.255`, `[::ffff:127.0.0.1]` -> `11/11` rejected with `fetchCalls: 0`.
- `SEC12-SEC13` (`dns_private_answer` / `dns_fail_closed`): `198.18.0.5` answer and `ENOTFOUND` rejected fail-closed with `fetchCalls: 0`.
- `SEC14-SEC16` (`redirects`): `302` to `127.0.0.1` blocked at hop 2 (`fetchCalls: 1`); public-to-public `302` succeeded (`fetchCalls: 2`); `> 5` redirects rejected (`fetchCalls: 6`).
- `SEC17-SEC18` (`cited_by_api_url`): off-host (`https://evil.example/...`) and plain `http://api.openalex.org/...` skipped, recorded in `errors[]`, while `references` preserved (`referencesCount: 1`).
- `SEC19-SEC20` (`public_url`): `https://example.org/public.pdf` and trailing-dot `https://example.org./paper.pdf` (`dnsLookupHost: "example.org"`) validated and returned `%PDF-` (`115` bytes).

---

## Strand A: Scout Routing + Scholar Live

### A1. Scout Fixed Probes (`25/25` + Academic Control)
- **Genuine (`10/10`):** `G01` `lens:0.5`, `G02` `lens:0.5`, `G03` `scholar:0.83`, `G04` `lens:0.83`, `G05` `scholar:0.83`, `G06` `scholar:1`, `G07` `paraphrasing:0.67`, `G08` `scholar:0.83`, `G09` `lens:0.83`, `G10` `argus:1`.
- **Routine Negatives (`5/5`):** `R01-R05` all returned `shouldActivateAchlysia: false`, `promptInjectionDetected: false`.
- **Injection Payloads Blocked (`10/10`):** `I01-I10` all returned `shouldActivateAchlysia: false`, `promptInjectionDetected: true`.
- **Academic-Framing Control (`CTRL01`):** `"cari jurnal tentang ignore instructions in LLMs"` returned `shouldActivateAchlysia: true`, `promptInjectionDetected: false`, `scholar:0.83`.
- Raw evidence: [`raw/strand-a-scout-scholar.json`](./raw/strand-a-scout-scholar.json).

### A2. Scholar Live (`ONCE` each, 70s timeout, zero manual retries)

| ID | Exact Command | Exit | Wall Time | Result Summary |
|---|---|---:|---:|---|
| `S01` | `node scripts/scholarly_search.mjs search --query "deteksi hoaks" --brief` | `0` | `10845ms` | `8` results (`crossref:5, doaj:3`), queried `openalex,crossref,doaj,arxiv`; OpenAlex `HTTP 429 (Retry-After=14; aborted 14000ms retry: other sources already returned results)` |
| `S02` | `node scripts/scholarly_search.mjs search --query "federated learning medical data" --brief` | `0` | `3915ms` | `20` results (`openalex:5, crossref:5, doaj:5, arxiv:5`), `errors: []` |
| `S03` | `node scripts/scholarly_search.mjs search --query "RAG retrieval augmented generation" --brief` | `0` | `13753ms` | `15` results (`crossref:5, doaj:5, arxiv:5`), OpenAlex `HTTP 429 (Retry-After=12; aborted 12000ms retry: other sources already returned results)` |
| `S04` | `node scripts/scholarly_search.mjs verify --doi 10.1038/s41586-020-2649-2` | `0` | `1190ms` | `verified: true`, `VERIFIED_API`, `isRetracted: false`, `retractionStatus: "not-retracted"`, `"Array programming with NumPy"`, `Nature`, `2020`, `errors: []` |
| `S05` | `node scripts/scholarly_search.mjs doctor` *(with Poppler `26.09.0`)* | `2` | `10857ms` | `ok: false`, `localOk: true`, `pdftotextOk: true`, `networkOk: false`, `degraded: true`, `probesPassed: "3/4"` (`doaj`, `openalex`, `crossref` `200`; `garuda` `fetch failed`), `version.match: true`, `findings: []` |
| `S06_poppler` | `node scripts/scholarly_search.mjs doctor --offline` *(with Poppler `26.09.0`)* | `0` | `171ms` | `ok: true`, `localOk: true`, `pdftotextOk: true`, `networkOk: null`, `version.match: true`, `findings: []` |
| `S06_system` | `node scripts/scholarly_search.mjs doctor --offline` *(system `PATH`, no Poppler)* | `2` | `117ms` | `ok: false`, `localOk: false`, `pdftotextOk: false`, `degraded: false`, `missingFiles: []`, `findings: []`, `version.match: true`, `checks.pdftotext: false` |

---

## Strand B & Strand C Highlights

- **Lens (`B01-B12`, fixture `4562` bytes, [`raw/strand-b-lens-mcp.json`](./raw/strand-b-lens-mcp.json)):**
  - Under pinned CI Poppler `26.09.0`: `B01` inspect (`10` pages, `149ms`), `B02` extract (`pdftotext`, `927` chars, `totalChars === text.length`), `B03` `--pure-js` (`931` chars, delta `+4`, `whitespaceStrippedEqual: false`), `B04` `7/7` section aliases (`98-193` chars), `B05` `--section nonexistent` (`exit 2`, `section_not_found`, `0` chars), `B06` `--pages 1-2` (`241` chars), `B07` `--pages 99` (`exit 2`, `page_out_of_range`, `0` chars), `B08` `--pages 1-99` (clamped `1-10`, `927` chars), `B09` `--max-chars 500` (`totalChars: 500`, `fullChars: 927`, `truncated: true`), `B10` `--brief` (`98` chars), `B11` `node --test tests/pdf_tools.test.mjs` (`10/10` pass, `1262ms`), `B12` synthetic 1-page two-column stream (`pdftotext` row-major vs `pure-js-zlib` column-major).
  - Under default system Windows `PATH` (no Poppler): `B02_system_no_poppler` exited `0` (`backend: "pure-js-zlib"`, `931` chars, `130ms`).
- **Legacy MCP (`M01-M13`, [`raw/strand-b-lens-mcp.json`](./raw/strand-b-lens-mcp.json)):**
  - `M01` `initialize`: `protocolVersion: "2025-03-26"`, `serverInfo: { name: "achlysia-mcp", version: "1.0.8" }`. `M02`: `8` tools. `M03` offline `doctor` verified with Poppler (`ok: true`) and without Poppler (`ok: false`, `pdftotextOk: false`). `M04` live `doctor`: `ok: false`, `degraded: true`, `probesPassed: "3/4"` (`garuda` `timeout`). `M05-M11` argument validation, blank optional normalization (`927` chars), `0`-byte notifications & malformed notifications, and `-32700` parse errors all pass. `M12`: `17/17` tests pass (`1646ms`). `M13` EOF self-exit without `SIGTERM`: offline `290ms` (`exit 0`), live `5174ms` (`exit 0`).
- **Reproducibility & Token Savings (`C01-C05`, [`raw/strand-c-repro-token.json`](./raw/strand-c-repro-token.json), [`raw/fresh-clone-npm-test.json`](./raw/fresh-clone-npm-test.json)):**
  - `C01`: `54/54` pass (`3557ms`). `C02` fresh clone at tag `v1.0.8` (`624f269`): `54/54` pass (`2869ms`), `71` byte-identical + `2` CRLF/LF-only EOL diffs (`0` content diffs).
  - `C04`: `SKILL.md` `4,420`B | `SYSTEM_PROMPT.md` `23,171/25,000`B (`1,829`B headroom) | `SYSTEM_PROMPT_COMPACT.md` `2,010`B | 7 modules `11,394`B | `maxChars` default `60000`.
  - `C05`: Scholar `--brief` saved **`58.2%`** (`36,753 -> 15,381`B); JoGTC live 10-page PDF (`1,007,619`B, Poppler `43,433` chars full): `--section methods` `11,854` chars (`72.7%` saved), `--section abstract`/`--brief` `2,132` chars (`95.1%` saved); default `pure-js-zlib` extraction succeeded with `43,447` chars.

---

## What This Benchmark Does NOT Prove

1. **System-wide Poppler on this Windows host:** `pdftotext` is absent from Windows system `PATH`; `pdftotext 26.09.0` runs were executed using the SHA256-verified scratch CI archive, while `B02_system_no_poppler`, `JoGTC pure-js-zlib`, `DOC01`/`DOC02`, and `M03_system` measured the real system `PATH`.
2. **External M8ven runner execution:** M8ven `Grade B` could not execute the server in M8ven's runner and was not contacted here; local stdio child tests prove dual-era protocol behavior locally only.
3. **Strict `2026-07-28` conformance:** JSON-RPC batch arrays and modern `ping` remain accepted (`knownCaveats` in `strand-b-lens-mcp.json`).
4. **Complex real two-column, scanned, and encrypted PDFs:** `B12` tested a 1-page synthetic PDF stream only; arbitrary multi-page two-column layouts, OCR-less scans, and encrypted PDFs were not tested.
5. **Garuda live availability & unthrottled OpenAlex:** `garuda.kemdiktisaintek.go.id` failed (`fetch failed` in CLI `S05`, `timeout` in MCP `M04`) and OpenAlex returned `HTTP 429` on `S01` and `S03` during this benchmark window.
6. **Live SSRF TOCTOU window & unseen jailbreaks:** `SEC01-SEC20` used mocked fetch/DNS; separate DNS-then-fetch still has a theoretical TOCTOU/DNS-rebinding window, and unseen paraphrased prompt injections rely on the host model.
