# Achlysia

Think. Research. Challenge. Create.

[![Latest release](https://img.shields.io/github/v/release/SamuelEdowardo/achlysia)](https://github.com/SamuelEdowardo/achlysia/releases/latest)
[![License: MIT](https://img.shields.io/github/license/SamuelEdowardo/achlysia)](LICENSE)
[![Node.js 18+](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![M8ven Score](https://m8ven.ai/badge/mcp/samueledowardo/achlysia)](https://m8ven.ai/mcp/samueledowardo/achlysia?s=readme)
[![On MCP Radar](https://mcp.liqiwa.com/badge.svg)](https://mcp.liqiwa.com/s/SamuelEdowardo--achlysia.html)
[![mdr](https://markdownregistry.com/badge/art_v7va3qrp6jbs4oqb.svg)](https://markdownregistry.com/a/art_v7va3qrp6jbs4oqb)

![Achlysia v1.1.0 CLI demo: general business-idea Forge routing, live DOI verification vs fake example DOI rejection, and 7 modular playbooks / Demo CLI Achlysia v1.1.0: routing ide usaha umum ke Forge, verifikasi DOI asli vs contoh sitasi palsu di Scholar, dan ringkasan 7 modul](./docs/assets/achlysia-demo.gif)

*Live CLI (`v1.1.0`): general business routing to Forge (`1.00`), verified DOI `10.1038/s41586-020-2649-2` (`VERIFIED_API`, `not-retracted`), rejected fake DOI `10.9999/sitasi-palsu-2026` (`UNVERIFIED`), and 7 modules.*
*Klip CLI asli (`v1.1.0`): routing ide usaha umum ke Forge (`1.00`), DOI asli terverifikasi (`VERIFIED_API`, `not-retracted`), DOI fiktif `10.9999/sitasi-palsu-2026` ditolak (`UNVERIFIED`), dan 7 modul.*

[English](#english) | [Bahasa Indonesia](#bahasa-indonesia)

---

## English

### Overview

**EN:** Achlysia (`v1.1.0`) is a think-before-executing skill pack and zero-dependency Node.js 18+ toolkit for builders, researchers, students, and decision makers.
It splits work across 7 modules loaded strictly on demand so context tokens stay lean, grounds academic queries in live publisher APIs instead of guessing citations, and ships under the MIT License as `SKILL.md` (`agentskills.io`), a `stdio` JSON-RPC 2.0 MCP server (8 read-only tools, 16 resources, 8 prompts), CLI scripts, and standalone prompt adapters (`adapters/`).

### 7 Modules

| Module | What it does | Output |
|---|---|---|
| **Forge** ([`forge.md`](./references/modules/forge.md)) | Evaluates any idea or plan (business, event, study, career, personal, or software) | Constraints, domain costs, 4 options, weighted scorecard, and GO/NO-GO gate |
| **Argus** ([`argus.md`](./references/modules/argus.md)) | Hunts flaws in any idea, plan, claim, or decision before you commit | Steelman view, fact-vs-assumption split, fallacy check, 12-month risks, confidence |
| **Scholar** ([`scholar.md`](./references/modules/scholar.md)) | Searches global/Indonesian journals, verifies DOIs, traces citations | Verified records (`VERIFIED_API`/`UNVERIFIED`), `updated-by` retractions, BibTeX/RIS/APA |
| **Lens** ([`lens.md`](./references/modules/lens.md)) | Inspects and slices local or OA PDFs without burning tokens on full text | Page/section slices (`--section`, `--pages`, `--brief`, `maxChars: 60000`, `pure-js-zlib`) |
| **Enchant** ([`enchant.md`](./references/modules/enchant.md)) | Refines rough drafts and proposals without inventing claims or numbers | 5-axis diagnostic (`[NEEDS SOURCE / DATA]` markers) + upgraded prose |
| **Paraphrasing** ([`paraphrasing.md`](./references/modules/paraphrasing.md)) | Rewrites dense academic or technical paragraphs cleanly | Structurally rebuilt prose with terminology, qualifiers, and citations locked |
| **Scout** ([`scout.md`](./references/modules/scout.md)) | Picks the leanest module or host `SKILL.md` (`<= 64KB`) automatically | Exact match (declines routine CSS/debug) + prompt-injection screening |

- **When to use:** pick a goal above or let Scout route automatically.
- **Example prompt:** `"Evaluate a coin laundry idea near campus on a tight budget"`
- **Expected output:** domain cost drivers, tradeoff alternatives, weighted scorecard, and a clear decision gate ([full playbooks & CLI examples](./docs/cli-usage.md)).

### Quick Install

```bash
npx skills add SamuelEdowardo/achlysia --all -g
```

- **Claude Desktop (`.mcpb`):** Download `achlysia-v1.1.0.mcpb` from [GitHub Releases](https://github.com/SamuelEdowardo/achlysia/releases).
- **Claude Code marketplace:**

```text
/plugin marketplace add SamuelEdowardo/achlysia
/plugin install achlysia@achlysia-marketplace
```

- **Other hosts & verification:** [`docs/installation.md`](./docs/installation.md) covers all 5 install paths (ZIP/prompt adapters, Claude Web sandbox limits, manual `stdio` MCP config, `npm run doctor -- --offline`, and exit codes `0`/`1`/`2`).

### Benchmark (`v1.1.0`)

- **Core score:** `9.1/10` on pre-tag `main` (`e083f65`, fresh-clone verified, `73.5/8 = 9.1875` floor across 8 areas, flat vs [`v1.0.9`](./benchmark/v1.0.9/REPORT.md)), with `64/64` tests and GitHub Actions [Run #32](https://github.com/SamuelEdowardo/achlysia/actions/runs/49851825439) `6/6` green.
- **Addendum (`v1.1.0`):** `9.3/10` separate (`37.5/4` floor: `6/6` general Forge/Argus routing, `W011` untrusted-data markers, `64 MiB` PDF bomb stopped in `13.04 ms` / `+4.13 MiB` RSS) in [`benchmark/v1.1.0/REPORT.md`](./benchmark/v1.1.0/REPORT.md).
- **Honest limits:** Live `doctor` hits `3/4` because upstream GARUDA times out (`fetch failed`); missing `pdftotext` falls back to `pure-js-zlib` (`doctor --offline` `degraded` exit `0`); real complex two-column/scanned/encrypted PDFs stay untested; M8ven's re-scan on 2026-12-17 (commit `ce41d36`) graded it B · Emerging with no concerning findings, and its live reading succeeded ("Sandbox Verified", all 8 declared tools answered); `skills.sh` / Snyk has not re-scanned as of 2026-12-17 and still shows the pre-fix 14 December 2026 audit; `SYSTEM_PROMPT.md` has `705`B headroom (`24,295/25,000`B).

### Documentation & License

- [Installation & Verification (`docs/installation.md`)](./docs/installation.md): all 5 install paths, MCP `stdio` config, and `doctor` checks.
- [CLI Usage & Module Playbooks (`docs/cli-usage.md`)](./docs/cli-usage.md): copy-paste CLI commands and detailed playbooks for all 7 modules.
- [Academic Sources (`docs/academic-sources.md`)](./docs/academic-sources.md): OpenAlex, Crossref, DOAJ, GARUDA, arXiv, Europe PMC, PubMed, Semantic Scholar, bioRxiv, and SINTA policy.
- [Known Limits & Security (`docs/limits-and-security.md`)](./docs/limits-and-security.md): retraction semantics, Scout injection guard, `W011`/`W012`, SSRF bounds, resource budgets, and `v1.1.0` benchmark notes.
- [Configuration (`docs/configuration.md`)](./docs/configuration.md): optional environment variables (`ACHLYSIA_MAILTO`, API keys, extra skill directories, resource overrides).
- [Repository Structure (`docs/repository-structure.md`)](./docs/repository-structure.md): file tree across orchestrator, scripts, modules, docs, and tests.
- [Privacy Policy (`PRIVACY.md`)](./PRIVACY.md): local handling and outbound API endpoints (no accounts, no telemetry).
- [Changelog (`CHANGELOG.md`)](./CHANGELOG.md): release history from `v1.0.0` through `v1.1.0`.
- **License:** [MIT License](./LICENSE) (requires Node.js 18+, zero npm dependencies).

---

## Bahasa Indonesia

### Ringkasan

**ID:** Achlysia (`v1.1.0`) adalah *skill pack* dan toolkit Node.js 18+ *zero dependency* buat berpikir sebelum eksekusi bagi pembuat produk, peneliti, mahasiswa, maupun perencana.
Kerjanya dibagi ke 7 modul yang hanya dimuat saat perlu agar token konteks tetap irit, memverifikasi rujukan langsung ke API akademik resmi supaya tidak mengarang sitasi, dan tersedia di bawah MIT License lewat `SKILL.md` (`agentskills.io`), server MCP `stdio` JSON-RPC 2.0 (8 tool *read-only*, 16 resource, 8 prompt), skrip CLI, serta adapter mandiri (`adapters/`).

### 7 Modul

| Modul | Apa yang dia lakukan | Keluaran |
|---|---|---|
| **Forge** ([`forge.md`](./references/modules/forge.md)) | Bantu hitung masuk akal tidaknya ide atau rencana apa pun (usaha, acara, studi, karier, pribadi, aplikasi) | Estimasi biaya uang/waktu/tenaga, 4 opsi solusi, skor berbobot 1-5, dan gate GO/NO-GO |
| **Argus** ([`argus.md`](./references/modules/argus.md)) | Berburu kelemahan ide, rencana, argumen, atau keputusan sebelum jalan | Versi terkuat (*steelman*), pisah fakta vs asumsi, audit sesat pikir, risiko 12 bulan |
| **Scholar** ([`scholar.md`](./references/modules/scholar.md)) | Cari jurnal global & Indonesia asli, cek DOI/retraksi, lacak sitasi | Hasil API terverifikasi (`VERIFIED_API`/`UNVERIFIED`), status `updated-by` Crossref, BibTeX/RIS/APA |
| **Lens** ([`lens.md`](./references/modules/lens.md)) | Bedah PDF lokal atau OA per bagian tanpa buang token membaca penuh | Ekstraksi terarah (`--section`, `--pages`, `--brief`, batas `maxChars: 60000`, `pure-js-zlib`) |
| **Enchant** ([`enchant.md`](./references/modules/enchant.md)) | Rapikan dan tajamkan alur draf proposal atau naskah tanpa mengarang data | Audit diagnostik 5 sumbu (`[NEEDS SOURCE / DATA]`) + draf yang diperbaiki |
| **Paraphrasing** ([`paraphrasing.md`](./references/modules/paraphrasing.md)) | Tulis ulang paragraf akademik/teknis biar luwes tanpa mengubah makna | Parafrase struktural dengan istilah, kualifier, dan sitasi tetap utuh |
| **Scout** ([`scout.md`](./references/modules/scout.md)) | Pilih satu modul teramping atau `SKILL.md` host (`<= 64KB`) otomatis | Routing hemat token (menolak CSS/debugging rutin) + penyaring *prompt injection* |

- **Kapan dipakai:** pilih sesuai tujuan di atas atau biarkan Scout mengarahkan otomatis.
- **Contoh prompt:** `"Saya punya ide usaha laundry koin dekat kampus modal 5 juta; hitung apakah layak"`
- **Keluaran yang diharapkan:** rincian biaya domain, perbandingan opsi, skor kelayakan, dan gate keputusan ([playbook lengkap & contoh CLI](./docs/cli-usage.md)).

### Instalasi Tercepat

```bash
npx skills add SamuelEdowardo/achlysia --all -g
```

- **Claude Desktop (`.mcpb`):** Unduh `achlysia-v1.1.0.mcpb` di [GitHub Releases](https://github.com/SamuelEdowardo/achlysia/releases).
- **Marketplace Claude Code:**

```text
/plugin marketplace add SamuelEdowardo/achlysia
/plugin install achlysia@achlysia-marketplace
```

- **Jalur lain & verifikasi:** [`docs/installation.md`](./docs/installation.md) membahas 5 jalur instalasi (ZIP/adapter, batas sandbox Claude Web, konfigurasi `stdio` MCP manual, `npm run doctor -- --offline`, dan exit code `0`/`1`/`2`).

### Benchmark (`v1.1.0`)

- **Skor inti:** `9,1/10` pada pra-tag `main` (`e083f65`, terverifikasi *fresh clone*, *floor* `73,5/8 = 9,1875` di 8 area, sebanding dengan [`v1.0.9`](./benchmark/v1.0.9/REPORT.md)), dengan `64/64` tes dan CI GitHub Actions [Run #32](https://github.com/SamuelEdowardo/achlysia/actions/runs/49851825439) `6/6` hijau.
- **Addendum (`v1.1.0`):** `9,3/10` terpisah (*floor* `37,5/4`: `6/6` routing umum Forge/Argus, penanda data tak tepercaya `W011`, PDF bomb `64 MiB` berhenti `13,04 ms` / `+4,13 MiB` RSS) di [`benchmark/v1.1.0/REPORT.md`](./benchmark/v1.1.0/REPORT.md).
- **Batasan jujur:** `doctor` live mencatat `3/4` karena GARUDA upstream timeout (`fetch failed`); tanpa `pdftotext` opsional, Lens memakai fallback `pure-js-zlib` (`doctor --offline` keluar `0` berstatus `degraded`); PDF dua-kolom kompleks nyata, scan, dan terenkripsi belum diuji; pada pemindaian ulang M8ven tanggal 17 Desember 2026 (commit `ce41d36`), peringkat tetap `Grade B · Emerging` tanpa temuan mengkhawatirkan (`no concerning findings`), dan pembacaan *live* berhasil (`Sandbox Verified`, 8/8 tool terdeklarasi menjawab), sedangkan re-scan `skills.sh` / Snyk per 2026-12-17 belum terjadi dan masih menampilkan audit pra-perbaikan 14 Desember 2026; sisa headroom `SYSTEM_PROMPT.md` `705` byte (`24.295/25.000`B).

### Dokumentasi & Lisensi

- [Instalasi & Verifikasi (`docs/installation.md`)](./docs/installation.md): seluruh 5 jalur instalasi, konfigurasi MCP `stdio`, dan pemeriksaan `doctor`.
- [Pemakaian CLI & Playbook (`docs/cli-usage.md`)](./docs/cli-usage.md): contoh perintah CLI dan panduan lengkap 7 modul.
- [Sumber Akademik (`docs/academic-sources.md`)](./docs/academic-sources.md): OpenAlex, Crossref, DOAJ, GARUDA, arXiv, Europe PMC, PubMed, Semantic Scholar, bioRxiv, dan kebijakan SINTA.
- [Batasan & Keamanan (`docs/limits-and-security.md`)](./docs/limits-and-security.md): semantik retraksi, penjaga injeksi Scout, `W011`/`W012`, batas SSRF, anggaran sumber daya, dan catatan benchmark `v1.1.0`.
- [Konfigurasi (`docs/configuration.md`)](./docs/configuration.md): variabel lingkungan opsional (`ACHLYSIA_MAILTO`, kunci API, direktori skill tambahan, override batas sumber daya).
- [Struktur Repositori (`docs/repository-structure.md`)](./docs/repository-structure.md): peta berkas orkestrator, skrip, modul, docs, dan pengujian.
- [Kebijakan Privasi (`PRIVACY.md`)](./PRIVACY.md): aliran data lokal dan API eksternal (tanpa akun dan tanpa telemetri).
- [Changelog (`CHANGELOG.md`)](./CHANGELOG.md): riwayat rilis dari `v1.0.0` hingga `v1.1.0`.
- **Lisensi:** [MIT License](./LICENSE) (memerlukan Node.js 18+, tanpa dependensi npm eksternal).
