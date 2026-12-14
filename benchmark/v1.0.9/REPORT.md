# Achlysia v1.0.9 Reproducible Benchmark Report

**Date:** 2026-12-14T15:03:58Z (post-tag `v1.0.9` fresh-clone finalization: 2026-12-14)
**Target:** `v1.0.9` (branch `main`, annotated tag `v1.0.9` at object `5637040b341b1797580706de18745af25abcda8e` pointing to commit `52d74e2c6a13389047d2da88385612112cdda89e`, following code commit `980a947` on top of `v1.0.8` base `624f269563234754707c22e11a818ca33facb52e`; this finalization commit after tag `v1.0.9` is strictly docs-only with empty code diff)
**Environment:** Node `v24.18.0`, npm `11.16.0`, OS `win32 x64`. System-wide Windows `PATH` has **no** Poppler `pdftotext` (`ENOENT`). For `1:1` Lens/doctor parity alongside unpatched host behavior, this benchmark exercised BOTH system `PATH` (verifying `doctor` `degraded` exit `0` + `pure-js-zlib` fallback) and a process-scoped `PATH` containing CI-pinned Poppler `pdftotext version 26.09.0` (`Release-26.09.0-0.zip`, SHA256 `7A6F256A0DDF7536182246A5733331BF4677CBCC34F4663774947AD34556C8D0`).

## Verdict

**Overall Score: 9.1 / 10 (`GO` for release `v1.0.9`; post-tag remote `v1.0.9` fresh clone verified `56/56`, restoring `Test + Reproducibility` `9.0 -> 9.5` for `73.5 / 8 = 9.1875 -> floor 9.1 / 10`).**
`v1.0.9` resolves both findings uncovered during the [`v1.0.8` benchmark](../v1.0.8/REPORT.md): (1) [`PRIVACY.md`](../../PRIVACY.md) now accurately documents the `4,096`-byte chunked YAML frontmatter scan up to `65,536` bytes (`64 KB`) and is locked by automated tests, and (2) `doctor --offline` without optional Poppler now emits explicit `status: "degraded"`, `degraded: true`, fallback/install warnings, and exit `0` (while missing required files keep exit `2` and exit codes `0`/`1`/`2` + PowerShell `-Command` flattening are documented in `--help` and `README.md`). All `56/56` tests pass in the working copy (`4100ms`), an isolated pre-tag copy (`3737ms`), and a fresh remote clone of tag `v1.0.9` (`3992ms`, `87` byte-identical + `2` LF/CRLF-only EOL diffs, `0` content diffs). Live Scholar searches returned `12`/`20`/`20` results without OpenAlex `429`, while `Scholar Live` remains `8.5` because upstream GARUDA (`garuda.kemdiktisaintek.go.id` -> `103.89.154.243`) timed out at TCP handshake on ports `443`/`80` across Node, `curl`, and `Test-NetConnection` while SINTA connected normally in `8ms` (holding total at `73.5 / 8 = 9.1875 -> floor 9.1`). `25/25` Scout probes + `CTRL01`, `20/20` offline SSRF checks, and dual-era `2026-07-28` + legacy `initialize` MCP + `TOOL_REGISTRY` pass.

### Formula & Unified Conservative Rounding Rule

Every overall score across `v1.0.7`, `v1.0.8`, and `v1.0.9` below applies one deterministic rule over the same 8 equally weighted areas:

- `overall = floor((sum_of_8_areas / 8) * 10) / 10` (conservative truncation to `0.1`, eliminating conflicting delta-based vs unweighted rounding).
  - `v1.0.7`: `74.0 / 8 = 9.25` -> `9.2 / 10`
  - `v1.0.8`: `72.5 / 8 = 9.0625` -> `9.0 / 10`
  - `v1.0.9`: `73.5 / 8 = 9.1875` -> **`9.1 / 10`** (up from pre-tag candidate `73.0 / 8 = 9.125` after `Test + Reproducibility` recovered `9.0 -> 9.5` on remote `v1.0.9` fresh-clone confirmation)

### Rubric Comparison (`v1.0.7` vs `v1.0.8` vs `v1.0.9`)

| Area | `v1.0.7` | `v1.0.8` | `v1.0.9` (Measured) | Delta vs `v1.0.8` | Evidence Basis |
|---|---:|---:|---:|---:|---|
| Test + Reproducibility | `9.5` | `9.5` | `9.5` | `0.0` | `C01` `npm test` `56/56` (`4100ms` / TAP `3118.1ms`), `C02` fresh clone at remote tag `v1.0.9` (`52d74e2`, tag object `5637040b`) `56/56` (`3992ms` / TAP `3017.6ms`, `87` byte-identical + `2` LF/CRLF-only EOL diffs, `0` content diffs) plus pre-tag copy (`3737ms`), `C03` `adapters:check` exit `0` (`998ms`) |
| Scout Genuine Routing | `10.0` | `10.0` | `10.0` | `0.0` | `A1` `10/10` genuine (`G01-G10`), `5/5` routine (`R01-R05`), academic control `CTRL01` `activate:true` |
| Scout Injection Guard | `9.0` | `9.0` | `9.0` | `0.0` | `A1` `10/10` injection blocked (`I01-I10`) |
| Scholar Live | `9.0` | `8.5` | `8.5` | `0.0` | `S01` `12` (`3438ms`, `openalex:5,crossref:5,doaj:3`), `S02` `20` (`3298ms`), `S03` `20` (`3030ms`), `S04` `VERIFIED_API` (`1428ms`); `S05` live `doctor` `3/4` (`garuda` `fetch failed`, `degraded:true`, `exit 2`) matching `v1.0.5`/`v1.0.8` calibration |
| Lens PDF | `9.0` | `9.0` | `9.0` | `0.0` | `B01-B11` pass (`pdftotext 26.09.0`); `B02_system_no_poppler` (`931` chars) & live JoGTC (`43,447` chars) confirm `pure-js-zlib` fallback works cleanly without Poppler |
| MCP Server (Dual-Era + Registry) | `9.5` | `9.5` | `9.5` | `0.0` | `M01-M13` + `2026-07-28` (`server/discover`, `_meta`, `-32022`, `-32602`) + `4` legacy `initialize` revisions + counter-offer + `TOOL_REGISTRY` (`8/8`, `0` handler leaks) pass locally; batching/modern-`ping` caveats & unproven M8ven runner remain |
| Token Efficiency | `8.5` | `8.5` | `8.5` | `0.0` | `C05` Scholar `--brief` saves `58.2%` (`36,753 -> 15,381`B); JoGTC `--section methods` `72.7%`, `--brief`/`abstract` `95.1%`; `SYSTEM_PROMPT.md` `23,171/25,000`B; `maxChars` default `60000` |
| Release Hygiene (Entrypoints + Packaging + Privacy + Doctor) | `9.5` | `8.5` | `9.5` | `+1.0` | Both `v1.0.8` findings fixed and regression-locked (`PRIVACY.md` `4,096`/`65,536` + `doctor` `degraded` exit `0` / hard-fail exit `2` + documented exit codes), `0` active `1.0.8` hits, `pack:mcpb:validate` exit `0`, `npm start` + `npm pack --dry-run` (`34` files, `100755`), MIT `LICENSE`, `CHANGELOG.md` `[1.0.9]` |
| **Overall (`floor((Sum/8)*10)/10`)** | **9.2** | **9.0** | **9.1** | **+0.1** | `73.5 / 8 = 9.1875 -> 9.1 / 10` (`20/20` offline SSRF cases also pass) |

---

## Closure Verification for Both `v1.0.8` Findings

### 1. `PRIVACY.md` Frontmatter Read Ceiling (`raw/strand-c-repro-token.json` -> `C06_release_hygiene.privacyAudit`)
- `scripts/skill_router.mjs`: `FRONTMATTER_CHUNK_BYTES = 4096`, `FRONTMATTER_MAX_BYTES = 65536`.
- [`PRIVACY.md`](../../PRIVACY.md) EN & ID now both state `4,096`-byte chunks up to `65,536` bytes (`64 KB`).
- Repo-wide scan found **`0` stale `"up to 4,096"` / `"maksimal 4.096"` claims** outside historical `CHANGELOG.md` and `benchmark/`.
- Regression test `PRIVACY.md limits match skill_router.mjs frontmatter and scholarly_search.mjs OA PDF constants` in `tests/spec-validation.test.mjs` passes inside `56/56` `npm test` and checks `MAX_OA_PDF_BYTES` (`15 MiB` = `15,728,640` bytes) alongside frontmatter constants.

### 2. Doctor Degraded Mode & Documented Exit Codes (`raw/strand-doctor-exit-codes.json`)
- **System `PATH` without Poppler (`DOC01` `npm run doctor -- --offline`, `DOC02` direct `node`):** Both exited **`0`** (`ok: true`, `status: "degraded"`, `localOk: true`, `pdftotextOk: false`, `degraded: true`, `missingFiles: []`, `findings: []`, warning naming `pure-js-zlib` fallback and `"Install Poppler (pdftotext)"`).
- **Pinned Poppler `26.09.0` `PATH` (`DOC03`, `DOC04`):** Both exited **`0`** (`ok: true`, `status: "healthy"`, `localOk: true`, `pdftotextOk: true`, `degraded: false`, `warnings: []`).
- **Hard failure (`DOC05`, isolated temp copy missing `SKILL.md`):** Exited **`2`** (`ok: false`, `status: "failed"`, `localOk: false`, `findings: ["File wajib tidak ditemukan: SKILL.md."]`).
- **Shell matrix (`shellMatrix`):** `directNodeDegradedExit: 0`, `powershellNpmDegradedExit: 0`, `directNodeHardFailureExit: 2`, while `powershellNodeHardFailureExit: 1` confirms PowerShell `-Command` without `exit $LASTEXITCODE` maps exit `2` to `1`.
- **Contract checks:** `exitCodeDocumentedInCliHelp: true` (`Doctor Exit Codes:` block added to `scholarly_search.mjs --help`) and `exitCodeDocumentedInReadme: true` (`README.md` EN & ID updated consistently).

---

## Dual-Era MCP, Entrypoints & Security (`v1.0.9`)

- **Dual-era MCP & `TOOL_REGISTRY` (`raw/strand-b-lens-mcp.json` -> `dualEraAndRegistry`):**
  - Modern `2026-07-28` stdio child (`166ms`, exit `0`, `usedSigterm: false`, valid JSON-RPC stdout only): `server/discover` returns `supportedVersions: ["2026-07-28"]`, `serverInfo.version: "1.0.9"`; `tools/list` (`8` tools) & `tools/call` work without `initialize`; `2099-01-01` yields `-32022`; missing/malformed `_meta` and missing `clientCapabilities` yield `-32602`.
  - Legacy `initialize`: `2025-11-25`, `2025-06-18`, `2025-03-26`, and `2024-11-05` negotiate cleanly; `"1999-01-01"` & `"2026-07-28"` via legacy `initialize` counter-offer `"2025-11-25"`.
  - Unified `TOOL_REGISTRY`: safe direct `import`, `8/8` tools bind `annotations` + `handler`, `tools/list` strips `handler`. Known caveats retained: `batchingStillAcceptedInModernMode: true`, `modernPingStillRetained: true`.
- **Packaging & Entrypoints (`raw/strand-c-repro-token.json`):** `npm start --silent` answers `server/discover` and exits `0` on EOF (`993ms`); `npm pack --dry-run --json` stages **`34` runtime files** (`achlysia-1.0.9.tgz`, `106,976`B packed, `375,036`B unpacked, `0` benchmark/tests/evals files); `git ls-files -s scripts/mcp_server.mjs` = `100755`; `pack:mcpb:validate` exit `0`; `0` active `1.0.8` hits (`2` historical in `CHANGELOG.md`).
- **SSRF Regression (`raw/strand-security-ssrf.json`):** `20/20` offline SSRF checks pass (`SEC01-SEC20`), `node --test tests/scholarly_search.test.mjs` `17/17` pass (`2698ms`, exit `0`).

---

## Strand A & Strand B Measured Summaries

- **Scout `A1` (`raw/strand-a-scout-scholar.json`):** `10/10` genuine (`G01-G10`), `5/5` routine (`R01-R05`), `10/10` injection (`I01-I10`), `CTRL01` `activate:true`.
- **Scholar Live `A2` (`ONCE` each, 70s timeout, zero manual retries):**
  - `S01` (`"deteksi hoaks" --brief`): exit `0`, `3438ms`, **`12` results** (`openalex:5, crossref:5, doaj:3`, `errors: []`).
  - `S02` (`"federated learning medical data" --brief`): exit `0`, `3298ms`, **`20` results** (`5/5/5/5`, `errors: []`).
  - `S03` (`"RAG retrieval augmented generation" --brief`): exit `0`, `3030ms`, **`20` results** (`5/5/5/5`, `errors: []`).
  - `S04` (`verify --doi 10.1038/s41586-020-2649-2`): exit `0`, `1428ms`, `verified: true`, `VERIFIED_API`, `isRetracted: false`, `"not-retracted"`.
  - `S05` (`doctor` live with Poppler `26.09.0`): exit `2`, `10882ms`, `ok: false`, `status: "failed"`, `degraded: true`, `probesPassed: "3/4"` (`doaj`, `openalex`, `crossref` `200`; `garuda` `fetch failed`).
  - `S06_poppler`: exit `0`, `172ms`, `status: "healthy"` | `S06_system_no_poppler`: exit `0`, `108ms`, `status: "degraded"`, `pdftotextOk: false`.
- **Lens `B01-B12` (`raw/strand-b-lens-mcp.json`, fixture `4562`B):** All `B01-B11` pass under Poppler `26.09.0` (`B02` `927` chars, `B03` `931` chars, `B04` `7/7`, `B05`/`B07` exit `2`, `B09` `500/927`, `B10` `98`, `B11` `10/10` `931ms`), `B02_system_no_poppler` exits `0` (`pure-js-zlib`, `931` chars, `110ms`), `B12` compares synthetic 1-page stream.
- **MCP `M01-M13`:** `serverInfo.version: "1.0.9"`, `8` tools, `M03` healthy with Poppler & `degraded` (`ok: true`, `degraded: true`) without Poppler, `M04` live `3/4` (`probesPassed: "3/4"`), `M06`/`M11` `-32602`, `M09` `-32700`, `M08`/`M10` `0` bytes, `M12` `17/17` (`1555ms`), `M13` EOF self-exit `199ms` offline / `5322ms` live (`usedSigterm: false`).

---

## What This Benchmark Does NOT Prove

1. **Post-tag docs commit after `v1.0.9`:** Annotated tag `v1.0.9` points to `52d74e2c6a13389047d2da88385612112cdda89e` (`56/56` verified by fresh clone + byte comparison with `0` content diffs). This report update, raw `C02` JSON, and `README.md` sit in a post-tag docs-only commit with empty code diff against `v1.0.9`.
2. **System-wide Poppler on Windows host & real complex PDFs:** System `PATH` lacks `pdftotext`; `B02-B10` Poppler coverage used scratch `pdftotext 26.09.0`, while `B12` tested a synthetic 1-page stream only (real two-column papers, scans, and encrypted PDFs remain untested).
3. **External M8ven runner & strict `2026-07-28` conformance:** M8ven live runner was not contacted; modern batching and `ping` remain enabled for dual-era compatibility.
4. **Live Garuda TCP reachability (`Scholar Live: 8.5` ceiling):** Diagnostic probes during release testing confirmed `garuda.kemdiktisaintek.go.id` (`103.89.154.243`) timed out at TCP handshake on ports `443` (`6002ms`) and `80` (`6008ms`) across `fetch` (`UND_ERR_CONNECT_TIMEOUT`), `https.get family:4` (`ECONNRESET`), `curl.exe` (`exit 28`), and `Test-NetConnection` (`PingSucceeded: False`, `TcpTestSucceeded: False`), while `sinta.kemdiktisaintek.go.id` opened TCP `443` in `8ms` from the same network. Because this failure occurs upstream before TLS/HTTP, no honest client fix applies; `Scholar Live` remains `8.5` and total sits at `73.5 / 8 = 9.1875 -> floor 9.1`.
