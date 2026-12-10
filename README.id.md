# Achlysia

**Think. Research. Challenge. Create.**

> 🌐 **Bahasa:** [English](./README.md) | Bahasa Indonesia

Achlysia (`v1.0.1`) adalah sistem intelijen riset dan pemikiran kritis **hemat-token, 100% open source (MIT), dan tanpa dependensi eksternal (`zero npm dependencies`)** untuk semua AI agent & klien MCP modern:

1. **Agent Skills (`SKILL.md`):** Arsitektur *token-first* patuh [`agentskills.io`](https://agentskills.io) (`<= 5.000` karakter) dengan *strict lazy-load* dan **Adaptive Output Density** (ringkas/`Brief` secara default, penuh saat diminta).
2. **Dynamic Skill Discovery (`scripts/skill_router.mjs` — Modul 07: Scout):** Otomatis mencocokkan prompt EN/ID dengan ke-7 modul Achlysia maupun metadata frontmatter `SKILL.md` yang sudah terinstal di host Anda, sehingga AI cukup memuat skill/modul yang paling relevan tanpa memboroskan token konteks.
3. **MCP Server (`scripts/mcp_server.mjs`):** Server `stdio` JSON-RPC 2.0 mendukung **NDJSON** + **`Content-Length`**, **`readOnlyHint` annotations**, **8 tools** (termasuk `achlysia_match_skill` dan `achlysia_doctor`), **16 MCP resources**, dan **8 MCP prompts**.
4. **Self-Contained Adapters (`adapters/`):** `AGENTS.md`, `CLAUDE.md`, `.cursor/rules/achlysia.mdc`, `SYSTEM_PROMPT_COMPACT.md` (`<= 3.500` kar), dan `SYSTEM_PROMPT.md`.

---

## Yang Baru di v1.0.1

- **Keandalan & Presisi Lens (`P0-1`):** Normalisasi indentasi `pdftotext -layout` sebelum deteksi heading, dukungan heading sebaris (*inline*, mis. `Abstrak−...`), larangan fallback diam-diam mengembalikan teks penuh jika section tidak ditemukan (mengembalikan teks kosong + peringatan + exit code `2`), melewati stream gambar `/Subtype /Image`, dan default `maxChars: 60000` (sebelumnya `30000`) sehingga paper penuh 10 halaman muat tanpa terpotong.
- **Presisi Routing & Keamanan Scout (`P0-3` / `P1-3`):** Perluasan eksklusi PR review, backend debug, dan UI/CSS rutin EN/ID; ambang aktivasi `rawScore >= 4` + tie-breaker spesifisitas; serta perluasan deteksi injeksi pada prompt & frontmatter tanpa menandai komentar HTML biasa.
- **Server MCP (`P0-4` / `P0-5` / `P1-5`):** Pesan tanpa `id` ditangani senyap sesuai JSON-RPC 2.0; parser stdio mendukung header apa pun sebelum `Content-Length` (`Content-Type`-first aman); `achlysia_doctor` kembali default `offline: true, format: "json"`; validasi `-32602` menolak argumen tak dikenal, argumen hilang, string kosong, `yearFrom > yearTo`, & rentang `pages` tak valid; opsi `pureJs` + negosiasi `protocolVersion`.
- **Keandalan Scholar, Doctor, GARUDA & APA 7th (`P1-1`–`P1-6`):** Retry HTTP `408`/`500` + hormati `Retry-After` hingga 60 detik, status `localOk`/`networkOk`/`ok` jujur di `doctor`, toleransi selector GARUDA + deteksi error halaman pendek, DOAJ sort sisi klien tahun menurun (API DOAJ menolak `?sort=year:desc` dengan 400), union penulis & cek preprint hasil gabungan di `verifyDoi`, serta output APA 7th bersih (`van der`, `de la`, penulis korporat, tanpa suffix `[VERIFIED_*]`).

---

## Tujuh Modul Spesialisasi

1. **Forge:** Brainstorming arsitektur *first-principles*, analisis anggaran realistis, bobot kelayakan dinamis, dan *Decision Gate* (`GO` / `GO WITH CONSTRAINTS` / `PIVOT` / `NO-GO`).
2. **Scholar:** Penelusuran literatur global & Indonesia (**OpenAlex**, **Crossref**, **DOAJ** dengan sortir tahun menurun di sisi klien untuk `recent`, **GARUDA Kemdiktisaintek**, **arXiv**, **Europe PMC**, **PubMed**, **Semantic Scholar**, **bioRxiv/medRxiv**, plus opsional **Google Scholar** via `SERPAPI_API_KEY`), dengan `--country ID`, `--brief`, deduplikasi & verifikasi DOI, *citation chaining*, `fetch` OA (`XML`/`HTML`/`--with-pdf`), serta ekspor BibTeX/RIS/APA.
3. **Lens:** Pembacaan & perbandingan paper lintas disiplin dengan `--section` (`maxChars: 60000` default untuk teks penuh — gunakan `--section`/`--brief` untuk batch 3+ paper; PDF 2 kolom penuh memerlukan Poppler `pdftotext`), rujukan `[Sec/p./Table]`, penanda `[NOT REPORTED IN DOCUMENT]`, dan 6 dimensi *research gap*.
4. **Argus:** Evaluasi pemikiran kritis dengan *Steelmanning*, pemisahan fakta vs asumsi, audit bias, *Pre-Mortem* 12 bulan, dan *Confidence Calibration* (`HIGH` / `MEDIUM` / `LOW`).
5. **Enchant:** Audit diagnostik 5 sumbu dan penyempurnaan struktur draf/proposal tanpa mengarang bukti (`[NEEDS SOURCE / DATA]`).
6. **Paraphrasing:** Parafrasa akademik berbasis transformasi sintaks (*anti-patchwriting*), kunci istilah teknis/kualifier/sitasi, dan naturalisasi (*anti-AI-tell*).
7. **Scout:** Pencarian skill & modul otomatis (`scripts/skill_router.mjs` / `achlysia_match_skill`) dari 7 modul Achlysia & `SKILL.md` terinstal (membaca YAML frontmatter saja) untuk memangkas token konteks.

---

## Cakupan Jurnal Indonesia & Google Scholar

- **`garuda` ([GARUDA Kemdiktisaintek](https://garuda.kemdiktisaintek.go.id))**, **`doaj --country ID`**, **`openalex --country ID`**, dan **`crossref`** secara otomatis menjangkau ribuan artikel jurnal Indonesia terakreditasi (termasuk jurnal SINTA yang memakai DOI Crossref / indeks DOAJ / GARUDA).
- **SINTA (`403 Forbidden`) & Google Scholar (reCAPTCHA):** Achlysia tidak pernah membobol WAF/CAPTCHA. `googlescholar` berjalan legal melalui kunci API opsional pengguna sendiri (`SERPAPI_API_KEY`); tanpa kunci tersebut atau saat diminta `sinta`, CLI melaporkan batasannya secara transparan dan mengarahkan ke tautan pencarian resmi serta sumber `garuda,doaj,openalex --country ID`.

---

## Contoh Pemakaian & Pengujian

```bash
# Instalasi global ke seluruh AI coding agent
npx skills add SamuelEdowardo/achlysia --all -g

# Diagnostik, cek sinkronisasi adapter, & jalankan tes (termasuk batas token v1.0)
npm run doctor
npm run adapters:check
npm test

# Scout: cari modul/skill terhemat yang cocok dengan prompt
node scripts/skill_router.mjs match --prompt "cari jurnal sinta tentang deteksi hoaks format apa" --include-playbook --format markdown

# Cari jurnal Indonesia (GARUDA + DOAJ ID + OpenAlex ID) mode hemat token (--brief)
node scripts/scholarly_search.mjs search --query "deteksi hoaks" --sources garuda,doaj,openalex --country ID --brief --limit 5 --format apa

# Ambil bagian Metodologi dari paper Open Access atau PDF lokal (default maxChars: 60000 untuk teks penuh)
node scripts/scholarly_search.mjs fetch --doi "10.1038/s41586-021-03819-2" --with-pdf --section methods --format markdown
node scripts/pdf_extract.mjs "./paper.pdf" --section results --format text
```

---

## Lisensi

Dirilis 100% open source di bawah [MIT License](./LICENSE).
