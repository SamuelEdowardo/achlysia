# Achlysia

**Think. Research. Challenge. Create.**

> 🌐 **Bahasa:** [English](./README.md) | Bahasa Indonesia

Achlysia (`v1.0.2`) adalah sistem intelijen riset dan pemikiran kritis **hemat-token, 100% open source (MIT), dan tanpa dependensi eksternal (`zero npm dependencies`)** untuk semua AI agent & klien MCP modern:

1. **Agent Skills (`SKILL.md`):** Arsitektur *token-first* patuh [`agentskills.io`](https://agentskills.io) (`<= 5.000` karakter) dengan *strict lazy-load* dan **Adaptive Output Density** (ringkas/`Brief` secara default, penuh saat diminta). Kompatibel sebagai skill/rule pada host pendukung Agent Skills (eksekusi live Scholar/Lens/Scout memerlukan shell/MCP; UI chat saja hanya menerima instruksi teks).
2. **Dynamic Skill Discovery (`scripts/skill_router.mjs` — Modul 07: Scout):** Otomatis mencocokkan prompt EN/ID dengan ke-7 modul Achlysia maupun metadata frontmatter `SKILL.md` yang sudah terinstal di host Anda, sehingga AI cukup memuat skill/modul yang paling relevan tanpa memboroskan token konteks. Guard regex statis EN/ID + pembersihan *zero-width* memindai prompt & frontmatter (host skill yang terindikasi injeksi dikecualikan ke `blockedHostSkills`; tidak menangkap jailbreak semantik/Base64).
3. **MCP Server (`scripts/mcp_server.mjs`):** Server `stdio` JSON-RPC 2.0 mendukung **NDJSON** + **`Content-Length`**, **`readOnlyHint` annotations**, **8 tools** (termasuk `achlysia_match_skill` dan `achlysia_doctor`), **16 MCP resources**, dan **8 MCP prompts**.
4. **Self-Contained Adapters (`adapters/`):** `AGENTS.md`, `CLAUDE.md`, `.cursor/rules/achlysia.mdc`, `SYSTEM_PROMPT_COMPACT.md` (`<= 3.500` kar), dan `SYSTEM_PROMPT.md`.

---

## Yang Baru di v1.0.2

- **Routing Berjenjang, Batas Frasa & Guard Injeksi ID/Zero-Width di Scout (`P0-1` / `P0-2` / `P1-6`):** Mengganti gate datar `rawScore >= 4` dengan gerbang berjenjang agar prompt riset pendek (mis. `"analisis jurnal IEEE ini"`, `"literature review tentang RAG"`) aktif presisi sementara gate coding/PR mengevaluasi dominasi niat (*intent*), menerapkan batas kata penuh pada frasa majemuk, menambahkan deteksi injeksi Bahasa Indonesia/posesif/*zero-width*, serta memblokir skill/aktivasi terindikasi injeksi secara default.
- **Venue GARUDA, Doctor Jujur, Batas Tunggu Retry & APA di Scholar (`P1-1`–`P1-3` / `P2`):** Mengekstrak `venue` GARUDA dari segmen nama jurnal sebelum `Vol`/`No`/`(YYYY)`, mewajibkan semua probe (`4/4`) untuk `doctor.networkOk` (`degraded: true` + `probesPassed` saat parsial, `null` saat offline, peringatan `pdftotextOk`), membatasi akumulasi tunggu retry per sumber `30000ms` agar hasil parsial segera kembali, mengetatkan `oaPdfUrl` DOAJ hanya untuk tautan PDF, mengurutkan sumber secara deterministik, menambahkan lembaga Indonesia (`Badan Pusat Statistik`) & inisial bertanda hubung (`Picard, J.-L.`) pada APA 7th.
- **MCP Optional Blank Strings & Framing (`P1-4` / `P2d,e,f`):** String kosong opsional (`doi: " "`, `section: " "`) diperlakukan tidak ada alih-alih `-32602`, `notifications/*` ber-`id` dibalas `-32601` sesuai JSON-RPC 2.0, frame header terpotong di EOF memancarkan `-32700`, dan timeout `doctor` diseragamkan `5000ms`.
- **Lens 2-Kolom & Kontrak Error JSON (`P1-5`):** Mode `pure-js` kini menyisipkan spasi antar kolom berdasarkan jarak koordinat X `Tm`, serta mode JSON mengembalikan `extractionStatus: "section_not_found"` / `"page_out_of_range"` disertai peringatan `stderr` & exit code `2`.

---

## Tujuh Modul Spesialisasi

1. **Forge:** Brainstorming arsitektur *first-principles*, analisis anggaran realistis, bobot kelayakan dinamis, dan *Decision Gate* (`GO` / `GO WITH CONSTRAINTS` / `PIVOT` / `NO-GO`).
2. **Scholar:** Penelusuran literatur global & Indonesia (**OpenAlex**, **Crossref**, **DOAJ** dengan sortir tahun menurun di sisi klien untuk `recent`, **GARUDA Kemdiktisaintek**, **arXiv**, **Europe PMC**, **PubMed**, **Semantic Scholar**, **bioRxiv/medRxiv**, plus opsional **Google Scholar** via `SERPAPI_API_KEY`), dengan `--country ID`, `--brief`, deduplikasi & verifikasi DOI, *citation chaining*, `fetch` OA (`XML`/`HTML`/`--with-pdf`), serta ekspor BibTeX/RIS/APA.
3. **Lens:** Pembacaan & perbandingan paper lintas disiplin dengan `--section` (`maxChars: 60000` default — cukup untuk paper 10 halaman JoGTC `46.680` karakter tanpa terpotong, meski paper lebih padat dapat melewati batas dan menandai `truncated: true`; gunakan `--section`/`--brief` untuk batch 3+ paper; tata letak PDF 2 kolom penuh tidak didukung secara rapi untuk urutan baca tanpa Poppler `pdftotext`), rujukan `[Sec/p./Table]`, penanda `[NOT REPORTED IN DOCUMENT]`, dan 6 dimensi *research gap*.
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
