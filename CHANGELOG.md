# Changelog

All notable changes to Achlysia are documented in this file.

## [1.1.0] - 2026-12-16

Minor release generalizing **Forge** and **Argus** to handle ideas, plans, and decisions in any domain alongside Snyk W011/W012 mitigations, bounded PDF/HTTP resource budgets, and deterministic zero-dependency fuzz testing. Zero npm dependencies preserved.

### Changed
- **General-domain Forge & Argus (EN / ID):** Expanded `references/modules/forge.md`, `references/modules/argus.md`, `references/budget-and-scoring.md`, `SKILL.md`, `scripts/skill_router.mjs`, and `README.md` beyond software-only planning so **Forge** covers any domain (apps, business, events, study, career, community, personal) with money/time/people/skill/permission constraints and *Cheapest Viable / Balanced / Ambitious + Do Nothing* options, and **Argus** stress-tests claims, ideas, plans, and decisions in any domain. / Memperluas **Forge** & **Argus** ke ide, rencana, dan keputusan domain umum sekaligus menjaga prompt coding rutin tetap tidak aktif.
- **CI Poppler boundary (W012):** Removed the third-party Windows Poppler ZIP download step from `.github/workflows/ci.yml`. Windows CI explicitly tests the built-in `pure-js-zlib` Lens fallback (user Poppler install on Windows remains optional), while Ubuntu CI keeps `poppler-utils` via `apt`. / Menghapus unduhan ZIP Poppler pihak ketiga di CI Windows; fallback `pure-js-zlib` diuji eksplisit di Windows dan `pdftotext` tetap diuji via `apt` di Ubuntu.

### Security & Resilience
- **Untrusted external-content labeling (W011 mitigation):** Scholar (`search`, `verify`, `citations`, `fetch`) and Lens (`inspect`, `extract`) now label third-party payloads with `untrustedContent: true` and `DATA TAK TEPERCAYA / UNTRUSTED DATA` notices across JSON, Markdown, and text outputs (`SKILL.md` Integrity Gate explicitly forbids following commands inside returned text and instructs reporting injection attempts as findings). Labeled mitigation only; does not claim elimination of model-level indirect injection risks. / Penandaan eksplisit data tak-tepercaya pada keluaran Scholar/Lens plus aturan `SKILL.md` sebagai mitigasi berlabel, bukan penghapusan risiko penuh.
- **PDF, HTTP & MCP resource budgets + fuzz harness:** Added [`scripts/resource_limits.mjs`](./scripts/resource_limits.mjs) and [`references/resource-limits.md`](./references/resource-limits.md) enforcing pre-read `stat` local PDF limits (`25 MiB`), `zlib.inflateSync` `maxOutputLength` per-stream (`4 MiB`) and cumulative (`16 MiB`) caps, stream count (`2,000`) & ratio (`100:1` above `64 KiB`) skips (`skippedStreams`), `pdftotext` execution timeout (`15s`), chunked streaming HTTP body limits (`8 MiB`/`10 MiB`/`15 MiB`), stdio MCP message caps (`10 MiB`), documented env overrides with RAM/OOM risk warnings, and deterministic zero-dependency fuzzing (`tests/fuzz_harness.test.mjs`). Practical mitigations; does not prove immunity against every exhaustion vector or predict remote Snyk/M8ven re-scan results. / Matriks batas PDF/HTTP/MCP dan fuzz harness deterministik sebagai mitigasi praktis, bukan bukti kekebalan mutlak atau klaim hasil scan ulang Snyk/M8ven.

## [1.0.9] - 2026-12-14

Patch release fixing the two documentation and diagnostics findings surfaced by the `v1.0.8` benchmark (`PRIVACY.md` frontmatter limit accuracy and `doctor` degraded vs hard-failure contract). Zero npm dependencies preserved; MCP tool names, dual-era protocol behavior, and `maxChars` default (`60000`) remain backward-compatible.

### Fixed
- **`PRIVACY.md` frontmatter read ceiling (`4,096` vs `65,536` bytes):** Updated both English and Indonesian sections of [`PRIVACY.md`](./PRIVACY.md) to reflect actual `scripts/skill_router.mjs` behavior (`4,096`-byte chunks up to `65,536` bytes / `64 KB` maximum) and added a regression test in `tests/spec-validation.test.mjs` locking `PRIVACY.md` against `FRONTMATTER_CHUNK_BYTES`, `FRONTMATTER_MAX_BYTES`, and `MAX_OA_PDF_BYTES`.
- **Doctor `degraded` semantics without optional Poppler:** In `scripts/scholarly_search.mjs`, missing `pdftotext` alone now sets `status: "degraded"`, `degraded: true`, `ok: true`, `localOk: true`, `pdftotextOk: false`, and an explicit warning naming the `pure-js-zlib` fallback and Poppler install step (exiting `0` in usable degraded mode rather than hard-failing offline checks), while missing required files, missing modules/adapters/scripts, version mismatches, Node `< 18`, invalid `mcp_config`, or failed live network probes continue failing with `ok: false` and exit `2`. Added `DEGRADED` status formatting in Markdown output when `pdftotext` is absent so degraded mode is never silent green.

### Changed
- **Documented doctor exit-code contract:** Documented `doctor` exit codes (`0` healthy or usable local `degraded`, `1` CLI usage/runtime errors and Windows PowerShell `-Command` non-zero flattening behavior, `2` hard failure / failed live probes) in `scripts/scholarly_search.mjs --help` and `README.md`, with end-to-end regression coverage in `tests/scholarly_search.test.mjs` and `tests/mcp_server.test.mjs`.

## [1.0.8] - 2026-12-14

Patch release adding dual-era MCP support (`2026-07-28` modern discovery alongside legacy `initialize` versions), a unified tool registry, npm entrypoint metadata, and a documented privacy policy (`PRIVACY.md`). Zero npm dependencies preserved; existing CLI flags, `maxChars` default (`60000`), and tool/resource/prompt behavior remain intact.

### Added
- **Dual-era MCP protocol support:** Added modern `2026-07-28` `server/discover` and stateless per-request `_meta` (`io.modelcontextprotocol/protocolVersion` and `io.modelcontextprotocol/clientCapabilities`) validation in `scripts/mcp_server.mjs`, returning `-32022` with supported versions on unsupported revisions and `-32602` on missing or malformed required metadata.
- **Legacy compatibility expanded:** Added `2025-11-25` and `2025-06-18` to legacy `initialize` alongside `2025-03-26` and `2024-11-05`, returning `2025-11-25` as the counter-offer for unknown legacy revisions.
- **npm entrypoint and package metadata:** Added `main`, `start` script, `engines.node >= 18`, `homepage`, and `files` runtime whitelist to `package.json`, plus symlink/package-directory direct-run guarding and git executable mode (`100755`) on `scripts/mcp_server.mjs`.
- **Privacy documentation:** Added bilingual [`PRIVACY.md`](./PRIVACY.md) audited against the codebase (local file handling, academic API queries/DOIs, OA PDF fetches, optional env API keys, and no accounts or telemetry), included it in `scripts/pack_mcpb.mjs` runtime staging, and linked it in `README.md`.

### Changed
- **Unified tool registry:** Consolidated each tool's declaration, annotations, and handler into a single `TOOL_REGISTRY` in `scripts/mcp_server.mjs`, deriving public `tools/list` metadata from the same source without exposing handler functions.

## [1.0.7] - 2026-12-13

Security patch release adding SSRF guards for open-access PDF retrieval and upstream OpenAlex `cited_by_api_url` fetching. Zero npm dependencies added; CLI, output schemas, MCP tool names, and Scout thresholds remain unchanged.

### Fixed
- **SSRF guard (`scripts/scholarly_search.mjs`):** `fetchPdfBuffer` (called by `fetchOaText` on upstream or caller PDF URLs) now validates every outbound URL via `assertPublicHttpUrl`: blocks non-`http:`/`https:` protocols, `localhost` and `.local` hostnames (with trailing-dot normalization), literal private/loopback/link-local/CGNAT/reserved IPv4 (`0.0.0.0/8`, `10.0.0.0/8`, `127.0.0.0/8`, `169.254.0.0/16`, `172.16.0.0/12`, `192.168.0.0/16`, `100.64.0.0/10`, `198.18.0.0/15`, `240.0.0.0/4` incl. `255.255.255.255`) and IPv6 (`::1`, `::`, `fe80::/10`, `fc00::/7`, plus IPv4-mapped `::ffff:*`) ranges, resolves non-literal hostnames via `dns/promises` `lookup(..., { all: true })` (fail-closed on lookup failure or any private address), and handles redirects manually (`redirect: "manual"`, max 5 hops on `301/302/303/307/308`), re-validating every redirect hop before fetching.
- **OpenAlex cited-by host restriction:** `traceCitations` now validates that `seed.cited_by_api_url` uses `https:` and exact host `api.openalex.org` before fetching; disallowed or malformed URLs are recorded in `errors[]` without calling `fetch`, while backward `references` continue normally.
- **Scope note:** Validating DNS separately before `fetch()` blocks literal private URLs, local hostnames, private DNS responses, and redirects to private addresses, while retaining a theoretical TOCTOU / DNS-rebinding window between lookup and socket connect.

## [1.0.6] - 2026-12-13

Patch release fixing a critical Crossref retraction detection bug, false-green `doctor` checks, Scout academic citation/reference routing gaps, Claude marketplace/MCPB packaging, and consolidating the bilingual README. Zero npm dependencies added; CLI, output schemas, and MCP tool names remain backward-compatible.

### Fixed
- **Crossref retraction semantics (critical):** Prior versions (`<= v1.0.5`) mistakenly checked `item["update-to"]` instead of `item["updated-by"]` in `scripts/scholarly_search.mjs`, which caused Crossref-only lookups of retracted papers (verified against real DOI `10.1038/s41586-020-2801-z`) to report `isRetracted: false`. `mapCrossrefItem` now reads `item["updated-by"]` with explicit type sets: `retraction`, `partial-retraction`, and `withdrawal` set `isRetracted: true` with distinct `retractionStatus`; `expression-of-concern`, `correction`, and `erratum` report distinct `retractionStatus` values (`isRetracted: false`) instead of collapsing into clean; unknown notice types are ignored without guessing. Fixed the documentation error in `references/source-verification.md`, updated non-retraction source mappers (`arXiv`, `Europe PMC`, `bioRxiv`, `Semantic Scholar`, `DOAJ`, `GARUDA`, `SerpAPI Google Scholar`, and OpenAlex entries missing `is_retracted`) to report `isRetracted: null` and `retractionStatus: "tidak diketahui"` instead of hardcoding `false`, and added offline regression fixtures in `tests/scholarly_search.test.mjs`.
- **Doctor integrity and CLI safety:** `runDoctor` (`scripts/scholarly_search.mjs`) now verifies `SKILL.md`, `package.json`, all 7 module playbooks in `references/modules/`, all 6 core scripts, all 5 generated adapters, and `package.json` vs `SKILL.md` version parity, returning `ok: false` with specific Indonesian findings naming any missing or mismatched item. Replaced the top-level static `./pdf_extract.mjs` import with a lazy dynamic import so `doctor` reports missing/broken sibling scripts cleanly instead of crashing with `ERR_MODULE_NOT_FOUND`. Fixed `scripts/build_adapters.mjs` so `--version` and `--help` print info and exit `0` without writing files, and unknown flags exit `1` without writing.
- **Scout weighted academic core phrases:** Added `"daftar pustaka"`, `"sitasi palsu"`, `"cek sitasi"`, `"verifikasi doi"`, and `"cek referensi"` to Scholar's `HIGH_SPECIFICITY_KEYWORDS` in `scripts/skill_router.mjs` (and included them in the supplied-document disambiguation search cue check) without lowering the global activation gate or changing generic topic word weights. Non-academic prompts such as `"cek error ini"`, `"daftar belanja"`, and `"referensi warna buat desain"` stay `shouldActivateAchlysia: false`.

### Added
- **Claude Marketplace & Desktop Extension (`.mcpb`) packaging:** Added `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, MCPB v0.3 `manifest.json`, `.mcpbignore`, and zero-dependency `scripts/pack_mcpb.mjs` (`npm run pack:mcpb`, `npm run pack:mcpb:validate`) while preserving root `SKILL.md` so `npx skills add SamuelEdowardo/achlysia --list` continues discovering 1 skill (`achlysia`). Added automated schema and version-parity tests across `package.json`, `plugin.json`, `marketplace.json`, and `manifest.json`.

### Changed
- **Single bilingual README:** Merged `README.md` and `README.id.md` into one bilingual `README.md` (English + Bahasa Indonesia) with clear module summaries, when-to-use / prompt / expected-output guides for all 7 modules, all installation paths (including explicit Claude web sandbox limits), and verified `v1.0.5` benchmark citations. Removed `README.id.md`.

## [1.0.5] - 2026-12-10

- Previous release (`v1.0.5` tag `265c6e7`, benchmarked in `benchmark/v1.0.5/REPORT.md` at `8.9/10` and `benchmark/v1.0.5/ADDENDUM.md` at `9.2/10`). See [GitHub Releases](https://github.com/SamuelEdowardo/achlysia/releases) for `v1.0.0` through `v1.0.5` notes.
