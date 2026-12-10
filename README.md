# Achlysia

**Think. Research. Challenge. Create.**

> 🌐 **Language:** English | [Bahasa Indonesia](./README.id.md)
> **Version History:** Consolidated to `v1.0.0` on 2026-12-10 and released as **`v1.0.1`** (tag synced directly to `HEAD`). This patch fixes default `pdftotext -layout` & inline heading slicing (`P0-1`), raises Scout activation precision & PR/backend exclusions (`P0-3`), restores `achlysia_doctor` `offline: true` defaults (`P0-4`), fixes MCP notification `id`-less handling + `Content-Type`-first framing + strict `-32602` validation (`P0-5`/`P1-5`), and hardens retries (`500`/`408`/`Retry-After`), `doctor` network status, GARUDA parsing, and APA 7th formatting (`P1-1`–`P1-6`).

Achlysia (`v1.0.1`) is a **token-optimized, zero-dependency, MIT-licensed** AI intelligence and academic research system built for **all modern AI agents and MCP clients** via four integrated surfaces:

1. **Agent Skills (`SKILL.md`):** Token-first [`agentskills.io`](https://agentskills.io) orchestrator (`<= 5,000` chars) with strict on-demand lazy loading and **Adaptive Output Density** (*Brief* by default, *Full* on request). Compatible as skills/rules across 10 platforms (Claude Code, OpenAI Codex CLI, Cursor, Google Antigravity, Gemini CLI, GitHub Copilot, Windsurf, OpenCode, Cline, Roo Code); note that **live Scholar/Lens/Scout execution requires a shell/MCP client**, whereas chat-only UIs (Claude Projects, ChatGPT Projects, NotebookLM) receive text instructions only.
2. **Dynamic Skill Discovery (`scripts/skill_router.mjs` — Module 07: Scout):** Automatically matches any EN/ID prompt against Achlysia's 7 modules and installed host `SKILL.md` frontmatter metadata (`name` + `description` only) to load **only** what fits that single task while cutting context overhead. Prompt-injection detection (`detectPromptInjectionInMetadata`) scans user prompts and host skill frontmatter only (document-body injection is enforced at the model/Integrity-Gate layer, not by the router).
3. **MCP Server (`scripts/mcp_server.mjs`):** Zero-dependency `stdio` JSON-RPC 2.0 server supporting **NDJSON** and header-order-agnostic **`Content-Length`** framing, **stateless `tools/call` support** (works before or after `initialize`), **`readOnlyHint` annotations**, **8 tools** (including `achlysia_match_skill` and `achlysia_doctor` defaulting to `offline: true, format: "json"`), **16 MCP resources**, and **8 MCP prompts**.
4. **Self-Contained Adapters (`adapters/`):** Auto-generated standalone instructions with zero broken relative links (`AGENTS.md`, `CLAUDE.md`, `.cursor/rules/achlysia.mdc`, `SYSTEM_PROMPT_COMPACT.md` `<= 3,500` chars, and `SYSTEM_PROMPT.md` `<= 25,000` bytes).

---

## What's New in v1.0.1

- **Lens PDF Default Backend & Section Accuracy (`P0-1`):** Normalized `pdftotext -layout` indentation before heading detection, added inline heading support (`Abstrak−...`, `Abstract: ...`), prevented silent full-paper returns when a requested section is absent (returns empty text + warning + exit code `2` in CLI text mode), skipped `/Subtype /Image` FlateDecode streams, isolated object dictionaries (`sliceStreamDictWindow`), and kept `maxChars: 60000` default (was `30000`) so a full 10-page paper extracts without truncation.
- **Scout Routing Precision & Security (`P0-3` / `P1-3`):** Expanded EN/ID PR/backend/UI exclusions, raised activation threshold to `rawScore >= 4` with domain-specificity tie-breaking (`Paraphrasing` wins short paraphrase ties cleanly), and broadened prompt + frontmatter injection detection without flagging benign HTML comments.
- **MCP Protocol & Validation Hardening (`P0-4` / `P0-5` / `P1-5`):** Silent handling for all messages omitting `id`, header-order-agnostic `Content-Length` framing (`Content-Type`-first safe), `achlysia_doctor` restored to `offline: true, format: "json"` default, strict `-32602` validation (unknown keys, missing args, blank strings, `yearFrom > yearTo`, invalid `pages`), `pureJs` option on `achlysia_extract_pdf`, and `protocolVersion` negotiation.
- **Scholar Reliability, Doctor, GARUDA & APA 7th (`P1-1` / `P1-2` / `P1-4` / `P1-6`):** Added HTTP `408`/`500` retries with `Retry-After` up to 60s + exponential backoff/jitter, honest `doctor` `localOk`/`networkOk`/`ok` status, resilient GARUDA selectors + short error checks, escaped DOAJ Lucene queries + client-side `sort=recent` sorting (DOAJ search API returns HTTP 400 on native `?sort=year:desc`), merged-author union & merged-record preprint check in `verifyDoi`, and copy-pasteable APA 7th (`van der` / `de la` particles, corporate authors, `?`/`!` titles, no `[VERIFIED_*]` tag in APA output).

---

## Seven Specialized Modules

1. **Forge:** First-principles architecture brainstorming, cost & operational realism, context-weighted feasibility scoring, and explicit Decision Gates (`GO` / `GO WITH CONSTRAINTS` / `PIVOT` / `NO-GO`).
2. **Scholar:** Deterministic discovery across global & Indonesian scholarly sources (**OpenAlex**, **Crossref**, **DOAJ** with client-side descending year sort for `recent`, **GARUDA Kemdiktisaintek**, **arXiv**, **Europe PMC**, **PubMed**, **Semantic Scholar**, **bioRxiv/medRxiv**, plus optional BYOK **Google Scholar** via `SERPAPI_API_KEY`), with `--country ID`, `--brief` metadata mode, DOI deduplication & verification, citation chaining, OA full-text retrieval (`XML`/`HTML`/`--with-pdf`), and BibTeX/RIS/APA export.
3. **Lens:** Multi-disciplinary paper analysis (AI/ML, Clinical/Experimental, Qualitative/Social, Systems Engineering, Literature Review) with section-aware slicing (`--section methods`, working on both default `pdftotext` and `--pure-js`; note multi-column PDF layouts are not supported cleanly without Poppler `pdftotext`), `maxChars: 60000` full-paper ceiling (use `--section`/`--brief` on 3+ paper batches), page anchors, `[NOT REPORTED IN DOCUMENT]` flags, and 6 gap dimensions.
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
├── SKILL.md                          # Token-optimized Master Orchestrator (<= 5,000 chars, v1.0.1)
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
