# Privacy Policy

**English** | **Bahasa Indonesia**

## English

### 1. Local Execution & Transport
Achlysia runs as a local CLI toolkit and a local `stdio` JSON-RPC 2.0 MCP server (`npm start` or `node scripts/mcp_server.mjs`) without opening network listening ports, user accounts, cookies, or telemetry pipelines. All `8` MCP tools declare `readOnlyHint: true` and `destructiveHint: false`, and Achlysia does not transmit usage analytics or crash telemetry.

### 2. Data Processed Strictly Locally (No Outbound Network Calls)
- **Local PDF Inspection & Extraction (`achlysia_inspect_pdf`, `achlysia_extract_pdf`):** Reads only the user-specified local PDF file bytes into memory and optionally runs a local Poppler `pdftotext` subprocess (when installed on `PATH`) or Node.js built-in `zlib` extraction. Local PDF paths and contents are never uploaded over the network.
- **Local Skill Routing (`achlysia_match_skill`):** Evaluates the prompt in memory against Achlysia's local module files (`references/modules/`) and reads only YAML frontmatter in `4,096`-byte chunks up to a maximum of `65,536` bytes (`64 KB`) from local `SKILL.md` files under workspace/global skill directories or `ACHLYSIA_SKILL_DIRS`. Prompts are not sent over the network.
- **Offline Diagnostics (`achlysia_doctor` with `offline: true`, default):** Verifies local Node.js version, required repository files, Poppler `pdftotext` availability, and reports optional environment variables only as `"set"` or `"unset"` without exposing secret values.

### 3. Data Sent to Academic APIs (Only When Scholar Tools or Live Doctor Are Invoked)
- **Scholarly Search, DOI Verification & Citation Chaining (`achlysia_search_papers`, `achlysia_verify_doi`, `achlysia_citation_chain`, `achlysia_doctor` with `offline: false`):** Sends user-supplied search queries, DOIs, PMCIDs, arXiv IDs, or optional ISO-2 country filters over HTTPS to the queried public scholarly services:
  - OpenAlex (`api.openalex.org`)
  - Crossref (`api.crossref.org`)
  - DOAJ (`doaj.org`)
  - arXiv (`export.arxiv.org`, `arxiv.org`)
  - Europe PMC (`www.ebi.ac.uk`, `europepmc.org`; also serves `biorxiv` queries)
  - NCBI PubMed / Entrez (`eutils.ncbi.nlm.nih.gov`)
  - Semantic Scholar (`api.semanticscholar.org`)
  - Indonesian GARUDA (`garuda.kemdiktisaintek.go.id`)
  - SerpAPI (`serpapi.com`, only when `SERPAPI_API_KEY` is configured and `googlescholar` is explicitly requested)
  - Automated scraping of `sinta.kemdiktisaintek.go.id` is not performed; requesting `sinta` returns a manual search URL string without querying that host.
- **Open-Access Full-Text Retrieval (`achlysia_fetch_oa_text`):** Queries OpenAlex, Europe PMC, and arXiv for XML/HTML metadata and full text. When `withPdf: true` is enabled, `fetchPdfBuffer` validates candidate `http:`/`https:` PDF URLs against local/private/reserved IPv4 and IPv6 ranges (`localhost`, `.local`, loopback, link-local, RFC1918, CGNAT, `198.18.0.0/15`, `240.0.0.0/4`, fail-closed DNS checks, and manual redirect checks up to `5` hops) and buffers up to `15 MiB` in memory (`MAX_OA_PDF_BYTES`) for text extraction without persisting PDF files to disk. Note that validating DNS before `fetch()` still leaves a theoretical TOCTOU/DNS-rebinding window. `traceCitations` restricts upstream `cited_by_api_url` requests to `https://api.openalex.org`.

### 4. Optional Environment Variables Read
Achlysia reads the following optional environment variables only when present:
- `ACHLYSIA_MAILTO`: Sent in the `User-Agent` header (`mailto:...`) and OpenAlex `mailto` query parameter for polite-pool routing.
- `OPENALEX_API_KEY`: Sent as OpenAlex's `api_key` query parameter only to `api.openalex.org`.
- `S2_API_KEY` / `SEMANTIC_SCHOLAR_API_KEY`: Sent via the `x-api-key` header only to `api.semanticscholar.org`.
- `SERPAPI_API_KEY`: Sent as `api_key` only to `serpapi.com` when the `googlescholar` source is explicitly requested.
- `ACHLYSIA_SKILL_DIRS`: Additional local filesystem directories scanned read-only for `SKILL.md` frontmatter.

### 5. Retention & Third-Party Policies
Achlysia stores no user accounts, cookies, remote logs, or server-side databases. Requests dispatched to external scholarly APIs are handled under those providers' respective privacy terms.

---

## Bahasa Indonesia

### 1. Eksekusi Lokal & Transport
Achlysia berjalan sebagai toolkit CLI lokal dan server MCP `stdio` JSON-RPC 2.0 lokal (`npm start` atau `node scripts/mcp_server.mjs`) tanpa membuka port jaringan, tanpa akun pengguna, tanpa cookie, dan tanpa telemetri maupun pelaporan crash. Seluruh `8` tool MCP bertanda `readOnlyHint: true` dan `destructiveHint: false` serta tidak memodifikasi file pengguna.

### 2. Data yang Diproses Sepenuhnya Lokal (Tanpa Panggilan Jaringan)
- **Inspeksi & Ekstraksi PDF Lokal (`achlysia_inspect_pdf`, `achlysia_extract_pdf`):** Hanya membaca byte file PDF lokal yang diminta ke memori dan opsional memanggil `pdftotext` (Poppler) lokal pada `PATH` atau ekstraktor `zlib` bawaan Node.js. Path maupun isi PDF lokal tidak pernah diunggah ke jaringan.
- **Routing Skill Lokal (`achlysia_match_skill`):** Mengevaluasi prompt di memori terhadap modul lokal (`references/modules/`) dan hanya membaca YAML frontmatter dalam chunk `4.096` byte hingga maksimum `65.536` byte (`64 KB`) dari `SKILL.md` lokal di direktori skill workspace/global atau `ACHLYSIA_SKILL_DIRS`. Prompt tidak dikirim ke jaringan.
- **Diagnostik Offline (`achlysia_doctor` dengan `offline: true`, bawaan):** Memeriksa versi Node.js lokal, kelengkapan file repositori, ketersediaan Poppler `pdftotext`, dan melaporkan status variabel environment opsional hanya sebagai `"set"` atau `"unset"` tanpa menampilkan atau mengirim nilai rahasianya.

### 3. Data yang Dikirim ke API Akademik (Hanya Saat Tool Scholar atau Doctor Live Dipanggil)
- **Pencarian Jurnal, Verifikasi DOI & Rantai Sitasi (`achlysia_search_papers`, `achlysia_verify_doi`, `achlysia_citation_chain`, `achlysia_doctor` dengan `offline: false`):** Mengirim query pencarian, DOI, PMCID, ID arXiv, atau filter negara ISO-2 yang dimasukkan pengguna melalui HTTPS hanya ke API akademik publik yang dipilih:
  - OpenAlex (`api.openalex.org`), Crossref (`api.crossref.org`), DOAJ (`doaj.org`), arXiv (`export.arxiv.org`, `arxiv.org`), Europe PMC (`www.ebi.ac.uk`, `europepmc.org`, termasuk query `biorxiv`), NCBI PubMed (`eutils.ncbi.nlm.nih.gov`), Semantic Scholar (`api.semanticscholar.org`), GARUDA (`garuda.kemdiktisaintek.go.id`), dan opsional SerpAPI (`serpapi.com`, hanya bila `SERPAPI_API_KEY` disetel dan sumber `googlescholar` dipilih). Achlysia tidak melakukan scraping otomatis ke `sinta.kemdiktisaintek.go.id`.
- **Pengambilan Teks Terbuka (`achlysia_fetch_oa_text`):** Mengambil XML/HTML open-access dari OpenAlex, Europe PMC, dan arXiv. Jika `withPdf: true` diaktifkan, `fetchPdfBuffer` memvalidasi URL kandidat PDF (`http:`/`https:`, menolak rentang privat/loopback/link-local/CGNAT/reserved IPv4 & IPv6, `localhost`/`.local`, DNS privat/gagal secara fail-closed, dan redirect privat maksimal `5` hop) lalu memproses PDF di memori hingga `15 MiB` (`MAX_OA_PDF_BYTES`) tanpa menyimpannya ke disk (validasi DNS sebelum `fetch()` tetap menyisakan celah teoritis TOCTOU/DNS-rebinding). `traceCitations` membatasi `cited_by_api_url` hanya ke `https://api.openalex.org`.

### 4. Variabel Environment Opsional yang Dibaca
- `ACHLYSIA_MAILTO`: Dikirim pada header `User-Agent` (`mailto:...`) dan parameter query `mailto` OpenAlex.
- `OPENALEX_API_KEY`: Dikirim sebagai parameter query `api_key` hanya ke `api.openalex.org`.
- `S2_API_KEY` / `SEMANTIC_SCHOLAR_API_KEY`: Dikirim lewat header `x-api-key` hanya ke `api.semanticscholar.org`.
- `SERPAPI_API_KEY`: Dikirim hanya ke `serpapi.com` saat sumber `googlescholar` dipilih eksplisit.
- `ACHLYSIA_SKILL_DIRS`: Daftar direktori lokal tambahan yang dipindai read-only untuk frontmatter `SKILL.md`.

### 5. Retensi Data & Kebijakan Pihak Ketiga
Achlysia tidak menyimpan akun pengguna, cookie, log jarak jauh, maupun basis data server. Permintaan yang dikirim ke API akademik publik mengikuti kebijakan privasi masing-masing penyedia layanan tersebut.
