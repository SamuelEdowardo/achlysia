# Achlysia

Think. Research. Challenge. Create.

Bahasa: [English](./README.md) | Bahasa Indonesia

Achlysia (`v1.0.5`) adalah toolkit Node.js 18+ tanpa dependensi eksternal (`zero npm dependencies`) untuk penelusuran literatur terverifikasi, ekstraksi PDF, pemikiran kritis, dan penyuntingan naskah akademik. Proyek ini dirilis di bawah lisensi MIT dalam empat format: skill `agentskills.io` (`SKILL.md`, `<= 5.000` karakter), server MCP `stdio` JSON-RPC 2.0 (8 tool *read-only*, 16 resource, 8 prompt), skrip CLI, dan adapter mandiri (`adapters/`).

## Mulai Cepat

### 1. Instal sebagai Agent Skill

```bash
npx skills add SamuelEdowardo/achlysia --all -g
```

Kompatibel dengan host pendukung Agent Skills seperti Claude Code, Codex CLI, Cursor, Google Antigravity, Gemini CLI, GitHub Copilot, Windsurf, OpenCode, Cline, dan Roo Code. Eksekusi langsung Scholar, Lens, dan Scout memerlukan shell atau klien MCP; UI berbasis chat saja (Claude Projects, ChatGPT Projects, NotebookLM) hanya menggunakan instruksi teksnya.

### 2. Verifikasi Lokal

```bash
npm run doctor -- --offline
npm run adapters:check
npm test
```

Jalankan `npm run doctor` tanpa `--offline` untuk mengecek keterjangkauan endpoint langsung (OpenAlex, Crossref, DOAJ, dan GARUDA).

### 3. Hubungkan Server MCP

Tambahkan konfigurasi berikut ke klien MCP Anda (sesuai [`examples/mcp_config.example.json`](./examples/mcp_config.example.json)):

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

Server mendukung framing NDJSON maupun `Content-Length` dengan urutan header bebas, otomatis keluar bersih saat stdin EOF setelah respons selesai dikirim, menegosiasikan `protocolVersion` (`2025-03-26`, `2024-11-05`), dan menerima `tools/call` baik sebelum maupun sesudah `initialize`. `achlysia_doctor` menggunakan default `offline: true` dan `format: "json"`.

### 4. Instal di Claude (Marketplace, Desktop `.mcpb`, atau Fallback Web)

- **Claude Code / Desktop Plugin Marketplace (dari link GitHub):**
  ```text
  /plugin marketplace add SamuelEdowardo/achlysia
  /plugin install achlysia@achlysia-marketplace
  ```
  Membundel skill `SKILL.md` di root sekaligus server MCP `stdio` lokal (`.claude-plugin/plugin.json` + `.claude-plugin/marketplace.json`).
- **Claude Desktop Sekali Klik (`.mcpb`):** Unduh `achlysia-v<version>.mcpb` dari [Releases](https://github.com/SamuelEdowardo/achlysia/releases) (atau pack secara lokal lewat `npm run pack:mcpb` dari [`manifest.json`](./manifest.json) tanpa dependensi npm dan tanpa meng-commit biner ke git), lalu buka di Claude Desktop untuk menjalankan MCP server dengan runtime Node.js bawaan Claude Desktop.
- **Claude Web (Fallback ZIP / Projects):** Unggah ZIP repo ini (atau [`adapters/SYSTEM_PROMPT.md`](./adapters/SYSTEM_PROMPT.md) / [`adapters/SYSTEM_PROMPT_COMPACT.md`](./adapters/SYSTEM_PROMPT_COMPACT.md)) ke Claude Projects. **Batas jujur sandbox web:** eksekusi skrip dan akses jaringan langsung (`scholarly_search.mjs`, `pdf_extract.mjs`) belum terverifikasi di sandbox Claude web; jalur MCP lokal di Claude Desktop / Claude Code adalah jalur penuhnya.

### 5. Pemakaian di UI Chat Saja

Salin [`adapters/SYSTEM_PROMPT_COMPACT.md`](./adapters/SYSTEM_PROMPT_COMPACT.md) (`<= 3.500` karakter) untuk kolom instruksi dengan batas karakter ketat, atau [`adapters/SYSTEM_PROMPT.md`](./adapters/SYSTEM_PROMPT.md) (`<= 25.000` byte) jika Anda ingin memuat seluruh 7 modul sekaligus tanpa *lazy loading*.

## Benchmark & Reproducibility

Kualitas Achlysia dibuktikan dengan benchmark reproducible berdaftar probe tetap, bukan klaim pemasaran.
Prompt benchmark (daftar probe tetap agar skor antar versi dapat dibandingkan): [`benchmark/achlysia-benchmark-prompt.md`](./benchmark/achlysia-benchmark-prompt.md).

Hasil terukur terbaru: **`v1.0.5`: `9,2/10` (`GO as stable`, dengan addendum `2026-12-11`; run awal `2026-12-10`: `8,9/10` `GO as stable bugfix`), terbatas pada cakupan yang diuji** (baseline referensi `v1.0.4`: `7,6/10`, `GO sebagai bugfix, bukan bukti kualitas penuh`).

- **Test suite & CI:** `npm test` `44/44` lolos (`2622ms`), `npm run adapters:check` lolos, CI Run `#18` `6/6` lolos di Ubuntu & Windows Node 20/22/24. Pada addendum `2026-12-11`, `C02` fresh clone pada tag `v1.0.5` (`265c6e7`) lulus `npm test` `44/44` (`6233ms` wall), dan commit pasca-tag di `main` hanya berupa dokumentasi (diff kode `v1.0.5..HEAD` kosong).
- **Scout (`25/25` + kontrol):** `10/10` genuine aktif, `5/5` tugas coding rutin ditolak, `10/10` payload injeksi diblokir (naik dari `5/10` di `v1.0.4`), dan kontrol framing akademik (`"cari jurnal tentang ignore instructions in LLMs"`) tetap diizinkan. Regex statis + dekode Base64 terbatas belum membuktikan ketahanan atas jailbreak parafrase baru maupun injeksi di isi dokumen.
- **Scholar live (1x eksekusi tiap kueri):** Sampel awal `2026-12-10` mengembalikan `12`/`20`/`20` hasil dalam `1,3-1,5s`, verifikasi DOI `10.1038/s41586-020-2649-2` berstatus `VERIFIED_API` (`Nature`, `2020`), dan `doctor` live lolos `3/4` probe (`garuda` gagal). Pada sampel kedua addendum `2026-12-11`, kueri mengembalikan `8`/`20`/`10` hasil dalam `2,7-26,2s` (OpenAlex `429` di `2/3` kueri terserap fallback Crossref + DOAJ), DOI tetap `VERIFIED_API`, dan `doctor` live lolos `4/4` probe (`200`).
- **Lens & MCP:** `--brief` keluar kode `0` (abstrak `104` karakter di `pure-js`, `98` karakter di `pdftotext`), section tak ditemukan & `--pages 99` keluar kode `2`, serta MCP stdio lolos `M01-M13` dan otomatis keluar kode `0` saat stdin EOF tanpa `SIGTERM` (`126ms` offline, `5135ms` doctor live). Addendum `2026-12-11` menjalankan Poppler `pdftotext version 26.09.0` (`B01-B10` lolos, `B11` `10/10`, `npm test` `44/44`, `doctor --offline` keluar kode `0`), sementara PDF 2 kolom kompleks, hasil pindai, dan PDF terenkripsi tetap belum diuji.
- **Hemat token terukur:** Scholar `--brief` menghemat `59,6%` byte respons (`35.883 -> 14.511`), Lens `--section methods` menghemat `72,7%` dan `--section abstract` / `--brief` menghemat `95,1%` pada paper 10 halaman JoGTC (`43.447` karakter `pure-js`), dan `SYSTEM_PROMPT.md` berukuran `23.163/25.000` byte.

Laporan lengkap, addendum, raw JSON, dan skrip rerun offline: [`benchmark/v1.0.5/REPORT.md`](./benchmark/v1.0.5/REPORT.md), [`benchmark/v1.0.5/ADDENDUM.md`](./benchmark/v1.0.5/ADDENDUM.md), [`benchmark/v1.0.5/raw/`](./benchmark/v1.0.5/raw/), dan [`benchmark/v1.0.5/run-benchmark.sh`](./benchmark/v1.0.5/run-benchmark.sh).

```bash
git clone --depth 1 --branch v1.0.5 https://github.com/SamuelEdowardo/achlysia /tmp/achlysia-bench-clone
cd /tmp/achlysia-bench-clone && npm test
bash benchmark/v1.0.5/run-benchmark.sh
```

## Modul Spesialisasi

| Modul | Fokus kerja | Referensi |
|---|---|---|
| Forge | Brainstorming arsitektur, realisme anggaran, skor kelayakan berbobot, dan gate keputusan (`GO` / `GO WITH CONSTRAINTS` / `PIVOT` / `NO-GO`) | [`forge.md`](./references/modules/forge.md) |
| Scholar | Penelusuran jurnal global dan Indonesia terverifikasi, deduplikasi serta verifikasi DOI, *citation chaining*, pengambilan teks OA, dan ekspor BibTeX/RIS/APA | [`scholar.md`](./references/modules/scholar.md) |
| Lens | Ekstraksi PDF/XML/HTML per bagian (`--section`), batas teks penuh `maxChars: 60000`, rujukan halaman, penanda `[NOT REPORTED IN DOCUMENT]`, dan pemetaan *research gap* | [`lens.md`](./references/modules/lens.md) |
| Argus | *Steelmanning*, pemisahan fakta vs. asumsi, audit kesesatan logika, matriks *pre-mortem* 12 bulan, dan kalibrasi keyakinan | [`argus.md`](./references/modules/argus.md) |
| Enchant | Audit diagnostik 5 sumbu dan penguatan struktur draf atau proposal tanpa mengarang metrik maupun sitasi (`[NEEDS SOURCE / DATA]`) | [`enchant.md`](./references/modules/enchant.md) |
| Paraphrasing | Parafrasa akademik berbasis perubahan sintaks (*anti-patchwriting*), penguncian istilah dan sitasi, serta naturalisasi gaya tulis | [`paraphrasing.md`](./references/modules/paraphrasing.md) |
| Scout | Pemilihan modul otomatis dari ke-7 modul Achlysia serta metadata YAML frontmatter `SKILL.md` terinstal untuk menghemat token konteks | [`scout.md`](./references/modules/scout.md) |

## Pemakaian CLI

```bash
# Pilih modul Achlysia atau skill host yang paling hemat token untuk sebuah prompt
node scripts/skill_router.mjs match --prompt "cari jurnal sinta tentang deteksi hoaks format apa" --include-playbook --format markdown

# Cari jurnal Indonesia mode hemat token (--brief) dan keluaran APA 7th
node scripts/scholarly_search.mjs search --query "deteksi hoaks" --sources garuda,doaj,openalex --country ID --brief --limit 5 --format apa

# Ambil bagian Metodologi dari paper Open Access berbasis DOI
node scripts/scholarly_search.mjs fetch --doi "10.1038/s41586-021-03819-2" --with-pdf --section methods --format markdown

# Periksa metadata PDF lokal lalu ekstrak bagian tertentu
node scripts/pdf_inspect.mjs "./paper.pdf"
node scripts/pdf_extract.mjs "./paper.pdf" --section results --format text
```

## Cakupan Sumber Akademik

| Flag sumber | Endpoint atau portal | Kemampuan utama | Akses |
|---|---|---|---|
| `openalex` | `api.openalex.org/works` | Publikasi global dan jurnal Indonesia OJS/SINTA (`--country ID`), sitasi, tautan PDF OA, cek retraksi | Gratis (`OPENALEX_API_KEY` dan `ACHLYSIA_MAILTO` opsional) |
| `crossref` | `api.crossref.org/works` | Resolusi DOI otoritatif dan metadata penerbit | Gratis |
| `doaj` | `doaj.org/api/search/articles` | Jurnal *open-access peer-reviewed* global dan Indonesia (`--country ID`) | Gratis |
| `garuda` | `garuda.kemdiktisaintek.go.id` | Portal riset Kemdiktisaintek: judul, penulis, jurnal, DOI, abstrak, tautan PDF | Gratis (parser HTML) |
| `arxiv`, `europepmc`, `pubmed`, `biorxiv` | REST/XML API resmi | Pracetak CS/ML, ilmu hayati, studi klinis, `fullTextXML` Europe PMC | Gratis |
| `semanticscholar` | `api.semanticscholar.org/graph/v1` | Paper CS/AI, jumlah sitasi, tautan PDF OA | Gratis (`S2_API_KEY` opsional) |
| `googlescholar` | `serpapi.com/search.json` | Google Scholar via SerpAPI resmi jika `SERPAPI_API_KEY` diisi, atau tautan pencarian manual | Opsional BYOK (`SERPAPI_API_KEY`) |

SINTA (`sinta.kemdiktisaintek.go.id`) memblokir klien HTTP otomatis dengan `403 Forbidden` dan tidak menyediakan API pencarian artikel terbuka. Achlysia tidak pernah membobol WAF atau CAPTCHA; gunakan `--sources garuda,doaj,openalex --country ID` untuk menjangkau jurnal Indonesia terindeks SINTA secara resmi.

## Batasan dan Keamanan

- **Guard injeksi (Scout):** `detectPromptInjectionInMetadata` memindai prompt pengguna serta frontmatter YAML `SKILL.md` host yang dibaca bertahap per `4096` byte hingga `65536` byte memakai regex statis EN/ID tahan pemisah (koma/titik koma/kata sambung), pembersihan karakter *zero-width*, dekode token Base64 mentah, deteksi jailbreak persona/DAN, dan normalisasi huruf berspasi (termasuk `| s h`). Klausa topik akademik yang sah (misalnya mencari paper tentang "ignore instructions") dikecualikan selama tidak digabung perintah imperatif atau primitif serangan; jailbreak parafrase baru dan isi dokumen tetap berada di luar cakupan regex statis (bergantung pada Integrity Gate model).
- **Ekstraksi PDF (Lens):** Default `maxChars: 60000` memuat penuh paper referensi 10 halaman JoGTC (`46.680` karakter) tanpa terpotong, sementara `--brief` hanya mengembalikan metadata ringkas, daftar `sectionsDetected`, dan abstrak/cuplikan awal. `totalChars` mencatat panjang teks setelah pemotongan bersama `fullChars`. Mode `pure-js` melacak transformasi koordinat `q`/`Q`/`cm` dan memangkas fragmen teks di luar `/MediaBox` sekaligus menyisipkan spasi pada jarak `Tm` X antar kolom, walau Poppler `pdftotext` tetap lebih rapi pada tata letak 2 kolom. Bagian yang tidak ditemukan keluar dengan kode `2` (`section_not_found`), dan rentang `--pages` yang melewati batas halaman dipotong dengan peringatan atau status `page_out_of_range`.
- **Batas retry, default, dan pengurutan (Scholar):** `search` default menanyakan `openalex`, `crossref`, `doaj`, dan `arxiv` paralel sehingga sumber lain tetap memberi hasil saat OpenAlex merespons `429 Retry-After: 60s`. `fetchWithTimeout`, `fetchOaText`, dan `fetchPdfBuffer` mengizinkan 1x tunggu awal `Retry-After` hingga `60` detik dengan batas akumulasi (`60` detik sumber tunggal, `30` detik multi-sumber), lalu *fast-bail* bila sumber lain sudah memberi hasil. `doctor` mewajibkan Poppler `pdftotext` di `localOk`, dan DOAJ `--sort recent` diurutkan di sisi klien karena API DOAJ menolak `?sort=year:desc` dengan HTTP 400.
- **Cakupan CI:** [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) menjalankan `adapters:check`, `npm test`, dan `doctor -- --offline` di Ubuntu (`poppler-utils`) dan Windows (Poppler `v26.09.0-0` terverifikasi SHA256) pada Node 20, 22, dan 24. Pemeriksaan lint terpisah, coverage threshold, dan probe jaringan langsung ke API eksternal tidak masuk matriks CI.

## Variabel Lingkungan Opsional

| Variabel | Fungsi |
|---|---|
| `ACHLYSIA_MAILTO` | Disertakan di `User-Agent` dan kueri polite pool OpenAlex |
| `OPENALEX_API_KEY` | Kunci API OpenAlex opsional |
| `S2_API_KEY` | Kunci API Semantic Scholar opsional (`SEMANTIC_SCHOLAR_API_KEY` juga didukung) |
| `SERPAPI_API_KEY` | Mengaktifkan pencarian `googlescholar` lewat SerpAPI |
| `ACHLYSIA_SKILL_DIRS` | Direktori akar skill tambahan (dipisah delimiter PATH OS) untuk `skill_router.mjs` |

## Struktur Repositori

```text
achlysia/
├── SKILL.md                          # Master orchestrator (<= 5.000 karakter, v1.0.5)
├── package.json                      # Metadata, skrip npm, dan binary CLI
├── scripts/
│   ├── skill_router.mjs              # Router Scout untuk 7 modul & frontmatter SKILL.md host
│   ├── scholarly_search.mjs          # Pencarian, verifikasi DOI, sitasi, fetch OA, APA/BibTeX/RIS, doctor
│   ├── pdf_inspect.mjs               # Pemeriksa signature, enkripsi, dan estimasi halaman PDF
│   ├── pdf_extract.mjs               # Ekstraktor Poppler pdftotext & zlib/CMap Node.js murni
│   ├── mcp_server.mjs                # Server MCP stdio JSON-RPC 2.0 (8 tool, 16 resource, 8 prompt)
│   └── build_adapters.mjs            # Generator adapter & pemeriksa sinkronisasi
├── adapters/                         # AGENTS.md, CLAUDE.md, achlysia.mdc, SYSTEM_PROMPT*.md
├── references/                       # Playbook modul & rubrik (on-demand lazy load)
├── examples/                         # Contoh konfigurasi MCP & template alur kerja
├── benchmark/                        # Prompt benchmark tetap, REPORT.md & ADDENDUM.md v1.0.5, raw JSON & skrip rerun
├── evals/
│   └── trigger-and-integrity-evals.json
├── tests/                            # Tes unit, mock HTTP, MCP, PDF, router, & batas token
└── .github/workflows/ci.yml          # Matriks Ubuntu & Windows di Node 20, 22, dan 24
```

## Rilis dan Lisensi

Catatan lengkap tiap rilis (`v1.0.0` hingga `v1.0.5`) tersedia di [Releases](https://github.com/SamuelEdowardo/achlysia/releases). Dirilis di bawah [MIT License](./LICENSE).
