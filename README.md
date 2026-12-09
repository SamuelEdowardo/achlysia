# Achlysia

**Think. Research. Challenge. Create.**

> 🌐 **Language:** English | [Bahasa Indonesia](./README.id.md)

Achlysia is a **zero-dependency, MIT-licensed** personal AI intelligence and academic research system designed to work across **all modern AI agents and MCP clients** through three distribution channels:

1. **Agent Skills (`SKILL.md`):** Compliant with [`agentskills.io`](https://agentskills.io) for Claude Code, OpenAI Codex CLI, Cursor, Google Antigravity, Gemini CLI, GitHub Copilot, Windsurf, OpenCode, Cline, and Roo Code.
2. **MCP Server (`scripts/mcp_server.mjs`):** Zero-dependency `stdio` JSON-RPC 2.0 Model Context Protocol server supporting both **NDJSON** and **`Content-Length`** framing, **`readOnlyHint` tool annotations**, **6 tools**, **15 MCP resources** (`achlysia://references/...` & `achlysia://examples/...`), and **7 MCP prompts**.
3. **Self-Contained Multi-Agent Adapters (`adapters/`):** Auto-generated standalone instructions with zero broken relative links for `AGENTS.md`, `CLAUDE.md`, Cursor `.cursor/rules/achlysia.mdc`, `SYSTEM_PROMPT_COMPACT.md` (`<= 7,500` chars for Custom GPT / Gems), and `SYSTEM_PROMPT.md` (full knowledge bundle).

---

## Six Specialized Modules

1. **Forge:** First-principles architecture brainstorming, cost & operational realism, context-weighted feasibility scoring, and explicit Decision Gates (`GO` / `GO WITH CONSTRAINTS` / `PIVOT` / `NO-GO`).
2. **Scholar:** Deterministic academic discovery across global and Indonesian scholarly indexes (**OpenAlex**, **Crossref**, **DOAJ**, **GARUDA Kemdiktisaintek**, **arXiv**, **Europe PMC**, **PubMed**, **Semantic Scholar**, **bioRxiv/medRxiv**, plus optional BYOK **Google Scholar** via `SERPAPI_API_KEY`), with `--country ID` filtering, automatic DOI deduplication, HTTP `429/503` retries, DOI verification, citation chaining, OA full-text retrieval (`XML`/`HTML`/`--with-pdf`), and BibTeX/RIS/APA export.
3. **Lens:** Multi-disciplinary paper analysis (AI/ML, Clinical/Experimental, Qualitative/Social, Systems Engineering, Literature Review) with section-aware slicing (`--section methods`), page/table anchors, `[NOT REPORTED IN DOCUMENT]` markers, and 6-dimension gap mapping.
4. **Argus:** Critical thinking and red-teaming via *Steelmanning*, Fact vs. Assumption separation, logical fallacy audits, 12-month *Pre-Mortem* risk matrices, and calibrated confidence tiers (`HIGH` / `MEDIUM` / `LOW`).
5. **Enchant:** 5-axis diagnostic refinement, structural upgrades, and clarity elevation for rough ideas, proposals, and drafts without fabricating citations or metrics (`[NEEDS SOURCE / DATA]`).
6. **Paraphrasing:** Syntax-level academic paraphrasing (*anti-patchwriting*), terminology & epistemic-qualifier locks, citation preservation, and anti-AI-tell naturalization.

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

> **SINTA Note (`sinta.kemdiktisaintek.go.id`):** SINTA blocks automated non-browser HTTP requests (`403 Forbidden`) and does not provide an open article-search API. Achlysia never bypasses WAFs or CAPTCHAs; instead, use `--sources garuda,doaj,openalex --country ID` to deterministically search SINTA-indexed Indonesian journals carrying Crossref DOIs and DOAJ/GARUDA records.

---

## Repository Structure

```text
achlysia/
├── SKILL.md                          # Master Orchestrator (agentskills.io v2.3.0)
├── package.json                      # Metadata, npm scripts & zero-dep CLI bins
├── .gitattributes                    # Consistent LF line endings across Windows/macOS/Linux
├── scripts/
│   ├── scholarly_search.mjs          # CLI & library: 10+ sources, --country, fetch OA (--section/--with-pdf), APA/BibTeX/RIS, doctor
│   ├── pdf_inspect.mjs               # PDF signature, encryption, page count & text likelihood inspector
│   ├── pdf_extract.mjs               # Pure-Node zlib & Poppler extractor (+ hex, UTF-16BE, /ToUnicode CMap, --pages, --section)
│   ├── mcp_server.mjs                # MCP Server (NDJSON & Content-Length framing, 6 annotated tools, 15 resources, 7 prompts)
│   └── build_adapters.mjs            # Self-contained adapter generator & drift checker
├── adapters/
│   ├── AGENTS.md                     # Self-contained instructions for Codex, OpenCode, Roo Code, Amp
│   ├── CLAUDE.md                     # Self-contained instructions for Claude Code / Claude Projects
│   ├── .cursor/rules/achlysia.mdc    # Self-contained rule for Cursor IDE
│   ├── SYSTEM_PROMPT_COMPACT.md      # Compact prompt (<= 7,500 chars) for Custom GPT / Gemini Gems
│   └── SYSTEM_PROMPT.md              # Full knowledge pack for Claude/ChatGPT Projects
├── references/                       # Deep module playbooks & rubrics
├── examples/                         # Concrete end-to-end deliverable samples
├── evals/
│   └── trigger-and-integrity-evals.json
├── tests/                            # Unit tests, mocked HTTP suite, MCP, PDF & adapter checks
├── .github/workflows/ci.yml          # GitHub Actions CI (Ubuntu & Windows, Node 20 & 22)
├── README.md
├── README.id.md
└── LICENSE                           # MIT License (100% open source)
```

---

## Prerequisites

- **Node.js 18+** (no `npm install` needed — zero external dependencies).
- **Optional:** `pdftotext` (Poppler) improves PDF extraction accuracy when the host lacks a native binary PDF reader (falls back cleanly to built-in Node.js `zlib` extraction supporting literal/hex strings, UTF-16BE, `/ToUnicode` CMaps, `--pages`, and `--section`).

---

## Installation & Multi-Agent Usage

### 1. Agent Skills CLI
```bash
npx skills add SamuelEdowardo/achlysia --all -g
```
Or target specific agents:
```bash
npx skills add SamuelEdowardo/achlysia -a claude-code cursor codex antigravity -g
```

| AI Agent | Global Path | Project Path |
|---|---|---|
| **Cross-Agent Standard** | `~/.agents/skills/achlysia/` | `.agents/skills/achlysia/` |
| **Claude Code** | `~/.claude/skills/achlysia/` | `.claude/skills/achlysia/` |
| **OpenAI Codex CLI** | `~/.codex/skills/achlysia/` | `.agents/skills/achlysia/` |
| **Cursor** | `~/.cursor/skills/achlysia/` | `.cursor/skills/achlysia/` |
| **Google Antigravity** | `~/.gemini/config/skills/achlysia/` | `.agents/skills/achlysia/` |
| **GitHub Copilot** | — | `.github/skills/achlysia/` |

### 2. MCP Server (`stdio`)
Configure [mcp_server.mjs](./scripts/mcp_server.mjs) in Claude Desktop, Cursor, Windsurf, Antigravity, VS Code, or Zed using [mcp_config.example.json](./examples/mcp_config.example.json):

- **MCP Tools (6, `readOnlyHint: true`):** `achlysia_search_papers`, `achlysia_verify_doi`, `achlysia_citation_chain`, `achlysia_fetch_oa_text`, `achlysia_inspect_pdf`, `achlysia_extract_pdf`.
- **MCP Resources (15):** `achlysia://SKILL.md`, all `references/` files, and all `examples/` files.
- **MCP Prompts (7):** `achlysia_orchestrator` and all 6 modules.

### 3. Standalone Adapters & Web LLMs (`adapters/`)
All adapters work standalone with zero broken `../references/` links:
- **Codex / OpenCode / Roo Code:** Copy `adapters/AGENTS.md` to your project root.
- **Claude Code / Projects:** Copy `adapters/CLAUDE.md` to your project root.
- **Cursor IDE:** Copy `adapters/.cursor/rules/achlysia.mdc`.
- **Custom GPT / Gemini Gems:** Paste [adapters/SYSTEM_PROMPT_COMPACT.md](./adapters/SYSTEM_PROMPT_COMPACT.md).
- **Claude / ChatGPT Projects Knowledge:** Upload [adapters/SYSTEM_PROMPT.md](./adapters/SYSTEM_PROMPT.md).

---

## CLI Examples & Testing

```bash
# Run diagnostics, adapter sync check, and full test suite
npm run doctor
npm run adapters:check
npm test

# Search Indonesian peer-reviewed journals (GARUDA + DOAJ ID + OpenAlex ID) in APA format
node scripts/scholarly_search.mjs search --query "deteksi hoaks" --sources garuda,doaj,openalex --country ID --limit 5 --format apa

# Search global CS/AI literature and export unique-key BibTeX
node scripts/scholarly_search.mjs search --query "retrieval augmented generation" --sources openalex,crossref,arxiv --limit 3 --format bibtex

# Retrieve Open-Access full text (XML / HTML / --with-pdf fallback) sliced to Methodology
node scripts/scholarly_search.mjs fetch --doi "10.1038/s41586-021-03819-2" --with-pdf --section methods --format markdown

# Inspect and extract a specific section from a local PDF
node scripts/pdf_inspect.mjs "./paper.pdf"
node scripts/pdf_extract.mjs "./paper.pdf" --section results --format text
```

Optional environment variables: `ACHLYSIA_MAILTO`, `OPENALEX_API_KEY`, `S2_API_KEY`, and `SERPAPI_API_KEY`.

---

## License

Released as 100% open-source software under the [MIT License](./LICENSE).
