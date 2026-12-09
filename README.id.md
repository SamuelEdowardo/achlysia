# Achlysia

**Think. Research. Challenge. Create.**

> 🌐 **Bahasa:** [English](./README.md) | Bahasa Indonesia

Achlysia adalah sistem intelijen riset dan pemikiran kritis personal **berlisensi MIT (100% open source) dan tanpa dependensi eksternal (`zero npm dependencies`)** yang berjalan di **semua AI agent dan klien modern** lewat tiga jalur:

1. **Agent Skills (`SKILL.md`):** Patuh standar terbuka [`agentskills.io`](https://agentskills.io) untuk Claude Code, OpenAI Codex CLI, Cursor, Google Antigravity, Gemini CLI, GitHub Copilot, Windsurf, OpenCode, Cline, dan Roo Code.
2. **MCP Server (`scripts/mcp_server.mjs`):** Server Model Context Protocol (`stdio` JSON-RPC 2.0) dengan dukungan framing **NDJSON** maupun **`Content-Length`**, **`readOnlyHint` annotations**, **6 tools**, **15 MCP resources** (`achlysia://references/...` & `achlysia://examples/...`), dan **7 MCP prompts**.
3. **Self-Contained Multi-Agent Adapters (`adapters/`):** Dihasilkan otomatis dan mandiri (tanpa tautan relatif rusak saat disalin ke repo lain) untuk `AGENTS.md`, `CLAUDE.md`, Cursor `.cursor/rules/achlysia.mdc`, `SYSTEM_PROMPT_COMPACT.md` (`<= 7.500` karakter), dan `SYSTEM_PROMPT.md`.

---

## Enam Modul Spesialisasi

1. **Forge:** Brainstorming arsitektur teknologi berbasis *first-principles*, analisis anggaran realistis, bobot kelayakan dinamis per konteks proyek, dan *Decision Gate* (`GO` / `GO WITH CONSTRAINTS` / `PIVOT` / `NO-GO`).
2. **Scholar:** Penelusuran literatur akademik lintas sumber global & Indonesia (**OpenAlex**, **Crossref**, **DOAJ**, **GARUDA Kemdiktisaintek**, **arXiv**, **Europe PMC**, **PubMed**, **Semantic Scholar**, **bioRxiv/medRxiv**, plus opsional **Google Scholar** via `SERPAPI_API_KEY`) dengan filter negara `--country ID`, deduplikasi DOI otomatis, retry HTTP `429/503`, verifikasi DOI, *citation chaining*, pengambilan teks full-text Open Access (`XML`/`HTML`/`--with-pdf`), serta ekspor BibTeX, RIS, dan APA.
3. **Lens:** Pembacaan dan perbandingan paper lintas disiplin dengan pemotongan berbasis bagian (`--section methods`), rujukan lokasi bukti, penanda `[NOT REPORTED IN DOCUMENT]`, dan pemetaan 6 dimensi *research gap*.
4. **Argus:** Evaluasi pemikiran kritis dengan *Steelmanning*, pemisahan fakta vs asumsi, *Pre-Mortem Analysis*, dan *Confidence Calibration* (`HIGH` / `MEDIUM` / `LOW`).
5. **Enchant:** Audit diagnostik 5 sumbu dan penyempurnaan struktur/ketajaman draf ide, proposal, maupun naskah tanpa mengarang bukti (`[NEEDS SOURCE / DATA]`).
6. **Paraphrasing:** Parafrasa akademik berbasis transformasi sintaks (*anti-patchwriting*) dengan kunci istilah teknis, kekuatan kualifier & sitasi, serta naturalisasi (*anti-AI-tell*).

---

## Cakupan Jurnal Indonesia & Google Scholar

- **`garuda` ([GARUDA Kemdiktisaintek](https://garuda.kemdiktisaintek.go.id)):** Mengindeks jutaan artikel jurnal & prosiding ilmiah Indonesia langsung dari portal resmi (judul, penulis, jurnal/tahun, DOI, abstrak, dan tautan PDF bila tersedia).
- **`doaj` + `--country ID`:** Mengakses API JSON resmi *Directory of Open Access Journals* — Indonesia merupakan salah satu kontributor jurnal terbesar di DOAJ (mencakup ribuan jurnal terakreditasi OJS/SINTA).
- **`openalex` + `--country ID` & `crossref`:** Menyaring artikel terbitan jurnal/institusi Indonesia (`primary_location.source.country_code:ID`) dan memverifikasi DOI jurnal terakreditasi Arjuna/SINTA.
- **Catatan Transparan tentang SINTA & Google Scholar:**
  - **SINTA (`sinta.kemdiktisaintek.go.id`)** memblokir permintaan HTTP non-browser (`403 Forbidden`) dan tidak menyediakan API publik pencarian artikel. Achlysia menghormati batasan tersebut dan mengarahkan pencarian artikel jurnal Indonesia melalui **`garuda`**, **`doaj --country ID`**, **`openalex --country ID`**, dan **`crossref`**, sambil menampilkan tautan pencarian manual SINTA bila diminta.
  - **Google Scholar (`scholar.google.com`)** tidak menyediakan API publik gratis dan dilindungi reCAPTCHA. Achlysia mendukung `googlescholar` secara legal lewat kunci API pengguna sendiri (`SERPAPI_API_KEY`); tanpa kunci tersebut, CLI tidak membobol CAPTCHA dan menampilkan tautan pencarian Google Scholar secara transparan.

---

## Struktur Direktori

```text
achlysia/
├── SKILL.md                          # Master Orchestrator (agentskills.io v2.3.0)
├── package.json                      # Metadata, npm scripts & zero-dep CLI bins
├── .gitattributes                    # Konsistensi line-ending LF lintas OS
├── scripts/
│   ├── scholarly_search.mjs          # CLI & library: 10+ sumber, --country, fetch OA (--section/--with-pdf), APA/BibTeX/RIS, doctor
│   ├── pdf_inspect.mjs               # Inspeksi struktur, enkripsi & jumlah halaman PDF
│   ├── pdf_extract.mjs               # Ekstraksi PDF (pdftotext / pure-Node zlib + hex + UTF-16BE + /ToUnicode CMap + --pages + --section)
│   ├── mcp_server.mjs                # MCP Server (NDJSON & Content-Length, 6 tool ber-annotation, 15 resources, 7 prompts)
│   └── build_adapters.mjs            # Generator & drift-checker untuk adapters/ mandiri
├── adapters/                         # AGENTS.md, CLAUDE.md, achlysia.mdc, SYSTEM_PROMPT_COMPACT.md, SYSTEM_PROMPT.md
├── references/                       # Playbook modul & standar verifikasi
├── examples/                         # Contoh output per modul
├── evals/
│   └── trigger-and-integrity-evals.json
├── tests/                            # Suite pengujian otomatis
├── .github/workflows/ci.yml          # GitHub Actions CI (Ubuntu & Windows, Node 20 & 22)
├── README.md
├── README.id.md
└── LICENSE                           # MIT License (100% open source)
```

---

## Uji CLI & Pengujian Otomatis

```bash
# Cek kesiapan lingkungan & endpoint, sinkronisasi adapter, dan seluruh tes
npm run doctor
npm run adapters:check
npm test

# Cari jurnal Indonesia (GARUDA + DOAJ ID + OpenAlex ID) dalam format sitasi APA
node scripts/scholarly_search.mjs search --query "deteksi hoaks" --sources garuda,doaj,openalex --country ID --limit 5 --format apa

# Ekspor BibTeX dengan citekey unik dari literatur internasional
node scripts/scholarly_search.mjs search --query "retrieval augmented generation" --sources openalex,crossref,arxiv --limit 3 --format bibtex

# Ambil full-text Open Access (XML / HTML / --with-pdf) khusus bagian Metode
node scripts/scholarly_search.mjs fetch --doi "10.1038/s41586-021-03819-2" --with-pdf --section methods --format markdown

# Inspeksi & ekstraksi teks PDF lokal berdasarkan bagian
node scripts/pdf_inspect.mjs "./paper.pdf"
node scripts/pdf_extract.mjs "./paper.pdf" --section results --format text
```

Variabel lingkungan opsional: `ACHLYSIA_MAILTO`, `OPENALEX_API_KEY`, `S2_API_KEY`, dan `SERPAPI_API_KEY`.

---

## Lisensi

Dirilis sebagai proyek open-source di bawah [MIT License](./LICENSE).
