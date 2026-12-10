# Achlysia

Think. Research. Challenge. Create.

Language: English | [Bahasa Indonesia](./README.id.md)

Achlysia (`v1.0.5`) is a zero-dependency Node.js 18+ toolkit and agent skill pack for scholarly search, PDF extraction, critical red-teaming, and academic writing. It ships under the MIT license across four surfaces: an `agentskills.io` orchestrator (`SKILL.md`, `<= 5,000` chars), a `stdio` JSON-RPC 2.0 MCP server (8 read-only tools, 16 resources, 8 prompts), CLI scripts, and standalone adapters (`adapters/`).

## Quick Start

### 1. Install as an Agent Skill

```bash
npx skills add SamuelEdowardo/achlysia --all -g
```

Compatible with hosts that support Agent Skills, such as Claude Code, Codex CLI, Cursor, Google Antigravity, Gemini CLI, GitHub Copilot, Windsurf, OpenCode, Cline, and Roo Code. Live Scholar, Lens, and Scout execution requires a shell or MCP client; chat-only UIs (Claude Projects, ChatGPT Projects, NotebookLM) use the text instructions only.

### 2. Verify Local Setup

```bash
npm run doctor -- --offline
npm run adapters:check
npm test
```

Run `npm run doctor` without `--offline` to probe live reachability for OpenAlex, Crossref, DOAJ, and GARUDA.

### 3. Connect the MCP Server

Add Achlysia to your MCP client configuration (matching [`examples/mcp_config.example.json`](./examples/mcp_config.example.json)):

```json
{
  "mcpServers": {
    "achlysia": {
      "command": "node",
      "args": ["/ABS/PATH/TO/achlysia/scripts/mcp_server.mjs"],
      "env": {
        "ACHLYSIA_MAILTO": "optional-polite-pool@example.com"
      }
    }
  }
}
```

The server supports both NDJSON and header-order-agnostic `Content-Length` framing, exits cleanly on stdin EOF after draining responses, negotiates protocol versions (`2025-03-26`, `2024-11-05`), and allows stateless `tools/call` requests before or after `initialize`. `achlysia_doctor` defaults to `offline: true` and `format: "json"`.

### 4. Use in Chat-Only Hosts

Copy [`adapters/SYSTEM_PROMPT_COMPACT.md`](./adapters/SYSTEM_PROMPT_COMPACT.md) (`<= 3,500` chars) into character-limited instruction boxes, or [`adapters/SYSTEM_PROMPT.md`](./adapters/SYSTEM_PROMPT.md) (`<= 25,000` bytes) when you need all 7 modules in a single file without lazy loading.

## Modules

| Module | What it handles | Reference |
|---|---|---|
| Forge | First-principles architecture, cost realism, weighted feasibility scoring, and `GO` / `GO WITH CONSTRAINTS` / `PIVOT` / `NO-GO` gates | [`forge.md`](./references/modules/forge.md) |
| Scholar | Verified global and Indonesian literature search, DOI deduplication and verification, citation chaining, OA text fetch, and BibTeX/RIS/APA export | [`scholar.md`](./references/modules/scholar.md) |
| Lens | Section-aware PDF/XML/HTML extraction (`--section`), `maxChars: 60000` ceiling, page anchors, `[NOT REPORTED IN DOCUMENT]` markers, and gap mapping | [`lens.md`](./references/modules/lens.md) |
| Argus | Steelmanning, fact vs. assumption separation, logical fallacy audits, 12-month pre-mortem matrices, and calibrated confidence levels | [`argus.md`](./references/modules/argus.md) |
| Enchant | Five-axis diagnostic draft and proposal refinement without inventing metrics or citations (`[NEEDS SOURCE / DATA]`) | [`enchant.md`](./references/modules/enchant.md) |
| Paraphrasing | Syntax-level academic paraphrasing, qualifier and citation locking, and AI-tell removal | [`paraphrasing.md`](./references/modules/paraphrasing.md) |
| Scout | Prompt-to-module routing across all 7 modules and installed host `SKILL.md` frontmatter to minimize loaded context | [`scout.md`](./references/modules/scout.md) |

## CLI Usage

```bash
# Route a prompt to the leanest Achlysia module and installed host skills
node scripts/skill_router.mjs match --prompt "find Indonesian SINTA/DOAJ journals about NLP" --include-playbook --format markdown

# Search Indonesian peer-reviewed journals concisely in APA 7th format
node scripts/scholarly_search.mjs search --query "deteksi hoaks" --sources garuda,doaj,openalex --country ID --brief --limit 5 --format apa

# Fetch Open-Access methodology text via DOI
node scripts/scholarly_search.mjs fetch --doi "10.1038/s41586-021-03819-2" --with-pdf --section methods --format markdown

# Inspect a local PDF before reading or extracting specific sections
node scripts/pdf_inspect.mjs "./paper.pdf"
node scripts/pdf_extract.mjs "./paper.pdf" --section results --format text
```

## Academic Sources

| Source flag | Endpoint or portal | Capabilities | Access mode |
|---|---|---|---|
| `openalex` | `api.openalex.org/works` | Global and Indonesian OJS/SINTA works (`--country ID`), citations, OA PDFs, retractions | Key-free (`OPENALEX_API_KEY` and `ACHLYSIA_MAILTO` optional) |
| `crossref` | `api.crossref.org/works` | Authoritative DOI resolution and publisher metadata | Key-free |
| `doaj` | `doaj.org/api/search/articles` | Open-access peer-reviewed journals globally and Indonesia (`--country ID`) | Key-free |
| `garuda` | `garuda.kemdiktisaintek.go.id` | Indonesian research portal: titles, authors, venues, DOIs, abstracts, PDF links | Key-free (HTML parser) |
| `arxiv`, `europepmc`, `pubmed`, `biorxiv` | Official REST/XML APIs | CS/ML preprints, life sciences, clinical studies, Europe PMC `fullTextXML` | Key-free |
| `semanticscholar` | `api.semanticscholar.org/graph/v1` | CS/AI papers, citation counts, OA PDF links | Key-free (`S2_API_KEY` optional) |
| `googlescholar` | `serpapi.com/search.json` | Google Scholar via official SerpAPI when keyed, else manual search link | Optional BYOK (`SERPAPI_API_KEY`) |

SINTA (`sinta.kemdiktisaintek.go.id`) blocks automated HTTP clients with `403 Forbidden` and has no open article search API. Achlysia never bypasses WAFs or CAPTCHAs; use `--sources garuda,doaj,openalex --country ID` to search SINTA-indexed Indonesian journals automatically.

## Known Limits and Security

- **Prompt injection guard (Scout):** `detectPromptInjectionInMetadata` scans user prompts and host `SKILL.md` YAML frontmatter read in `4096`-byte chunks up to `65536` bytes using separator-independent static English/Indonesian regexes, zero-width stripping, bare Base64 payload decoding, DAN/persona checks, and spaced-token normalization (including `| s h`). Benign academic topic clauses (such as searching papers about "ignore instructions") are exempted unless combined with an imperative override or hard attack primitive. Flagged host skills move to `blockedHostSkills` and flagged prompts pause activation unless `--confirm-untrusted` is passed; paraphrased/novel jailbreaks and document bodies remain outside static regex scope (relying on the model Integrity Gate).
- **PDF extraction (Lens):** Default `maxChars: 60000` covers the 10-page JoGTC reference paper (`46,680` chars) without truncation, while `--brief` returns compact metadata, `sectionsDetected`, and abstract/preview only. `totalChars` reports post-truncation length alongside `fullChars`, and denser papers above `60,000` chars set `truncated: true`. Pure-Node `pure-js` extraction tracks `q`/`Q`/`cm` coordinate transforms and clips individual text fragments against `/MediaBox` while inserting spaces across two-column `Tm` X-gaps, though Poppler `pdftotext` gives better reading order on multi-column layouts. Missing sections exit `2` with stderr warnings and `section_not_found`, and `--pages` ranges past page count clamp with a warning or return `page_out_of_range`.
- **Retry caps, defaults, and sorting (Scholar):** Default `search` queries `openalex`, `crossref`, `doaj`, and `arxiv` concurrently so non-OpenAlex sources fill results when OpenAlex returns `429 Retry-After: 60s`. `fetchWithTimeout`, `fetchOaText`, and `fetchPdfBuffer` allow one initial `Retry-After` wait up to `60s` while enforcing cumulative retry budgets (`60s` single-source, `30s` multi-source), fast-bailing repeated `429` waits when another source already returned results. `doctor` requires Poppler `pdftotext` in `localOk`, and DOAJ `--sort recent` sorts descending by year client-side because the DOAJ search API rejects `?sort=year:desc` with HTTP 400.
- **CI scope:** [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) runs `adapters:check`, `npm test`, and `doctor -- --offline` on Ubuntu (`poppler-utils`) and Windows (SHA256-pinned Poppler `v26.09.0-0`) across Node 20, 22, and 24. Standalone linting, coverage thresholds, and live third-party network probes are excluded.

## Optional Environment Variables

| Variable | Effect |
|---|---|
| `ACHLYSIA_MAILTO` | Sent in `User-Agent` and OpenAlex polite pool queries |
| `OPENALEX_API_KEY` | Optional OpenAlex API key |
| `S2_API_KEY` | Optional Semantic Scholar API key (`SEMANTIC_SCHOLAR_API_KEY` also supported) |
| `SERPAPI_API_KEY` | Enables `googlescholar` queries through SerpAPI |
| `ACHLYSIA_SKILL_DIRS` | Extra delimited skill root directories for `skill_router.mjs` |

## Repository Structure

```text
achlysia/
├── SKILL.md                          # Master orchestrator (<= 5,000 chars, v1.0.5)
├── package.json                      # Metadata, npm scripts, and CLI entry points
├── scripts/
│   ├── skill_router.mjs              # Scout router for 7 modules and host SKILL.md metadata
│   ├── scholarly_search.mjs          # Academic search, DOI verify, citations, fetch, APA/BibTeX/RIS, doctor
│   ├── pdf_inspect.mjs               # PDF signature, encryption, and page count inspector
│   ├── pdf_extract.mjs               # Poppler pdftotext + pure-Node zlib/CMap extractor
│   ├── mcp_server.mjs                # Stdio JSON-RPC 2.0 server (8 tools, 16 resources, 8 prompts)
│   └── build_adapters.mjs            # Adapter generator and --check validator
├── adapters/                         # AGENTS.md, CLAUDE.md, achlysia.mdc, SYSTEM_PROMPT*.md
├── references/                       # On-demand module playbooks and rubrics
├── examples/                         # MCP example config and workflow templates
├── evals/
│   └── trigger-and-integrity-evals.json
├── tests/                            # Unit, mocked HTTP, MCP, PDF, router, and budget tests
└── .github/workflows/ci.yml          # Ubuntu & Windows matrix on Node 20, 22, and 24
```

## Releases and License

See [Releases](https://github.com/SamuelEdowardo/achlysia/releases) for full version notes (`v1.0.0` consolidation through `v1.0.5`). Released under the [MIT License](./LICENSE).
