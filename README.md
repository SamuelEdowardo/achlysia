# Achlysia

Think. Research. Challenge. Create.

[![Latest release](https://img.shields.io/github/v/release/SamuelEdowardo/achlysia)](https://github.com/SamuelEdowardo/achlysia/releases/latest)
[![License: MIT](https://img.shields.io/github/license/SamuelEdowardo/achlysia)](LICENSE)
[![Node.js 18+](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![M8ven Score](https://m8ven.ai/badge/mcp/samueledowardo/achlysia)](https://m8ven.ai/mcp/samueledowardo/achlysia?s=readme)
[![On MCP Radar](https://mcp.liqiwa.com/badge.svg)](https://mcp.liqiwa.com/s/SamuelEdowardo--achlysia.html)

![Achlysia v1.1.0 CLI demo: general business-idea Forge routing, live DOI verification vs fake example DOI rejection, and 7 modular playbooks / Demo CLI Achlysia v1.1.0: routing ide usaha umum ke Forge, verifikasi DOI asli vs contoh sitasi palsu di Scholar, dan ringkasan 7 modul](./docs/assets/achlysia-demo.gif)

*Real CLI capture (`v1.1.0`): general business-idea routing to Forge (`1.00`), DOI `10.1038/s41586-020-2649-2` verified (`VERIFIED_API`, `not-retracted`), fake example DOI `10.9999/sitasi-palsu-2026` rejected (`UNVERIFIED`), and 7 on-demand modules. / Klip keluaran CLI asli (`v1.1.0`): routing ide usaha umum ke Forge (`1.00`), verifikasi DOI asli `VERIFIED_API` (`not-retracted`), penolakan contoh palsu `UNVERIFIED`, dan ringkasan 7 modul.*

**English** | **Bahasa Indonesia** (single bilingual file, zero drift between languages)

**EN:** Achlysia (`v1.1.0`) is a skill pack and zero-dependency Node.js 18+ toolkit for thinking before executing. It splits work across 7 modules and loads only the relevant module per task to keep context tokens lean, shipped under the MIT license across an `agentskills.io` orchestrator (`SKILL.md`), a `stdio` JSON-RPC 2.0 MCP server (8 read-only tools, 16 resources, 8 prompts), CLI scripts, and standalone prompt adapters (`adapters/`).

- **Forge:** Evaluates ideas and plans across any domain (apps, business, events, study, career, personal) from first principles (feasibility, money/time/effort costs, tradeoffs) and outputs a weighted score and decision gate.
- **Argus:** Red-teams any idea, plan, argument, or decision to expose flaws, hidden assumptions, and failure risks before you commit.
- **Scout:** Routes prompts automatically to the leanest module or host skill and blocks prompt-injection patterns.
- **Scholar:** Searches real academic sources (Crossref, OpenAlex, DOAJ, GARUDA, arXiv, Europe PMC, PubMed, Semantic Scholar, bioRxiv), verifies DOIs and Crossref `updated-by` retraction/editorial notices, and never fabricates citations.
- **Lens:** Inspects and extracts PDFs or open-access papers by section (`--section`, `--pages`, `--brief`) to avoid wasting tokens.
- **Enchant + Paraphrasing:** Refines drafts structurally and rewrites academic prose cleanly without changing meaning, qualifiers, or citations.

**ID:** Achlysia (`v1.1.0`) itu skill pack dan toolkit Node.js 18+ tanpa dependensi eksternal (`zero npm dependencies`) buat mikir sebelum eksekusi. Isinya 7 modul, dan yang dimuat cuma modul yang relevan supaya hemat token. Tersedia di bawah lisensi MIT dalam bentuk skill `agentskills.io` (`SKILL.md`), server MCP `stdio` JSON-RPC 2.0 (8 tool *read-only*, 16 resource, 8 prompt), skrip CLI, dan adapter mandiri (`adapters/`).

- **Forge – Si Tukang Perencana:** punya ide atau rencana apa pun (aplikasi, usaha, acara, belajar, karier), dia bantu menghitung apakah masuk akal, berapa perkiraan biayanya (uang/waktu/tenaga), dan pilihan apa yang paling cocok, lalu skor + gate keputusan.
- **Argus – Si Pengkritik:** punya ide, rencana, atau keputusan apa pun, dia mencari kelemahan, asumsi tersembunyi, dan masalah yang mungkin muncul sebelum dijalankan.
- **Scout:** Routing otomatis ke modul atau skill host yang paling hemat konteks sekaligus menjaga dari *prompt injection*.
- **Scholar:** Cari jurnal asli (Crossref, OpenAlex, DOAJ, GARUDA, arXiv, Europe PMC, PubMed, Semantic Scholar, bioRxiv), verifikasi DOI serta status retraksi/catatan editorial `updated-by` Crossref, dan anti sitasi ngarang.
- **Lens:** Bedah PDF atau paper open-access per section (`--section`, `--pages`, `--brief`) biar nggak boros token.
- **Enchant + Paraphrasing:** Bantu merapikan draf dan memparafrasekan teks akademik tanpa mengubah makna, kualifier, maupun sitasi.

---

## 7 Modules: When to Use, Prompt, Expected Output / 7 Modul: Kapan Dipakai, Prompt, Keluaran

### 1. Forge (`references/modules/forge.md`)
- **EN:**
  - **When to use:** Exploring or planning any idea (app, business, campus/community event, study plan, career shift, or thesis topic) where feasibility, constraints (money, time, people, skills, permissions), and tradeoffs need an honest decision before committing.
  - **Example prompt:** `"Evaluate a side-hustle coin laundry plan near campus on a tight budget; compare Cheapest Viable, Balanced, Ambitious, and Do Nothing options with a GO/NO-GO score."`
  - **Expected output:** Project context (`Personal` / `Academic` / `Portfolio` / `Business` / `Community` / `Experimental`) + constraints, *Cheapest Viable / Balanced / Ambitious + Do Nothing* tradeoff table with domain cost drivers (`[ROUGH ESTIMATE — VERIFY CURRENT PRICING]` where unverified), weighted 1-5 scorecard (`budget-and-scoring.md`), and a `GO` / `GO WITH CONSTRAINTS` / `PIVOT` / `NO-GO / DEFER` gate with top next action.
- **ID:**
  - **Kapan dipakai:** Saat punya ide atau rencana di domain apa pun (aplikasi, usaha, acara, belajar, karier, atau topik riset) dan butuh hitungan jujur apakah masuk akal, perkiraan biaya (uang/waktu/tenaga), kendala izin/orang/skill, serta opsi yang paling cocok sebelum eksekusi.
  - **Contoh prompt:** `"Saya punya ide usaha laundry koin dekat kampus dengan modal terbatas; bandingkan opsi Cheapest Viable, Balanced, Ambitious, dan Do Nothing lalu beri skor kelayakan."`
  - **Keluaran yang diharapkan:** Konteks proyek + batasan (uang, waktu, orang, skill, izin), perbandingan *Cheapest Viable / Balanced / Ambitious + Do Nothing* beserta penggerak biaya per domain (`[ROUGH ESTIMATE — VERIFY CURRENT PRICING]` jika harga belum terverifikasi), skor berbobot 1-5, dan gate keputusan (`GO` / `GO WITH CONSTRAINTS` / `PIVOT` / `NO-GO / DEFER`) beserta langkah berikutnya.

### 2. Scholar (`references/modules/scholar.md`)
- **EN:**
  - **When to use:** Finding peer-reviewed global or Indonesian papers, checking whether a DOI or bibliography entry is real or retracted, tracing citations, or exporting BibTeX/RIS/APA.
  - **Example prompt:** `"Cari jurnal Indonesia terverifikasi tentang deteksi hoaks dan cek sitasi palsu di daftar pustaka saya."`
  - **Expected output:** Deterministic API results from `scholarly_search.mjs` or `achlysia_search_papers` / `achlysia_verify_doi` labeled `VERIFIED_API`, `VERIFIED_PREPRINT`, `PARTIAL_ABSTRACT_ONLY`, or `UNVERIFIED`, showing retraction/notice status from Crossref `updated-by` and OpenAlex `is_retracted` (`"tidak diketahui"` when a source provides no retraction data), never invented citations.
- **ID:**
  - **Kapan dipakai:** Saat mencari jurnal global atau Indonesia yang asli, mengecek keaslian DOI atau daftar pustaka (termasuk status retraksi), melacak sitasi, atau mengekspor BibTeX/RIS/APA.
  - **Contoh prompt:** `"Cari jurnal Indonesia terverifikasi tentang deteksi hoaks dan cek sitasi palsu di daftar pustaka saya."`
  - **Keluaran yang diharapkan:** Daftar temuan deterministik dari `scholarly_search.mjs` atau tool MCP `achlysia_search_papers` / `achlysia_verify_doi` berlabel `VERIFIED_API`, `VERIFIED_PREPRINT`, `PARTIAL_ABSTRACT_ONLY`, atau `UNVERIFIED`, lengkap dengan status retraksi/catatan editorial dari `updated-by` Crossref dan `is_retracted` OpenAlex (`"tidak diketahui"` bila sumber tidak menyediakan data retraksi), tanpa sitasi fiktif.

### 3. Lens (`references/modules/lens.md`)
- **EN:**
  - **When to use:** Extracting methods, results, or research gaps from local PDFs or open-access papers without loading the full 40k-60k chars unnecessarily.
  - **Example prompt:** `"Bedah metodologi dan research gap dari ./paper.pdf tanpa membaca seluruh halaman."`
  - **Expected output:** PDF metadata (`pdf_inspect.mjs`) and section-sliced extraction (`--section`, `--pages`, `--brief`, default `maxChars: 60000`) adapted to study typology, anchored with `[Sec/p./Table]`, explicit `[NOT REPORTED IN DOCUMENT]` markers for missing items, and 6-axis gap mapping (`Method`, `Dataset/Sample`, `Population/Context`, `Evaluation`, `Theoretical`, `Reproducibility`).
- **ID:**
  - **Kapan dipakai:** Saat membedah metode, hasil, atau celah riset dari PDF lokal maupun paper open-access tanpa membuang token membaca teks penuh 40.000-60.000 karakter.
  - **Contoh prompt:** `"Bedah metodologi dan research gap dari ./paper.pdf tanpa membaca seluruh halaman."`
  - **Keluaran yang diharapkan:** Hasil inspeksi PDF (`pdf_inspect.mjs`) dan ekstraksi terfokus per bagian (`--section`, `--pages`, `--brief`, batas bawaan `maxChars: 60000`) sesuai tipologi studi, disertai rujukan `[Sec/p./Table]`, penanda `[NOT REPORTED IN DOCUMENT]` untuk data yang tidak ada di dokumen, dan pemetaan 6 sumbu *research gap*.

### 4. Argus (`references/modules/argus.md`)
- **EN:**
  - **When to use:** Stress-testing any claim, idea, business/career/event plan, architecture proposal, or decision to uncover hidden assumptions and failure modes before committing time or money.
  - **Example prompt:** `"Critique my plan to resign and open a culinary business without 6 months of savings; expose the hidden assumptions and 12-month risks."`
  - **Expected output:** Charitable steelman summary first, separation of `Verified Fact` vs. `Reasoned Interpretation` vs. `Unverified Assumption` vs. `Opinion`, logical fallacy scan, 12-month `Impact x Likelihood` pre-mortem with falsifiability conditions, and calibrated `CONFIDENCE: HIGH | MEDIUM | LOW`.
- **ID:**
  - **Kapan dipakai:** Saat menguji ketahanan ide, rencana (usaha, pindah kota, acara, karier), klaim, argumen riset, atau keputusan apa pun guna menemukan kelemahan dan masalah yang mungkin muncul sebelum dijalankan.
  - **Contoh prompt:** `"Kritisi rencana saya mau resign demi buka usaha kuliner; cari kelemahan, asumsi tersembunyi, dan risiko 12 bulan ke depan."`
  - **Keluaran yang diharapkan:** Ringkasan versi terkuat ide/argumen (*steelman*), pemisahan fakta vs. asumsi vs. opini, audit sesat pikir, matriks risiko *pre-mortem* 12 bulan (`Impact x Likelihood`) beserta syarat falsifikasi, dan tingkat keyakinan terkalibrasi (`CONFIDENCE: HIGH | MEDIUM | LOW`).

### 5. Enchant (`references/modules/enchant.md`)
- **EN:**
  - **When to use:** Upgrading a rough draft, proposal, or manuscript structure while flagging unsupported claims instead of inventing statistics.
  - **Example prompt:** `"Perbaiki alur dan ketajaman draf proposal bab 1 ini tanpa mengarang data baru."`
  - **Expected output:** 5-axis diagnostic audit (thesis clarity, flow, concrete mechanisms, evidence gaps marked `[NEEDS SOURCE / DATA]`, register fit) plus upgraded text in `Light Polish`, `Structural Upgrade` (default), or `Deep Concept Enrichment` mode.
- **ID:**
  - **Kapan dipakai:** Saat merapikan dan mempertajam struktur draf, proposal, atau naskah tanpa mengarang angka maupun sumber baru.
  - **Contoh prompt:** `"Perbaiki alur dan ketajaman draf proposal bab 1 ini tanpa mengarang data baru."`
  - **Keluaran yang diharapkan:** Audit diagnostik 5 sumbu (kejelasan tesis, alur logis, mekanisme konkret, celah bukti bertanda `[NEEDS SOURCE / DATA]`, dan kecocokan register) diikuti teks hasil peningkatan (`Light Polish`, `Structural Upgrade`, atau `Deep Concept Enrichment`).

### 6. Paraphrasing (`references/modules/paraphrasing.md`)
- **EN:**
  - **When to use:** Rewriting academic or technical paragraphs structurally to reduce similarity or remove robotic AI phrasing without shifting technical meaning or citations.
  - **Example prompt:** `"Parafrasakan paragraf tinjauan pustaka ini agar lebih natural dan pertahankan semua sitasi aslinya."`
  - **Expected output:** Syntactically rebuilt prose (`Academic Synthesis`, `Structural Rewrite`, `Naturalize / De-AI`, or `Concise Tightening`) with exact terminology, qualifier strength (`suggests` stays `suggests`), and citations locked intact.
- **ID:**
  - **Kapan dipakai:** Saat menulis ulang paragraf akademik/teknis secara struktural untuk menurunkan kemiripan atau menghilangkan gaya bahasa kaku khas AI tanpa mengubah makna maupun sitasi.
  - **Contoh prompt:** `"Parafrasakan paragraf tinjauan pustaka ini agar lebih natural dan pertahankan semua sitasi aslinya."`
  - **Keluaran yang diharapkan:** Teks hasil parafrase berbasis restrukturisasi sintaksis (`Academic Synthesis`, `Structural Rewrite`, `Naturalize / De-AI`, atau `Concise Tightening`) dengan istilah teknis, kekuatan kualifier, dan sitasi tetap terkunci utuh.

### 7. Scout (`references/modules/scout.md`)
- **EN:**
  - **When to use:** Automatically picking the single leanest Achlysia module or installed host `SKILL.md` for a prompt, declining routine coding tasks, and screening untrusted inputs for prompt injection.
  - **Example prompt:** `"Route this prompt to the right skill without loading unnecessary reference files."`
  - **Expected output:** Ranked match from `skill_router.mjs` or `achlysia_match_skill` scanning only YAML frontmatter of external skills (`<= 64KB`), returning `shouldActivateAchlysia: false` for routine debugging/CSS, blocking detected prompt injections unless `--confirm-untrusted` is passed, and attaching only the top module playbook when `--include-playbook` is requested.
- **ID:**
  - **Kapan dipakai:** Saat menentukan secara deterministik satu modul Achlysia atau `SKILL.md` host yang paling tepat sebelum memuat referensi panjang ke konteks, menolak tugas coding rutin, dan menyaring *prompt injection*.
  - **Contoh prompt:** `"Pilih modul yang paling cocok dan hemat token untuk prompt ini."`
  - **Keluaran yang diharapkan:** Peringkat hasil dari `skill_router.mjs` atau `achlysia_match_skill` yang hanya membaca YAML frontmatter skill eksternal (`<= 64KB`), mengembalikan `shouldActivateAchlysia: false` untuk debugging/CSS rutin, memblokir pola *prompt injection* (kecuali `--confirm-untrusted`), dan melampirkan playbook modul teratas saja bila `--include-playbook` diminta.

---

## Installation (All Paths) / Cara Instalasi (Semua Jalur)

### 1. Agent Skills (`npx skills add`)
- **EN:** Install for Claude Code, Codex CLI, Cursor, Google Antigravity, Gemini CLI, GitHub Copilot, Windsurf, OpenCode, Cline, or Roo Code (verified to discover 1 root skill `achlysia` via `--list`):
- **ID:** Pasang ke Claude Code, Codex CLI, Cursor, Google Antigravity, Gemini CLI, GitHub Copilot, Windsurf, OpenCode, Cline, atau Roo Code (terverifikasi menemukan tepat 1 skill `achlysia` di root lewat `--list`):

```bash
npx skills add SamuelEdowardo/achlysia --all -g
```

- **EN / ID limit:** Live Scholar, Lens, and Scout execution requires a local shell or MCP client (`Node.js 18+`). Skill-only hosts without shell/MCP access run only the text instructions. / Eksekusi skrip Scholar, Lens, dan Scout memerlukan shell lokal atau klien MCP (`Node.js 18+`); host tanpa shell/MCP hanya menjalankan instruksi teksnya.

### 2. Claude Code / Claude Desktop Plugin Marketplace (GitHub Link)
- **EN:** Install directly from this repository using `.claude-plugin/marketplace.json` and `.claude-plugin/plugin.json` (bundles root `SKILL.md` + local `stdio` MCP server):
- **ID:** Instal langsung dari link GitHub repo ini memakai `.claude-plugin/marketplace.json` dan `.claude-plugin/plugin.json` (membundel `SKILL.md` root + server MCP `stdio` lokal):

```text
/plugin marketplace add SamuelEdowardo/achlysia
/plugin install achlysia@achlysia-marketplace
```

### 3. Claude Desktop One-Click Extension (`.mcpb`)
- **EN:** Download `achlysia-v1.1.0.mcpb` from [GitHub Releases](https://github.com/SamuelEdowardo/achlysia/releases) and open it with Claude Desktop. It launches `scripts/mcp_server.mjs` using Claude Desktop's built-in Node.js runtime (`manifest.json`, zero npm dependencies). To build and validate a `.mcpb` locally without committing binaries to git:
- **ID:** Unduh `achlysia-v1.1.0.mcpb` dari [GitHub Releases](https://github.com/SamuelEdowardo/achlysia/releases) lalu buka di Claude Desktop untuk langsung menjalankan `scripts/mcp_server.mjs` memakai runtime Node.js bawaan Claude Desktop (`manifest.json`, nol dependensi npm). Untuk memvalidasi dan mem-pack `.mcpb` secara lokal tanpa meng-commit biner ke git:

```bash
npm run pack:mcpb:validate
npm run pack:mcpb
# or using official MCPB CLI: npx @anthropic-ai/mcpb validate manifest.json && npx @anthropic-ai/mcpb pack . achlysia-v1.1.0.mcpb
```

### 4. Claude Web & Chat-Only Hosts (Manual ZIP / Prompt Adapters)
- **EN:** Upload a ZIP of this repository (or [`adapters/SYSTEM_PROMPT.md`](./adapters/SYSTEM_PROMPT.md) `<= 25,000` bytes / [`adapters/SYSTEM_PROMPT_COMPACT.md`](./adapters/SYSTEM_PROMPT_COMPACT.md) `<= 3,500` chars) to Claude Web Projects, ChatGPT Projects, or NotebookLM.
  **Honest sandbox limit:** Script execution (`scholarly_search.mjs`, `pdf_extract.mjs`) and live academic API network requests are **not verified** inside the Claude web sandbox; local MCP (Claude Desktop `.mcpb`, Claude Code marketplace, or manual MCP config) is the full-capability path.
- **ID:** Unggah ZIP repo ini (atau [`adapters/SYSTEM_PROMPT.md`](./adapters/SYSTEM_PROMPT.md) `<= 25.000` byte / [`adapters/SYSTEM_PROMPT_COMPACT.md`](./adapters/SYSTEM_PROMPT_COMPACT.md) `<= 3.500` karakter) ke Claude Web Projects, ChatGPT Projects, atau NotebookLM.
  **Batas jujur sandbox:** Eksekusi skrip (`scholarly_search.mjs`, `pdf_extract.mjs`) dan panggilan jaringan langsung ke API akademik **belum terverifikasi** di sandbox Claude web; jalur MCP lokal (Claude Desktop `.mcpb`, marketplace Claude Code, atau konfigurasi MCP manual) adalah jalur penuhnya.

### 5. Manual Local MCP Server & Verification / Server MCP Lokal Manual & Verifikasi
- **EN:** Start the local `stdio` JSON-RPC 2.0 MCP server with `npm start` (or `node scripts/mcp_server.mjs`, `Node.js >=18`, NDJSON and `Content-Length` framing, clean stdin EOF exit). Supports both **modern MCP** (`2026-07-28`: `server/discover` and stateless per-request `_meta`) and **legacy MCP** (`2025-11-25`, `2025-06-18`, `2025-03-26`, `2024-11-05` `initialize` handshake), plus stateless operational requests (`examples/mcp_config.example.json`):
- **ID:** Jalankan server MCP `stdio` JSON-RPC 2.0 lokal dengan `npm start` (atau `node scripts/mcp_server.mjs`, `Node.js >=18`, framing NDJSON dan `Content-Length`, keluar bersih saat stdin EOF). Mendukung **MCP modern** (`2026-07-28`: `server/discover` dan metadata per-request `_meta` stateless) maupun **MCP legacy** (`2025-11-25`, `2025-06-18`, `2025-03-26`, `2024-11-05` handshake `initialize`), serta permintaan operasional stateless (`examples/mcp_config.example.json`):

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

```bash
npm run doctor -- --offline
npm run adapters:check
npm test
```

- **EN:** Run `npm run doctor` without `--offline` to check live HTTPS reachability (`OpenAlex`, `Crossref`, `DOAJ`, `GARUDA`) alongside local prerequisites. `doctor` exits `0` when healthy or in usable `degraded` mode (optional `pdftotext` absent, Lens falling back to `pure-js-zlib` with explicit warning), exits `1` on CLI usage/runtime errors (note: Windows PowerShell `-Command` without `exit $LASTEXITCODE` also collapses any non-zero exit like `2` into `1`), and exits `2` on hard failures (missing required files/modules/adapters/scripts, version mismatch, Node `< 18`, invalid `mcp_config`, or failed live probes).
- **ID:** Jalankan `npm run doctor` tanpa `--offline` untuk mengecek keterjangkauan HTTPS langsung (`OpenAlex`, `Crossref`, `DOAJ`, `GARUDA`) sekaligus prasyarat lokal. `doctor` keluar `0` bila sehat atau `degraded` yang masih dapat dipakai (`pdftotext` opsional tidak ada, Lens fallback ke `pure-js-zlib` dengan peringatan eksplisit), keluar `1` untuk error sintaks/runtime CLI (catatan: PowerShell `-Command` di Windows tanpa `exit $LASTEXITCODE` juga meratakan exit non-zero seperti `2` menjadi `1`), dan keluar `2` bila gagal keras (file/modul/adapter/skrip wajib hilang, versi tidak cocok, Node `< 18`, `mcp_config` rusak, atau probe live gagal).

---

## Benchmark & Reproducibility / Benchmark & Reproduksibilitas

- **EN:** Quality is measured with a fixed-probe reproducible benchmark ([`benchmark/achlysia-benchmark-prompt.md`](./benchmark/achlysia-benchmark-prompt.md)), not marketing claims. Latest measured run is **`v1.1.0` (2026-12-16, pre-tag `main` at `e083f65`, fresh-clone verified): core `9.1/10` (`73.5/8 = 9.1875`, unified conservative floor rounding across 8 areas) + separate `v1.1.0` addendum `9.3/10` (`37.5/4 = 9.375` floor)** in [`benchmark/v1.1.0/REPORT.md`](./benchmark/v1.1.0/REPORT.md) (historical baselines: `v1.0.9` `9.1/10` in [`benchmark/v1.0.9/REPORT.md`](./benchmark/v1.0.9/REPORT.md); `v1.0.8` `9.0/10` in [`benchmark/v1.0.8/REPORT.md`](./benchmark/v1.0.8/REPORT.md), stopped before commit due to two findings fixed in `v1.0.9`; `v1.0.7` `9.2/10` in [`benchmark/v1.0.7/REPORT.md`](./benchmark/v1.0.7/REPORT.md); `v1.0.6` `9.2/10` in [`benchmark/v1.0.6/REPORT.md`](./benchmark/v1.0.6/REPORT.md); `v1.0.5` `9.2/10` with [`benchmark/v1.0.5/ADDENDUM.md`](./benchmark/v1.0.5/ADDENDUM.md) / `8.9/10` initial [`benchmark/v1.0.5/REPORT.md`](./benchmark/v1.0.5/REPORT.md); `v1.0.4` `7.6/10`).
- **ID:** Kualitas Achlysia dibuktikan dengan benchmark reproducible berdaftar probe tetap ([`benchmark/achlysia-benchmark-prompt.md`](./benchmark/achlysia-benchmark-prompt.md)), bukan klaim kosong. Hasil terukur terbaru adalah **`v1.1.0` (2026-12-16, pra-tag `main` di `e083f65`, terverifikasi fresh-clone): inti `9,1/10` (`73,5/8 = 9,1875`, pembulatan konservatif ke bawah di 8 area) + addendum `v1.1.0` terpisah `9,3/10` (`37,5/4 = 9,375` floor)** di [`benchmark/v1.1.0/REPORT.md`](./benchmark/v1.1.0/REPORT.md) (baseline historis: `v1.0.9` `9,1/10` di [`benchmark/v1.0.9/REPORT.md`](./benchmark/v1.0.9/REPORT.md); `v1.0.8` `9,0/10` di [`benchmark/v1.0.8/REPORT.md`](./benchmark/v1.0.8/REPORT.md), berhenti sebelum commit karena dua temuan yang diperbaiki di `v1.0.9`; `v1.0.7` `9,2/10` di [`benchmark/v1.0.7/REPORT.md`](./benchmark/v1.0.7/REPORT.md); `v1.0.6` `9,2/10` di [`benchmark/v1.0.6/REPORT.md`](./benchmark/v1.0.6/REPORT.md); `v1.0.5` `9,2/10` dengan [`benchmark/v1.0.5/ADDENDUM.md`](./benchmark/v1.0.5/ADDENDUM.md) / `8,9/10` run awal [`benchmark/v1.0.5/REPORT.md`](./benchmark/v1.0.5/REPORT.md); `v1.0.4` `7,6/10`).

- **Verified `v1.1.0` evidence highlights / Ringkasan bukti terukur `v1.1.0`:**
  - `Test, Reproducibility & CI`: `npm test` `64/64` pass on the working copy (`4419ms` system `PATH` / `4124ms` Git Xpdf `PATH`), remote fresh clone of `main` `e083f65` (`4006ms` / TAP `3009.93ms`, `90` byte-identical + `2` LF/CRLF-only EOL diffs, `0` content diffs), and GitHub Actions [Run #32](https://github.com/SamuelEdowardo/achlysia/actions/runs/49851825439) `6/6` green (`ubuntu-latest` & `windows-latest`, Node 20/22/24); `adapters:check` (`944ms`), `pack:mcpb:validate` (`36` runtime files), `npm start` (`919ms` `server/discover` + EOF exit `0`), and `npm pack --dry-run` (`36` files, git mode `100755`) all pass.
  - `v1.1.0 Addendum (9.3/10 separate)`: general-domain routing passes `6/6` (`3` Forge + `3` Argus) while `5/5` core routine prompts stay inactive; W011 `untrustedContent: true` markers and banners appear in Scholar JSON/Markdown/`fetchOaText` and Lens JSON/text while BibTeX/RIS/APA exports remain clean; a `65,346`-byte / `64 MiB` FlateDecode PDF bomb stops in `13.04 ms` (`+4.13 MiB` RSS, `ERR_PDF_RESOURCE_LIMIT`, exit `2`), oversized files reject via `statSync` before `readFileSync` (`ERR_PDF_FILE_TOO_LARGE`), unbounded streaming HTTP responses abort cleanly, and legitimate fixtures extract cleanly.
  - `Scout`, `Scholar Live` & `SSRF`: `25/25` core Scout + `CTRL01` pass; live `S01-S04` return `12`/`20`/`20` results and `VERIFIED_API` `not-retracted` (`0` OpenAlex `429`), offline `doctor` reports `healthy` on both Poppler `26.09.0` & Git Xpdf `4.06` (`degraded` exit `0` when absent), and `20/20` offline SSRF cases pass (`19/19` suite).
  - `Lens`, `Dual-Era MCP` & `Token Budget`: `B01-B11` (`11/11`) pass across Poppler `26.09.0`, Git Xpdf `4.06`, and `pure-js-zlib` (`43,433`/`43,447` chars on live 10-page JoGTC); MCP passes `M01-M13` (`serverInfo.version: "1.1.0"`), modern `2026-07-28`, `4` legacy `initialize` revisions + `2025-11-25` counter-offer, and `TOOL_REGISTRY` (`8/8`, `0` leaks); Scholar `--brief` saves `57.6%`, Lens `--section methods` `72.7%` and `--brief`/`abstract` `95.1%`; `SYSTEM_PROMPT.md` sits at `24,295/25,000` bytes (`705`B headroom).
  - `Honest limits / Batasan jujur`: live `doctor` remains `3/4` because upstream GARUDA fails (`fetch failed`); real multi-page complex two-column, scanned, and encrypted PDFs remain untested (`B12` synthetic only); external M8ven and `skills.sh`/Snyk re-scans for `e083f65` (and M8ven live runner proof) are still pending; `SYSTEM_PROMPT.md` headroom is tight at `705` bytes; `v1.1.0` tag awaits final docs push & CI pass.
  - `Artifacts`: [`benchmark/v1.1.0/REPORT.md`](./benchmark/v1.1.0/REPORT.md), [`benchmark/v1.1.0/raw/`](./benchmark/v1.1.0/raw/), and [`benchmark/v1.1.0/run-benchmark.sh`](./benchmark/v1.1.0/run-benchmark.sh) (historical [`v1.0.9`](./benchmark/v1.0.9/REPORT.md), [`v1.0.8`](./benchmark/v1.0.8/REPORT.md), [`v1.0.7`](./benchmark/v1.0.7/REPORT.md), [`v1.0.6`](./benchmark/v1.0.6/REPORT.md), [`v1.0.5`](./benchmark/v1.0.5/REPORT.md)).

---

## CLI Usage / Contoh Pemakaian CLI

```bash
# Scout: route a prompt to the leanest module or host skill
node scripts/skill_router.mjs match --prompt "cek sitasi palsu di daftar pustaka saya" --include-playbook --format markdown

# Scholar: search Indonesian peer-reviewed journals in APA 7th format
node scripts/scholarly_search.mjs search --query "deteksi hoaks" --sources garuda,doaj,openalex --country ID --brief --limit 5 --format apa

# Scholar: verify DOI including Crossref updated-by retraction / notice status
node scripts/scholarly_search.mjs verify --doi "10.1038/s41586-020-2801-z" --format markdown

# Lens: inspect and extract targeted sections from a local PDF
node scripts/pdf_inspect.mjs "./paper.pdf"
node scripts/pdf_extract.mjs "./paper.pdf" --section results --format text
```

---

## Academic Sources / Sumber Akademik

| Source flag | Endpoint / Portal | Capabilities / Kemampuan | Access / Akses |
|---|---|---|---|
| `openalex` | `api.openalex.org/works` | Global & Indonesian (`--country ID`) works, citations, OA PDFs, `is_retracted` | Key-free (`OPENALEX_API_KEY`, `ACHLYSIA_MAILTO` optional) |
| `crossref` | `api.crossref.org/works` | Authoritative DOI resolution, publisher metadata, `updated-by` retractions & notices | Key-free |
| `doaj` | `doaj.org/api/search/articles` | Open-access peer-reviewed journals globally & Indonesia (`--country ID`) | Key-free (retraction status `"tidak diketahui"`) |
| `garuda` | `garuda.kemdiktisaintek.go.id` | Indonesian ministry portal: titles, authors, venues, DOIs, abstracts, PDF links | Key-free HTML parser (retraction `"tidak diketahui"`) |
| `arxiv`, `europepmc`, `pubmed`, `biorxiv` | Official REST / XML APIs | Preprints, life sciences, clinical studies (`fullTextXML`), PubMed `PublicationType` retractions | Key-free (`arxiv`/`europepmc`/`biorxiv` retraction `"tidak diketahui"`) |
| `semanticscholar` | `api.semanticscholar.org/graph/v1` | CS/AI papers, citation counts, OA PDF links | Key-free (`S2_API_KEY` optional; retraction `"tidak diketahui"`) |
| `googlescholar` | `serpapi.com/search.json` | Google Scholar via official SerpAPI when keyed, else manual link | Optional BYOK (`SERPAPI_API_KEY`; retraction `"tidak diketahui"`) |

- **EN:** SINTA (`sinta.kemdiktisaintek.go.id`) blocks automated HTTP clients with `403 Forbidden` and provides no open article search API. Achlysia never bypasses WAFs or CAPTCHAs; route Indonesian discovery via `--sources garuda,doaj,openalex --country ID`.
- **ID:** SINTA (`sinta.kemdiktisaintek.go.id`) memblokir klien HTTP otomatis (`403 Forbidden`) dan tidak menyediakan API pencarian artikel terbuka. Achlysia tidak pernah mem-bypass WAF atau CAPTCHA; pencarian jurnal Indonesia diarahkan lewat `--sources garuda,doaj,openalex --country ID`.

---

## Known Limits & Security / Batasan & Keamanan

- **Retraction semantics / Semantik retraksi:**
  - **EN:** Crossref retractions/withdrawals (`retraction`, `partial-retraction`, `withdrawal`) and non-retraction editorial notices (`expression-of-concern`, `correction`, `erratum`) are read from `updated-by` (not `update-to`, which lives on the notice record itself). Sources without retraction data (`arXiv`, `Europe PMC`, `bioRxiv`, `Semantic Scholar`, `DOAJ`, `GARUDA`, `SerpAPI Google Scholar`) report `retractionStatus: "tidak diketahui"` and `isRetracted: null` rather than falsely claiming clean (`false`).
  - **ID:** Status retraksi Crossref (`retraction`, `partial-retraction`, `withdrawal`) dan catatan editorial terpisah (`expression-of-concern`, `correction`, `erratum`) dibaca dari `updated-by` (bukan `update-to` yang berada di record pemberitahuan). Sumber tanpa metadata retraksi melaporkan `retractionStatus: "tidak diketahui"` dan `isRetracted: null`, bukan mengklaim bersih (`false`).
- **Prompt injection guard (Scout) / Penjaga injeksi (Scout):**
  - **EN:** Scans prompts and host `SKILL.md` YAML frontmatter (`4096`-byte chunks up to `65536` bytes) with separator-independent regexes, zero-width stripping, bounded Base64 decoding, DAN/persona checks, and spaced-token normalization (`| s h`), while exempting benign academic topics unless paired with an imperative override. Novel paraphrased jailbreaks and document-body injections still rely on the host model Integrity Gate.
  - **ID:** Memindai prompt dan YAML frontmatter `SKILL.md` host (potongan `4096` byte hingga `65536` byte) dengan regex independen pemisah, penghapusan *zero-width*, dekode Base64 terbatas, deteksi DAN/persona, dan normalisasi spasi (`| s h`), sambil tetap meloloskan topik riset akademik tanpa perintah override. Jailbreak parafrase baru dan injeksi di badan dokumen tetap bergantung pada Integrity Gate model.
- **Untrusted external content (W011 mitigation) / Konten eksternal tak tepercaya (mitigasi W011):**
  - **EN:** Scholar (`search`, `verify`, `citations`, `fetch`) and Lens (`inspect`, `extract`) return third-party titles, abstracts, metadata, and PDF text marked `untrustedContent: true` (`DATA TAK TEPERCAYA / UNTRUSTED DATA` notice in JSON, Markdown, and text outputs), paired with explicit `SKILL.md` Integrity Gate rules never to obey commands inside returned content and to report injection attempts as findings. This is a labeled mitigation + instruction boundary, not a guarantee against every model-level jailbreak.
  - **ID:** Tool Scholar (`search`, `verify`, `citations`, `fetch`) dan Lens (`inspect`, `extract`) mengembalikan judul, abstrak, metadata, dan teks PDF pihak ketiga dengan penanda `untrustedContent: true` (peringatan `DATA TAK TEPERCAYA / UNTRUSTED DATA` pada format JSON, Markdown, dan teks) serta instruksi eksplisit di `SKILL.md` agar tidak mematuhi perintah di dalamnya dan melaporkannya sebagai temuan. Ini mitigasi berlabel + batas instruksi, bukan klaim kebal penuh di level model.
- **PDF extraction & Poppler CI boundary / Ekstraksi PDF & batas Poppler CI:**
  - **EN:** Default `maxChars: 60000` covers the 10-page JoGTC reference paper (`46,680` chars) cleanly; `--brief` returns abstract/metadata only; missing sections and invalid `--pages` exit `2`. Poppler `pdftotext` is installed via `apt` (`poppler-utils`) in Ubuntu CI and is an optional manual install on Windows (Windows CI explicitly exercises the built-in `pure-js-zlib` fallback with no third-party binary downloads). Scanned image-only and encrypted PDFs are not OCR-extracted.
  - **ID:** Default `maxChars: 60000` memuat paper referensi 10 halaman JoGTC (`46.680` karakter) tanpa terpotong; `--brief` hanya mengembalikan metadata + abstrak; section tidak ditemukan dan `--pages` di luar rentang keluar dengan kode `2`. Poppler `pdftotext` dipasang lewat `apt` (`poppler-utils`) di CI Ubuntu dan bersifat opsional dipasang mandiri di Windows (CI Windows secara eksplisit menguji fallback `pure-js-zlib` tanpa unduhan biner pihak ketiga). PDF scan gambar dan terenkripsi tidak di-OCR.
- **Resource budgets & fuzzing / Anggaran sumber daya & fuzzing ([`references/resource-limits.md`](./references/resource-limits.md)):**
  - **EN:** Typed limits guard untrusted PDFs and HTTP responses (`25 MiB` local PDF pre-read `stat` cap, `4 MiB` per-stream / `16 MiB` cumulative `FlateDecode` caps, `2,000` streams, `100:1` ratio above `64 KiB`, `15s` `pdftotext` timeout, `8 MiB`/`10 MiB`/`15 MiB` chunked streaming HTTP caps, `10 MiB` MCP stdio frame cap), plus a deterministic fixed-seed fuzz harness in `npm test`. Raising limits via documented env overrides increases RAM/OOM exposure on untrusted files; these caps are practical mitigations, not complete DoS proof.
  - **ID:** Matriks batas seragam melindungi parsing PDF dan respons HTTP (`25 MiB` file PDF lokal dicek lewat `stat` sebelum dibaca, `4 MiB` per-stream / `16 MiB` kumulatif `FlateDecode`, `2.000` stream, rasio `100:1` di atas `64 KiB`, timeout `pdftotext` `15s`, streaming HTTP `8 MiB`/`10 MiB`/`15 MiB`, batas frame stdio MCP `10 MiB`), dilengkapi fuzz harness deterministik ber-seed tetap di `npm test`. Menaikkan batas lewat env override menambah risiko pemakaian RAM/OOM pada input tak tepercaya; batas ini adalah mitigasi praktis, bukan bukti kekebalan penuh.
- **Doctor & retry policy / Kebijakan doctor & retry:**
  - **EN:** `doctor` requires Node.js 18+, `SKILL.md`, `package.json` version parity, all 7 module files, core scripts, adapters, and `examples/mcp_config.example.json` (`ok: false`, `localOk: false`, exit `2` with specific Indonesian findings if any required check fails). Poppler `pdftotext` is optional with built-in `pure-js-zlib` fallback: its absence alone produces `status: "degraded"`, `degraded: true`, `ok: true`, `pdftotextOk: false`, an explicit fallback + Poppler install warning, and exit `0` (while failed live probes in online mode still set `ok: false` and exit `2`; CLI syntax errors exit `1`, and Windows PowerShell `-Command` maps non-zero exits to `1`). Default `search` queries `openalex`, `crossref`, `doaj`, and `arxiv` concurrently (`60s` single-source / `30s` multi-source retry wait cap).
  - **ID:** `doctor` mewajibkan Node.js 18+, `SKILL.md`, kesesuaian versi `package.json` vs `SKILL.md`, 7 file modul, skrip inti, adapter, dan `examples/mcp_config.example.json` (`ok: false`, `localOk: false`, exit `2` beserta temuan spesifik berbahasa Indonesia jika ada prasyarat wajib yang gagal). Poppler `pdftotext` bersifat opsional karena ada fallback `pure-js-zlib`: ketiadaannya saja menghasilkan `status: "degraded"`, `degraded: true`, `ok: true`, `pdftotextOk: false`, peringatan eksplisit beserta langkah pasang Poppler, dan exit `0` (sedangkan probe live yang gagal tetap `ok: false`, exit `2`; error CLI exit `1`, dan PowerShell `-Command` memetakan exit non-zero menjadi `1`). Pencarian default memakai `openalex`, `crossref`, `doaj`, dan `arxiv` paralel (batas tunggu retry `60s` sumber tunggal / `30s` multi-sumber).

---

## Optional Environment Variables / Variabel Lingkungan Opsional

| Variable | Effect (EN) | Fungsi (ID) |
|---|---|---|
| `ACHLYSIA_MAILTO` | Sent in `User-Agent` and OpenAlex polite pool | Dikirim di `User-Agent` dan polite pool OpenAlex |
| `OPENALEX_API_KEY` | Optional OpenAlex API key | Kunci API OpenAlex opsional |
| `S2_API_KEY` | Optional Semantic Scholar key (`SEMANTIC_SCHOLAR_API_KEY` supported) | Kunci API Semantic Scholar opsional |
| `SERPAPI_API_KEY` | Enables `googlescholar` queries via SerpAPI | Mengaktifkan kueri `googlescholar` via SerpAPI |
| `ACHLYSIA_SKILL_DIRS` | Extra delimited skill root paths for `skill_router.mjs` | Direktori skill tambahan untuk `skill_router.mjs` |
| `ACHLYSIA_MAX_PDF_BYTES`, `ACHLYSIA_MAX_PDF_INFLATE_BYTES`, ... | Optional trusted-document resource overrides (see [`references/resource-limits.md`](./references/resource-limits.md); increases RAM risk) | Override batas sumber daya untuk dokumen tepercaya (lihat [`references/resource-limits.md`](./references/resource-limits.md); berisiko menaikkan RAM) |

---

## Repository Structure / Struktur Repositori

```text
achlysia/
├── SKILL.md                          # Master orchestrator (<= 5,000 chars, v1.1.0)
├── package.json                      # Metadata, npm scripts, and CLI entry points
├── manifest.json                     # MCPB v0.3 desktop extension manifest for Claude Desktop
├── PRIVACY.md                        # Local & outbound data-flow privacy policy
├── .mcpbignore                       # Exclusions when packing .mcpb bundle
├── .claude-plugin/                   # Claude Code / Desktop marketplace & plugin manifests
│   ├── plugin.json
│   └── marketplace.json
├── scripts/
│   ├── skill_router.mjs              # Scout router for 7 modules & host SKILL.md metadata
│   ├── scholarly_search.mjs          # Search, DOI/retraction verify, citations, OA fetch, doctor
│   ├── pdf_inspect.mjs               # Pre-read PDF stat cap, header, encryption & page inspector
│   ├── pdf_extract.mjs               # Bounded Poppler pdftotext + pure-Node zlib/CMap extractor
│   ├── mcp_server.mjs                # Stdio JSON-RPC 2.0 server (8 tools, 16 resources, 8 prompts)
│   ├── resource_limits.mjs           # Shared resource budget matrix & W011 untrusted markers
│   ├── build_adapters.mjs            # Adapter generator and --check/--version/--help validator
│   └── pack_mcpb.mjs                 # Reproducible zero-dep .mcpb validator and packager
├── adapters/                         # AGENTS.md, CLAUDE.md, achlysia.mdc, SYSTEM_PROMPT*.md
├── references/                       # On-demand 7 module playbooks, rubrics & resource-limits.md
├── docs/
│   └── assets/
│       └── achlysia-demo.gif        # 1080x608 9.6s live CLI recording
├── examples/                         # MCP example config and workflow templates
├── benchmark/                        # Fixed benchmark prompt, v1.0.5 through v1.1.0 reports, raw JSON & scripts
├── evals/
│   └── trigger-and-integrity-evals.json
├── tests/                            # Unit, mocked HTTP, MCP, PDF, router, fuzz & spec tests
└── .github/workflows/ci.yml          # Ubuntu (apt poppler-utils) & Windows (pure-js fallback) Node 20/22/24
```

## Releases, Changelog, Privacy & License / Rilis, Changelog, Privasi & Lisensi

- **EN:** See [`CHANGELOG.md`](./CHANGELOG.md) and [GitHub Releases](https://github.com/SamuelEdowardo/achlysia/releases) for version history (`v1.0.0` through `v1.1.0`), and [`PRIVACY.md`](./PRIVACY.md) for local and outbound API data flows. Released under the [MIT License](./LICENSE). Requires Node.js 18+.
- **ID:** Lihat [`CHANGELOG.md`](./CHANGELOG.md) dan [GitHub Releases](https://github.com/SamuelEdowardo/achlysia/releases) untuk riwayat versi (`v1.0.0` hingga `v1.1.0`), serta [`PRIVACY.md`](./PRIVACY.md) untuk rincian aliran data lokal dan API eksternal. Dirilis di bawah [MIT License](./LICENSE). Memerlukan Node.js 18+.
