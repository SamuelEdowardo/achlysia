# Achlysia

**Think. Research. Challenge. Create.**

Achlysia adalah sistem intelijen riset dan pemikiran kritis personal yang berjalan di **semua AI agent dan klien modern** melalui tiga jalur distribusi zero-dependency:

1. **Agent Skills (`SKILL.md`):** Patuh standar terbuka [`agentskills.io`](https://agentskills.io) untuk Claude Code, OpenAI Codex CLI, Cursor, Google Antigravity, Gemini CLI, GitHub Copilot, Windsurf, OpenCode, Cline, dan Roo Code.
2. **MCP Server (`scripts/mcp_server.mjs`):** Server Model Context Protocol (`stdio` JSON-RPC 2.0) zero-dependency untuk Claude Desktop, Cursor, Windsurf, Antigravity, VS Code Copilot, Zed, dan LM Studio.
3. **Multi-Agent Adapters (`adapters/`):** Dihasilkan otomatis dari `SKILL.md` dan `references/` untuk klien berbasis file aturan (`AGENTS.md`, `CLAUDE.md`, `.cursor/rules/achlysia.mdc`) serta **Web LLM** (`SYSTEM_PROMPT.md` untuk ChatGPT Custom GPT, Gemini Gems, atau Claude Projects).

Achlysia menggabungkan satu master orchestrator (`achlysia`) dengan enam modul spesialisasi:

1. **Forge:** Brainstorming teknologi berbasis *first-principles*, analisis anggaran, bobot kelayakan dinamis per konteks proyek, dan *Decision Gate* (`GO` / `GO WITH CONSTRAINTS` / `PIVOT` / `NO-GO`).
2. **Scholar:** Penelusuran literatur akademik, verifikasi DOI deterministik, *citation chaining*, serta ekspor BibTeX/RIS lewat API terbuka (**OpenAlex**, **Crossref**, **arXiv**, **Europe PMC**, **PubMed**) tanpa mengarang sitasi.
3. **Lens:** Pembacaan dan perbandingan paper lintas disiplin (AI/ML, Eksperimental/Medis, Kualitatif/Sosial, Systems, Literature Review) dengan rujukan lokasi bukti dan penanda `[NOT REPORTED IN DOCUMENT]`.
4. **Argus:** Evaluasi pemikiran kritis dengan *Steelmanning*, pemisahan fakta vs asumsi, *Pre-Mortem Analysis*, dan *Confidence Calibration* (`HIGH` / `MEDIUM` / `LOW`).
5. **Enchant:** Audit diagnostik dan penyempurnaan struktur, kejelasan, serta ketajaman draf ide, proposal, maupun naskah tanpa mengarang bukti (`[NEEDS SOURCE / DATA]`).
6. **Paraphrasing:** Parafrasa akademik berbasis transformasi sintaks (*anti-patchwriting*) dengan kunci istilah teknis & sitasi, serta naturalisasi tulisan (*anti-AI-tell*).

---

## Struktur Direktori

```text
achlysia/
├── SKILL.md                          # Master Orchestrator (agentskills.io v2.0.0)
├── package.json                      # Metadata, npm scripts, & zero-dep CLI bins
├── scripts/
│   ├── scholarly_search.mjs          # CLI & library: search, verify DOI, citations, BibTeX/RIS
│   ├── pdf_inspect.mjs               # Inspeksi struktur, enkripsi & jumlah halaman PDF
│   ├── pdf_extract.mjs               # Ekstraksi teks PDF (pdftotext / pure-Node zlib)
│   ├── mcp_server.mjs                # MCP Server (stdio JSON-RPC 2.0: 5 tools + 7 prompts)
│   └── build_adapters.mjs            # Generator & drift-checker untuk adapters/
├── adapters/
│   ├── AGENTS.md                     # Drop-in untuk Codex, OpenCode, Roo Code, Amp
│   ├── CLAUDE.md                     # Drop-in untuk Claude Code / Claude Projects
│   ├── .cursor/rules/achlysia.mdc    # Rule untuk Cursor IDE
│   └── SYSTEM_PROMPT.md              # Paket single-file untuk Web LLM
├── references/
│   ├── modules/                      # forge.md, scholar.md, lens.md, argus.md, enchant.md, paraphrasing.md
│   ├── budget-and-scoring.md
│   ├── source-verification.md
│   ├── reasoning-frameworks.md
│   └── writing-standards.md
├── examples/
│   ├── mcp_config.example.json       # Contoh konfigurasi MCP Server
│   ├── forge-feasibility-example.md
│   ├── scholar-lens-workflow-example.md
│   ├── argus-critique-example.md
│   └── enchant-paraphrasing-example.md
├── evals/
│   └── trigger-and-integrity-evals.json
├── tests/                            # Unit test, spec validator, MCP test, & adapter check
├── .github/workflows/ci.yml          # GitHub Actions CI (Node 20 & 22)
├── README.md
└── LICENSE
```

---

## Prasyarat

- **Node.js 18+** (diperlukan untuk skrip CLI, MCP server, adapter generator, dan `npm test`, tanpa perlu `npm install`).
- **Opsional:** `pdftotext` (Poppler) meningkatkan akurasi ekstraksi PDF lokal pada agent tanpa pembaca PDF biner native (otomatis fallback ke `zlib` bawaan Node.js).
- Akses jaringan keluar dibutuhkan hanya untuk query/verifikasi API akademik di **Scholar**.

---

## Cara Pakai di Semua AI Agent

### Jalur 1 — Agent Skills CLI (Semua Coding Agent)
```bash
npx skills add SamuelEdowardo/achlysia --all -g
```
Atau targetkan agent tertentu:
```bash
npx skills add SamuelEdowardo/achlysia -a claude-code cursor codex antigravity -g
```

| AI Agent | Global Path | Workspace / Project Path |
|---|---|---|
| **Standar Lintas Agent** | `~/.agents/skills/achlysia/` | `.agents/skills/achlysia/` |
| **Claude Code** | `~/.claude/skills/achlysia/` | `.claude/skills/achlysia/` |
| **OpenAI Codex CLI** | `~/.codex/skills/achlysia/` | `.agents/skills/achlysia/` |
| **Cursor** | `~/.cursor/skills/achlysia/` | `.cursor/skills/achlysia/` |
| **Google Antigravity** | `~/.gemini/config/skills/achlysia/` | `.agents/skills/achlysia/` |
| **GitHub Copilot** | — | `.github/skills/achlysia/` |

### Jalur 2 — MCP Server (`stdio`)
Sambungkan [mcp_server.mjs](./scripts/mcp_server.mjs) ke klien MCP Anda (Claude Desktop, Cursor, Windsurf, Antigravity, VS Code, Zed) menggunakan contoh konfigurasi [mcp_config.example.json](./examples/mcp_config.example.json):

```json
{
  "mcpServers": {
    "achlysia": {
      "command": "node",
      "args": ["/ABS/PATH/TO/achlysia/scripts/mcp_server.mjs"]
    }
  }
}
```

Tools MCP yang tersedia: `achlysia_search_papers`, `achlysia_verify_doi`, `achlysia_citation_chain`, `achlysia_inspect_pdf`, dan `achlysia_extract_pdf`, ditambah 7 MCP Prompts (`achlysia_orchestrator` dan seluruh 6 modul).

### Jalur 3 — File Adapter & Web LLM (`adapters/`)
- **Codex / OpenCode / Roo Code:** Salin `adapters/AGENTS.md` ke root repositori target sebagai `AGENTS.md`.
- **Claude Code / Projects:** Salin `adapters/CLAUDE.md` sebagai `CLAUDE.md`.
- **Cursor Rules:** Salin `adapters/.cursor/rules/achlysia.mdc` ke proyek Anda.
- **ChatGPT Custom GPT / Gemini Gems / Claude Web:** Tempel isi [adapters/SYSTEM_PROMPT.md](./adapters/SYSTEM_PROMPT.md) ke Custom Instructions.

Setelah mengedit `SKILL.md` atau file di `references/`, jalankan `npm run adapters` untuk memperbarui folder `adapters/`.

---

## Uji CLI & Pengujian Otomatis

```bash
# Jalankan seluruh test (spec agentskills.io, scholarly parser, PDF, MCP, & adapter drift check)
npm test

# Verifikasi adapters selalu sinkron dengan SKILL.md & references/
npm run adapters:check

# Cari paper di OpenAlex, arXiv, dan PubMed lalu ekspor BibTeX
node scripts/scholarly_search.mjs search --query "retrieval augmented generation" --sources openalex,arxiv,pubmed --limit 3 --format bibtex

# Verifikasi DOI dan telusuri sitasi via OpenAlex
node scripts/scholarly_search.mjs verify --doi "10.1038/s41586-021-03819-2" --format markdown
node scripts/scholarly_search.mjs citations --doi "10.1038/s41586-021-03819-2" --direction both --limit 3 --format markdown

# Inspeksi & ekstraksi teks PDF lokal
node scripts/pdf_inspect.mjs "./paper.pdf"
node scripts/pdf_extract.mjs "./paper.pdf" --format text
```

Opsional: set `ACHLYSIA_MAILTO=email@anda.com` untuk jalur polite-pool OpenAlex/Crossref.

---

## Lisensi

Lihat [LICENSE](./LICENSE) (MIT License).
