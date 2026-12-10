# Achlysia

**Think. Research. Challenge. Create.**

> 🌐 **Language:** English | [Bahasa Indonesia](./README.id.md)
> **Version History:** Consolidated to `v1.0.0` on 2026-12-10, updated to `v1.0.1`, and released as **`v1.0.2`** (tag synced directly to `HEAD`). `v1.0.2` fixes Scout short-prompt FNs via tiered activation & intent-aware routine dominance (`P0-1`/`P1-6`), Indonesian/possessive/zero-width injection detection + whole-word phrase matching (`P0-2`), GARUDA leading-journal venue extraction (`P1-1`), honest `doctor` `networkOk`/`degraded`/`probesPassed` reporting (`P1-2`), 30s per-source retry wait caps (`P1-3`), blank optional MCP args + JSON-RPC `notifications/*` with `id` + EOF `-32700` (`P1-4`/`P2d,e`), and pure-JS two-column X-gap spacing + JSON `section_not_found`/`page_out_of_range` exit contracts (`P1-5`).

Achlysia (`v1.0.2`) is a **token-optimized, zero-dependency, MIT-licensed** AI intelligence and academic research system built for **all modern AI agents and MCP clients** via four integrated surfaces:

1. **Agent Skills (`SKILL.md`):** Token-first [`agentskills.io`](https://agentskills.io) orchestrator (`<= 5,000` chars) with strict on-demand lazy loading and **Adaptive Output Density** (*Brief* by default, *Full* on request). Compatible as skills/rules across hosts supporting Agent Skills (e.g. Claude Code, OpenAI Codex CLI, Cursor, Google Antigravity, Gemini CLI, GitHub Copilot, Windsurf, OpenCode, Cline, Roo Code); note that **live Scholar/Lens/Scout execution requires a shell/MCP client**, whereas chat-only UIs (Claude Projects, ChatGPT Projects, NotebookLM) receive text instructions only.
2. **Dynamic Skill Discovery (`scripts/skill_router.mjs` — Module 07: Scout):** Automatically matches any EN/ID prompt against Achlysia's 7 modules and installed host `SKILL.md` frontmatter metadata (`name` + `description` only) to load **only** what fits that single task while cutting context overhead. Prompt-injection detection (`detectPromptInjectionInMetadata`) scans user prompts and host skill frontmatter using static EN/ID regexes + zero-width stripping: flagged host skills are excluded from `matches` (surfaced in `blockedHostSkills`) and flagged prompts block auto-activation unless `confirmUntrustedPrompt` (`--confirm-untrusted`) is passed. **Known limitations:** static regex does not catch semantic/persona jailbreaks or Base64/spaced shell obfuscation, and document-body injection is enforced at the model/Integrity-Gate layer rather than by the router.
3. **MCP Server (`scripts/mcp_server.mjs`):** Zero-dependency `stdio` JSON-RPC 2.0 server supporting **NDJSON** and header-order-agnostic **`Content-Length`** framing, **stateless `tools/call` support** (works before or after `initialize`), **`readOnlyHint` annotations**, **8 tools** (including `achlysia_match_skill` and `achlysia_doctor` defaulting to `offline: true, format: "json"`), **16 MCP resources**, and **8 MCP prompts**.
4. **Self-Contained Adapters (`adapters/`):** Auto-generated standalone instructions with zero broken relative links (`AGENTS.md`, `CLAUDE.md`, `.cursor/rules/achlysia.mdc`, `SYSTEM_PROMPT_COMPACT.md` `<= 3,500` chars, and `SYSTEM_PROMPT.md` `<= 25,000` bytes).

---

## What's New in v1.0.2

- **Scout Tiered Gate, Phrase Boundaries & ID/Zero-Width Guard (`P0-1` / `P0-2` / `P1-6`):** Replaced flat `rawScore >= 4` with a tiered activation gate (high-specificity cue OR #1 whole-word phrase hit with zero routine cues OR `rawScore >= 4`), made the routine coding/PR gate intent-aware (`ROUTINE_ACTION_RE` vs exempt `"paper tentang ..."` topics), enforced whole-word boundaries on multi-word phrases, added Indonesian + possessive + zero-width injection detection, excluded flagged host skills to `blockedHostSkills`, and blocked prompt-injected auto-activation unless confirmed.
- **Scholar GARUDA Venues, Honest Doctor, Retry Cap & APA (`P1-1`–`P1-3` / `P2`):** Extracted GARUDA journal `venue` from the leading segment before `Vol`/`No`/`(YYYY)` instead of colon-suffix issue labels, required 4/4 probes for `doctor.networkOk` (`degraded: true` + `probesPassed: "n/m"` when partial, `networkOk: null` offline, explicit `pdftotextOk` warning), capped per-source cumulative retry waits at `30000ms` so partial results return promptly, enforced strict `.pdf`/`pdf` DOAJ `oaPdfUrl` matching, fixed deterministic source ordering, added Indonesian corporate agencies (`Badan Pusat Statistik`) & hyphenated APA initials (`Picard, J.-L.`), and anchored retry error regexes.
- **MCP Optional Blank Strings & Framing Edge Cases (`P1-4` / `P2d,e,f`):** Treated blank optional string args (`doi: " "`, `section: " "`) as absent instead of `-32602` (keeping required fields strict), returned `-32601` for `notifications/*` that include an `id` per JSON-RPC 2.0, emitted `-32700` on truncated header frames at EOF, and aligned `doctor` timeout default to `5000ms`.
- **Lens Two-Column Spacing & JSON Error Contracts (`P1-5`):** Used parsed `Tm` X coordinates in `pure-js` extraction to insert spaces across wide column gaps, and set `extractionStatus: "section_not_found"` / `"page_out_of_range"` with `stderr` warning + exit code `2` in JSON CLI mode too; updated README docs so `maxChars: 60000` cites the 10-page JoGTC paper (`46,680` chars) without overgeneralizing denser 10-page papers.

---

## Seven Specialized Modules

1. **Forge:** First-principles architecture brainstorming, cost & operational realism, context-weighted feasibility scoring, and explicit Decision Gates (`GO` / `GO WITH CONSTRAINTS` / `PIVOT` / `NO-GO`).
2. **Scholar:** Deterministic discovery across global & Indonesian scholarly sources (**OpenAlex**, **Crossref**, **DOAJ** with client-side descending year sort for `recent`, **GARUDA Kemdiktisaintek**, **arXiv**, **Europe PMC**, **PubMed**, **Semantic Scholar**, **bioRxiv/medRxiv**, plus optional BYOK **Google Scholar** via `SERPAPI_API_KEY`), with `--country ID`, `--brief` metadata mode, DOI deduplication & verification, citation chaining, OA full-text retrieval (`XML`/`HTML`/`--with-pdf`), and BibTeX/RIS/APA export.
3. **Lens:** Multi-disciplinary paper analysis (AI/ML, Clinical/Experimental, Qualitative/Social, Systems Engineering, Literature Review) with section-aware slicing (`--section methods`, working on both default `pdftotext` and `--pure-js`; note multi-column PDF layouts are not supported cleanly for reading order without Poppler `pdftotext`), `maxChars: 60000` full-paper ceiling (covers the 10-page JoGTC paper at `46,680` chars without truncation, though denser papers exceeding `60,000` chars will truncate and set `truncated: true`; use `--section`/`--brief` on 3+ paper batches), page anchors, `[NOT REPORTED IN DOCUMENT]` flags, and 6 gap dimensions.
4. **Argus:** Critical thinking and red-teaming via *Steelmanning*, Fact vs. Assumption separation, logical fallacy audits, 12-month *Pre-Mortem* risk matrices, and calibrated confidence (`HIGH` / `MEDIUM` / `LOW`).
5. **Enchant:** 5-axis diagnostic refinement and structural clarity upgrades without fabricating metrics or citations (`[NEEDS SOURCE / DATA]`).
6. **Paraphrasing:** Syntax-level academic paraphrasing (*anti-patchwriting*), terminology & qualifier locks, citation preservation, and anti-AI-tell naturalization.
7. **Scout:** Autonomous skill & module matching (`scripts/skill_router.mjs` / `achlysia_match_skill`) scanning Achlysia modules and installed host `SKILL.md` frontmatter to maximize capability per token.

---

## Global & Indonesian Journal Coverage

| Source Flag | Endpoint / Portal | Key Capabilities | Access Mode |
|---|---|---|---|
| `openalex` | `api.openalex.org/works` | Global & Indonesian OJS/SINTA papers (`--country ID`), citations, OA PDFs, retraction checks | Key-free (`OPENALEX_API_KEY` / `ACHLYSIA_MAILTO` optional) |
| `crossref` | `api.crossref.org/works` | Authoritative DOI resolution & publisher metadata (global & SINTA/Arjuna DOI journals) | Key-free |
| `doaj` | `doaj.org/api/search/articles` | Open-access peer-reviewed journals globally & Indonesia (`--country ID`) | Key-free |
| `garuda` | `garuda.kemdiktisaintek.go.id` | Official Indonesian research portal (Garba Rujukan Digital): title, authors, venue, DOI, abstract, PDF link | Key-free (HTML parser) |
| `arxiv` / `europepmc` / `pubmed` / `biorxiv` | Official REST/XML APIs | CS/ML, life sciences, clinical studies, preprints, Europe PMC `fullTextXML` | Key-free |
| `semanticscholar` | `api.semanticscholar.org/graph/v1` | CS/AI papers, citation counts, OA PDF links (`S2_API_KEY` optional for dedicated quota) | Key-free / Optional key |
| `googlescholar` | `serpapi.com/search.json` | Google Scholar search via official SerpAPI when `SERPAPI_API_KEY` is set; otherwise surfaces clean manual search URL without scraping CAPTCHAs | Optional BYOK (`SERPAPI_API_KEY`) |

> **SINTA Note (`sinta.kemdiktisaintek.go.id`):** SINTA blocks automated non-browser HTTP requests (`403 Forbidden`) and lacks an open article-search API. Achlysia never bypasses WAFs or CAPTCHAs; instead, use `--sources garuda,doaj,openalex --country ID` to search SINTA-indexed Indonesian journals carrying Crossref DOIs and DOAJ/GARUDA records.

---

## Repository Structure

```text
achlysia/
├── SKILL.md                          # Token-optimized Master Orchestrator (<= 5,000 chars, v1.0.2)
├── package.json                      # Metadata, npm scripts & zero-dep CLI bins
├── .gitattributes                    # Consistent LF line endings across Windows/macOS/Linux
├── scripts/
│   ├── skill_router.mjs              # Scout router: ranks 7 modules + host SKILL.md frontmatter
│   ├── scholarly_search.mjs          # CLI & library: 10+ sources, --country, --brief, fetch (--section/--with-pdf), APA/BibTeX/RIS, doctor
│   ├── pdf_inspect.mjs               # PDF signature, encryption, page count & text likelihood inspector
│   ├── pdf_extract.mjs               # Pure-Node zlib & Poppler extractor (+ hex, UTF-16BE, /ToUnicode CMap, --pages, --section)
│   ├── mcp_server.mjs                # MCP Server (NDJSON & Content-Length framing, 8 annotated tools, 16 resources, 8 prompts)
│   └── build_adapters.mjs            # Self-contained adapter generator & drift checker
├── adapters/                         # AGENTS.md, CLAUDE.md, achlysia.mdc, SYSTEM_PROMPT_COMPACT.md, SYSTEM_PROMPT.md
├── references/                       # Streamlined playbooks (strict lazy-load)
├── examples/                         # Illustrative workflow templates (populated from live runs in practice)
├── evals/
│   └── trigger-and-integrity-evals.json
├── tests/                            # Unit, mocked HTTP, MCP, PDF, router & token-budget tests
├── .github/workflows/ci.yml          # GitHub Actions CI (Ubuntu & Windows, Node 20, 22, 24; unit/spec/adapter/offline doctor; excludes lint/coverage/live probes)
├── README.md
├── README.id.md
└── LICENSE                           # MIT License (100% open source)
```

---

## Installation & Quick CLI Usage

```bash
# Install globally across supported AI agents
npx skills add SamuelEdowardo/achlysia --all -g

# Run diagnostics, adapter sync check, and full test suite (incl. token-budget checks)
npm run doctor
npm run adapters:check
npm test

# Scout: match a prompt to the leanest Achlysia module + installed host skills
node scripts/skill_router.mjs match --prompt "find Indonesian SINTA/DOAJ journals about NLP" --include-playbook --format markdown

# Search Indonesian peer-reviewed journals (GARUDA + DOAJ ID + OpenAlex ID) concisely
node scripts/scholarly_search.mjs search --query "deteksi hoaks" --sources garuda,doaj,openalex --country ID --brief --limit 5 --format apa

# Retrieve Open-Access full text sliced to Methodology (maxChars: 60000 default for full text)
node scripts/scholarly_search.mjs fetch --doi "10.1038/s41586-021-03819-2" --with-pdf --section methods --format markdown

# Inspect and extract a specific section from a local PDF
node scripts/pdf_inspect.mjs "./paper.pdf"
node scripts/pdf_extract.mjs "./paper.pdf" --section results --format text
```

Optional environment variables: `ACHLYSIA_MAILTO`, `OPENALEX_API_KEY`, `S2_API_KEY`, `SERPAPI_API_KEY`, and `ACHLYSIA_SKILL_DIRS`.

---

## License

Released as 100% open-source software under the [MIT License](./LICENSE).
