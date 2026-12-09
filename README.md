# Achlysia

**Think. Research. Challenge. Create.**

Achlysia adalah paket AI Agent Skill mandiri (*self-contained*, patuh standar terbuka [`agentskills.io`](https://agentskills.io)) yang dirancang agar berjalan di **semua AI coding agent** — termasuk **Claude Code**, **OpenAI Codex CLI**, **Cursor**, **Google Antigravity**, **Gemini CLI**, **GitHub Copilot**, **Windsurf**, **OpenCode**, **Cline**, dan **Roo Code**.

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
├── SKILL.md                          # Master Orchestrator (agentskills.io compliant, tool-agnostic)
├── package.json                      # Metadata & `npm test` (zero external dependencies)
├── scripts/
│   ├── scholarly_search.mjs          # CLI Node.js: search, verify DOI, citations, BibTeX/RIS
│   ├── pdf_inspect.mjs               # CLI Node.js: inspeksi struktur, enkripsi & jumlah halaman PDF
│   └── pdf_extract.mjs               # CLI Node.js: ekstraksi teks PDF (pdftotext / pure-Node zlib)
├── references/
│   ├── modules/
│   │   ├── forge.md
│   │   ├── scholar.md
│   │   ├── lens.md
│   │   ├── argus.md
│   │   ├── enchant.md
│   │   └── paraphrasing.md
│   ├── budget-and-scoring.md
│   ├── source-verification.md
│   ├── reasoning-frameworks.md
│   └── writing-standards.md
├── examples/
│   ├── forge-feasibility-example.md
│   ├── scholar-lens-workflow-example.md
│   ├── argus-critique-example.md
│   └── enchant-paraphrasing-example.md
├── evals/
│   └── trigger-and-integrity-evals.json
├── tests/
│   ├── spec-validation.test.mjs
│   ├── scholarly_search.test.mjs
│   └── pdf_tools.test.mjs
├── README.md
└── LICENSE
```

---

## Prasyarat

- **Node.js 18+** (diperlukan untuk seluruh skrip CLI dan `npm test`, tanpa `npm install`).
- **Opsional:** `pdftotext` (Poppler) meningkatkan akurasi ekstraksi PDF lokal pada agent yang tidak memiliki pembaca PDF biner bawaan (bila tidak tersedia, `pdf_extract.mjs` otomatis memakai ekstraktor `zlib` bawaan Node.js).
- Akses jaringan keluar dibutuhkan hanya saat menjalankan query/verifikasi API di modul **Scholar**.

---

## Cara Instalasi Lintas Semua AI Agent

### 1. Satu Perintah untuk Semua Agent (Skills CLI)
Pasang secara global untuk seluruh agent yang terpasang di mesin Anda:
```bash
npx skills add SamuelEdowardo/achlysia --all -g
```
Atau pilih agent tertentu (misalnya `claude-code`, `codex`, `cursor`, `antigravity`, `gemini-cli`, `github-copilot`, `opencode`, `windsurf`, `cline`):
```bash
npx skills add SamuelEdowardo/achlysia -a claude-code cursor codex antigravity -g
```

### 2. Instalasi Manual per Agent
Salin folder repositori ini (minimal `SKILL.md`, `references/`, `scripts/`) ke direktori skills milik agent Anda:

| AI Agent | Global Path | Workspace / Project Path |
|---|---|---|
| **Standar Lintas Agent** | `~/.agents/skills/achlysia/` | `.agents/skills/achlysia/` |
| **Claude Code** | `~/.claude/skills/achlysia/` | `.claude/skills/achlysia/` |
| **OpenAI Codex CLI** | `~/.codex/skills/achlysia/` | `.agents/skills/achlysia/` |
| **Cursor** | `~/.cursor/skills/achlysia/` | `.cursor/skills/achlysia/` |
| **Google Antigravity** | `~/.gemini/config/skills/achlysia/` | `.agents/skills/achlysia/` |
| **GitHub Copilot** | — | `.github/skills/achlysia/` |

---

## Penggunaan Cepat

Panggil `/achlysia` atau ajukan pertanyaan riset/strategi secara natural:

- *"Bantu evaluasi ide aplikasi AI pencatat keuangan dengan budget Rp0 untuk portofolio."* → Mengaktifkan **Forge** (+ **Argus** bila perlu).
- *"Carikan paper 2022–2025 tentang retrieval-augmented generation di domain medis, sertakan BibTeX dan verifikasi DOI-nya."* → Mengaktifkan **Scholar** via `scripts/scholarly_search.mjs`.
- *"Bandingkan dua PDF paper ini dan temukan research gap-nya."* → Mengaktifkan **Lens** (`scripts/pdf_inspect.mjs` + pembaca PDF native atau `scripts/pdf_extract.mjs`).
- *"Kritisi rencana migrasi arsitektur kami dan cari titik kegagalannya."* → Mengaktifkan **Argus**.
- *"Rapikan dan pertajam draf pendahuluan proposal skripsi saya ini tanpa mengarang data baru."* → Mengaktifkan **Enchant**.
- *"Parafrasakan paragraf tinjauan pustaka ini agar natural dan tetap menjaga sitasi aslinya."* → Mengaktifkan **Paraphrasing**.

---

## Uji CLI & Pengujian Otomatis

```bash
# Jalankan seluruh unit test dan validator spesifikasi agentskills.io
npm test

# Cari paper di OpenAlex, arXiv, dan PubMed
node scripts/scholarly_search.mjs search --query "retrieval augmented generation" --sources openalex,arxiv,pubmed --limit 5 --year-from 2022 --format markdown

# Ekspor hasil pencarian langsung ke format BibTeX
node scripts/scholarly_search.mjs search --query "retrieval augmented generation" --sources openalex,crossref --limit 3 --format bibtex

# Verifikasi DOI dan telusuri sitasi masuk & referensi
node scripts/scholarly_search.mjs verify --doi "10.1038/s41586-021-03819-2" --format markdown
node scripts/scholarly_search.mjs citations --doi "10.1038/s41586-021-03819-2" --direction both --limit 3 --format markdown

# Inspeksi & ekstraksi teks PDF lokal
node scripts/pdf_inspect.mjs "./paper.pdf"
node scripts/pdf_extract.mjs "./paper.pdf" --format text
```

Opsional: set environment variable `ACHLYSIA_MAILTO=email@anda.com` untuk jalur polite-pool OpenAlex/Crossref.

---

## Lisensi

Lihat [LICENSE](./LICENSE) (MIT License).
