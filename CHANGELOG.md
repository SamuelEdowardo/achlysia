# Changelog

All notable changes to Achlysia are documented in this file.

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
