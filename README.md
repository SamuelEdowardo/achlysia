# Achlysia

**Think. Research. Challenge. Create.**

Achlysia adalah paket AI Agent Skill mandiri (*self-contained*) untuk **Google Antigravity** (IDE, Antigravity 2.0, CLI `agy`) dan ekosistem terbuka `SKILL.md`. Achlysia menggabungkan satu master orchestrator (`achlysia`) dengan enam kapabilitas spesialisasi:

1. **Forge:** Brainstorming teknologi berbasis *first-principles*, analisis anggaran, bobot kelayakan dinamis per konteks proyek, dan *Decision Gate* (`GO` / `GO WITH CONSTRAINTS` / `PIVOT` / `NO-GO`).
2. **Scholar:** Penelusuran literatur akademik dan verifikasi DOI deterministik lewat API terbuka (**OpenAlex**, **Crossref**, **arXiv**, **Europe PMC**) tanpa mengarang sitasi.
3. **Lens:** Pembacaan dan perbandingan paper lintas disiplin (AI/ML, Eksperimental/Medis, Kualitatif/Sosial, Systems, Literature Review) dengan rujukan lokasi bukti dan penanda `[NOT REPORTED IN DOCUMENT]`.
4. **Argus:** Evaluasi pemikiran kritis dengan *Steelmanning*, pemisahan fakta vs asumsi, *Pre-Mortem Analysis*, dan *Confidence Calibration* (`HIGH` / `MEDIUM` / `LOW`).
5. **Enchant:** Audit diagnostik dan penyempurnaan struktur, kejelasan, serta ketajaman draf ide, proposal, maupun naskah tanpa mengarang bukti (`[NEEDS SOURCE / DATA]`).
6. **Paraphrasing:** Parafrasa akademik berbasis transformasi sintaks (*anti-patchwriting*) dengan kunci istilah teknis & sitasi, serta naturalisasi tulisan (*anti-AI-tell*).

---

## Struktur Direktori

```text
achlysia/
├── SKILL.md                          # Master Orchestrator & routing rules
├── scripts/
│   ├── scholarly_search.mjs          # CLI Node.js (zero-dep): OpenAlex, Crossref, arXiv, Europe PMC
│   └── pdf_inspect.mjs               # CLI Node.js (zero-dep): inspeksi struktur & teks PDF lokal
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
├── README.md
└── LICENSE
```

---

## Prasyarat

- **Node.js 18+** (diperlukan untuk skrip `scripts/scholarly_search.mjs` dan `scripts/pdf_inspect.mjs`, tanpa perlu `npm install`).
- Akses jaringan keluar dibutuhkan hanya saat menjalankan pencarian atau verifikasi DOI di modul **Scholar**.

---

## Cara Instalasi di Google Antigravity

### Global (Aktif di Semua Proyek)
Salin folder skill ini ke direktori skill global Antigravity:

- **Windows (PowerShell):**
  ```powershell
  Copy-Item -Recurse -Force . "$env:USERPROFILE\.gemini\config\skills\achlysia"
  ```
- **macOS / Linux:**
  ```bash
  mkdir -p ~/.gemini/config/skills
  cp -R . ~/.gemini/config/skills/achlysia
  ```

### Per Proyek (Workspace-Scoped)
Salin ke `.agents/skills/achlysia/` di root proyek target.

### Menggunakan Skills CLI (`npx skills`)
Jika ingin memasang langsung dari repositori GitHub:
```bash
npx skills add SamuelEdowardo/achlysia -g
```

---

## Penggunaan Cepat

Panggil `/achlysia` atau ajukan pertanyaan riset/strategi secara natural:

- *"Bantu evaluasi ide aplikasi AI pencatat keuangan dengan budget Rp0 untuk portofolio."* → Mengaktifkan **Forge** (+ **Argus** bila perlu).
- *"Carikan paper 2022–2025 tentang retrieval-augmented generation di domain medis dan verifikasi DOI-nya."* → Mengaktifkan **Scholar** via `scripts/scholarly_search.mjs`.
- *"Bandingkan dua PDF paper ini dan temukan research gap-nya."* → Mengaktifkan **Lens** (`scripts/pdf_inspect.mjs` + `read_file`).
- *"Kritisi rencana migrasi arsitektur kami dan cari titik kegagalannya."* → Mengaktifkan **Argus**.
- *"Rapikan dan pertajam draf pendahuluan proposal skripsi saya ini tanpa mengarang data baru."* → Mengaktifkan **Enchant**.
- *"Parafrasakan paragraf tinjauan pustaka ini agar natural dan tetap menjaga sitasi aslinya."* → Mengaktifkan **Paraphrasing**.

---

## Uji CLI Skrip Secara Mandiri

```bash
# Cari paper di OpenAlex dan arXiv
node scripts/scholarly_search.mjs search --query "retrieval augmented generation" --sources openalex,arxiv --limit 5 --year-from 2022 --format markdown

# Verifikasi DOI tertentu
node scripts/scholarly_search.mjs verify --doi "10.1038/s41586-021-03819-2" --format markdown

# Periksa metadata PDF lokal
node scripts/pdf_inspect.mjs "./paper.pdf"
```

Opsional: set environment variable `ACHLYSIA_MAILTO=email@anda.com` untuk jalur polite-pool OpenAlex/Crossref.

---

## Lisensi

Lihat [LICENSE](./LICENSE) (MIT License).
