# Achlysia

**Think. Research. Challenge. Create.**

Achlysia adalah sistem intelijen riset dan pemikiran kritis personal yang berjalan di **semua AI agent dan klien modern** melalui tiga jalur distribusi zero-dependency:

1. **Agent Skills (`SKILL.md`):** Patuh standar terbuka [`agentskills.io`](https://agentskills.io) untuk Claude Code, OpenAI Codex CLI, Cursor, Google Antigravity, Gemini CLI, GitHub Copilot, Windsurf, OpenCode, Cline, dan Roo Code.
2. **MCP Server (`scripts/mcp_server.mjs`):** Server Model Context Protocol (`stdio` JSON-RPC 2.0) zero-dependency yang mengekspos **6 tools**, **11 MCP resources** (`achlysia://references/...`), dan **7 MCP prompts**.
3. **Self-Contained Multi-Agent Adapters (`adapters/`):** Dihasilkan otomatis dan mandiri (tanpa tautan relatif putus saat disalin ke proyek lain) untuk `AGENTS.md`, `CLAUDE.md`, Cursor `.cursor/rules/achlysia.mdc`, `SYSTEM_PROMPT_COMPACT.md` (`<= 7.500` karakter untuk Custom GPT / Gems), dan `SYSTEM_PROMPT.md` (paket penuh).

Achlysia menggabungkan satu master orchestrator (`achlysia`) dengan enam modul spesialisasi:

1. **Forge:** Brainstorming teknologi berbasis *first-principles*, analisis anggaran, bobot kelayakan dinamis per konteks proyek, dan *Decision Gate* (`GO` / `GO WITH CONSTRAINTS` / `PIVOT` / `NO-GO`).
2. **Scholar:** Penelusuran literatur akademik lintas 7 sumber (**OpenAlex**, **Crossref**, **arXiv**, **Europe PMC**, **PubMed**, **Semantic Scholar**, **bioRxiv/medRxiv**) dengan deduplikasi otomatis berbasis DOI, retry HTTP `429/503`, dukungan opsional `S2_API_KEY`, verifikasi DOI, *citation chaining*, pengambilan teks full-text Open Access (`fetch` XML/HTML/opsional `--with-pdf`), dan ekspor BibTeX (citekey unik)/RIS.
3. **Lens:** Pembacaan dan perbandingan paper lintas disiplin (AI/ML, Eksperimental/Medis, Kualitatif/Sosial, Systems, Literature Review) dengan rujukan lokasi bukti dan penanda `[NOT REPORTED IN DOCUMENT]`.
4. **Argus:** Evaluasi pemikiran kritis dengan *Steelmanning*, pemisahan fakta vs asumsi, *Pre-Mortem Analysis*, dan *Confidence Calibration* (`HIGH` / `MEDIUM` / `LOW`).
5. **Enchant:** Audit diagnostik dan penyempurnaan struktur, kejelasan, serta ketajaman draf ide, proposal, maupun naskah tanpa mengarang bukti (`[NEEDS SOURCE / DATA]`).
6. **Paraphrasing:** Parafrasa akademik berbasis transformasi sintaks (*anti-patchwriting*) dengan kunci istilah teknis & sitasi, serta naturalisasi tulisan (*anti-AI-tell*).

---

## Struktur Direktori

```text
achlysia/
├── SKILL.md                          # Master Orchestrator (agentskills.io v2.2.0)
├── package.json                      # Metadata, npm scripts, & zero-dep CLI bins
├── scripts/
│   ├── scholarly_search.mjs          # CLI & library: 7 sumber, dedup, verify, citations, fetch OA (XML/HTML/PDF), BibTeX/RIS
│   ├── pdf_inspect.mjs               # Inspeksi struktur, enkripsi & jumlah halaman PDF
│   ├── pdf_extract.mjs               # Ekstraksi teks PDF (pdftotext / pure-Node zlib + hex + /ToUnicode CMap & --pages)
│   ├── mcp_server.mjs                # MCP Server (stdio JSON-RPC 2.0: 6 tools, 11 resources, 7 prompts)
│   └── build_adapters.mjs            # Generator & drift-checker untuk adapters/ mandiri
├── adapters/
│   ├── AGENTS.md                     # Self-contained untuk Codex, OpenCode, Roo Code, Amp
│   ├── CLAUDE.md                     # Self-contained untuk Claude Code / Claude Projects
│   ├── .cursor/rules/achlysia.mdc    # Self-contained rule untuk Cursor IDE
│   ├── SYSTEM_PROMPT_COMPACT.md      # Prompt ringkas (<= 7.500 chars) untuk Custom GPT / Gems
│   └── SYSTEM_PROMPT.md              # Paket lengkap untuk Project/Knowledge Upload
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
├── tests/                            # Unit test, mocked HTTP test, spec validator, MCP, & adapter check
├── .github/workflows/ci.yml          # GitHub Actions CI (Node 20 & 22)
├── README.md
└── LICENSE
```

---

## Prasyarat

- **Node.js 18+** (diperlukan untuk skrip CLI, MCP server, adapter generator, dan `npm test`, tanpa perlu `npm install`).
- **Opsional:** `pdftotext` (Poppler) meningkatkan akurasi ekstraksi PDF lokal pada agent tanpa pembaca PDF biner native (otomatis fallback ke ekstraktor `zlib` bawaan Node.js yang mendukung string literal, hex `<...>`, UTF-16BE, `/ToUnicode` CMap dasar, dan `--pages`).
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
Sambungkan [mcp_server.mjs](./scripts/mcp_server.mjs) ke klien MCP Anda (Claude Desktop, Cursor, Windsurf, Antigravity, VS Code, Zed) menggunakan contoh konfigurasi [mcp_config.example.json](./examples/mcp_config.example.json).

- **MCP Tools (6):** `achlysia_search_papers`, `achlysia_verify_doi`, `achlysia_citation_chain`, `achlysia_fetch_oa_text`, `achlysia_inspect_pdf`, `achlysia_extract_pdf`.
- **MCP Resources (11):** `achlysia://SKILL.md` dan seluruh file di `references/` (`resources/list` & `resources/read`).
- **MCP Prompts (7):** `achlysia_orchestrator` dan seluruh 6 modul.

### Jalur 3 — Self-Contained Adapters & Web LLM (`adapters/`)
Seluruh file adapter bersifat **mandiri** (tidak bergantung pada tautan relatif `../references/` saat disalin ke proyek lain):

- **Codex / OpenCode / Roo Code:** Salin `adapters/AGENTS.md` ke root repositori target sebagai `AGENTS.md`.
- **Claude Code / Projects:** Salin `adapters/CLAUDE.md` sebagai `CLAUDE.md`.
- **Cursor Rules:** Salin `adapters/.cursor/rules/achlysia.mdc` ke proyek Anda.
- **ChatGPT Custom GPT / Gemini Gems (kotak instruksi terbatas):** Tempel isi [adapters/SYSTEM_PROMPT_COMPACT.md](./adapters/SYSTEM_PROMPT_COMPACT.md) (`<= 7.500` karakter).
- **Claude Projects / Knowledge File:** Unggah [adapters/SYSTEM_PROMPT.md](./adapters/SYSTEM_PROMPT.md).

Setelah mengedit `SKILL.md` atau `references/`, jalankan `npm run adapters` untuk memperbarui seluruh adapter.

---

## Uji CLI & Pengujian Otomatis

```bash
# Jalankan seluruh test (spec, mocked HTTP scholarly tests, PDF hex/pages, MCP, & adapter drift)
npm test

# Verifikasi adapters selalu sinkron dengan SKILL.md & references/
npm run adapters:check

# Cari paper lintas sumber (otomatis terdeduplikasi berdasarkan DOI) lalu ekspor BibTeX
node scripts/scholarly_search.mjs search --query "retrieval augmented generation" --sources openalex,crossref,arxiv,pubmed,semanticscholar --limit 3 --format bibtex

# Verifikasi DOI, telusuri sitasi, dan ambil full-text Open Access (Europe PMC XML / arXiv HTML / opsional --with-pdf)
node scripts/scholarly_search.mjs verify --doi "10.1038/s41586-021-03819-2" --format markdown
node scripts/scholarly_search.mjs citations --doi "10.1038/s41586-021-03819-2" --direction both --limit 3 --format markdown
node scripts/scholarly_search.mjs fetch --doi "10.1038/s41586-021-03819-2" --with-pdf --format markdown

# Inspeksi & ekstraksi teks PDF lokal (mendukung --pages pada pure-JS maupun pdftotext)
node scripts/pdf_inspect.mjs "./paper.pdf"
node scripts/pdf_extract.mjs "./paper.pdf" --pages 1-5 --format text
```

Opsional: set `ACHLYSIA_MAILTO=email@anda.com` untuk jalur polite-pool OpenAlex/Crossref dan `S2_API_KEY` untuk kuota API Semantic Scholar yang lebih tinggi.

---

## Lisensi

Lihat [LICENSE](./LICENSE) (MIT License).
