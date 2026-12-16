# CLI Usage & Module Playbooks

[Back to README](../README.md) · [English](#english) | [Bahasa Indonesia](#bahasa-indonesia)

---

## English

### CLI Examples

```bash
# Scout: route a prompt to the leanest module or host skill
node scripts/skill_router.mjs match --prompt "cek sitasi palsu di daftar pustaka saya" --include-playbook --format markdown

# Scout: route a general non-tech business or event plan
node scripts/skill_router.mjs match --prompt "ide usaha laundry kiloan modal 5 juta masuk akal ga"

# Scholar: search Indonesian peer-reviewed journals in APA 7th format
node scripts/scholarly_search.mjs search --query "deteksi hoaks" --sources garuda,doaj,openalex --country ID --brief --limit 5 --format apa

# Scholar: verify DOI including Crossref updated-by retraction / notice status
node scripts/scholarly_search.mjs verify --doi "10.1038/s41586-020-2801-z" --format markdown

# Lens: inspect and extract targeted sections from a local PDF
node scripts/pdf_inspect.mjs "./paper.pdf"
node scripts/pdf_extract.mjs "./paper.pdf" --section results --format text
```

### Detailed Module Guides

1. **Forge (`references/modules/forge.md`)**
   - **When to use:** Exploring or planning any idea (app, business, campus/community event, study plan, career shift, or thesis topic) where feasibility, constraints (money, time, people, skills, permissions), and tradeoffs need an honest decision before committing.
   - **Example prompt:** `"Evaluate a side-hustle coin laundry plan near campus on a tight budget; compare Cheapest Viable, Balanced, Ambitious, and Do Nothing options with a GO/NO-GO score."`
   - **Expected output:** Project context (`Personal` / `Academic` / `Portfolio` / `Business` / `Community` / `Experimental`) + constraints, *Cheapest Viable / Balanced / Ambitious + Do Nothing* tradeoff table with domain cost drivers (`[ROUGH ESTIMATE — VERIFY CURRENT PRICING]` where unverified), weighted 1-5 scorecard ([`budget-and-scoring.md`](../references/budget-and-scoring.md)), and a `GO` / `GO WITH CONSTRAINTS` / `PIVOT` / `NO-GO / DEFER` gate with top next action.

2. **Scholar (`references/modules/scholar.md`)**
   - **When to use:** Finding peer-reviewed global or Indonesian papers, checking whether a DOI or bibliography entry is real or retracted, tracing citations, or exporting BibTeX/RIS/APA.
   - **Example prompt:** `"Cari jurnal Indonesia terverifikasi tentang deteksi hoaks dan cek sitasi palsu di daftar pustaka saya."`
   - **Expected output:** Deterministic API results from `scholarly_search.mjs` or `achlysia_search_papers` / `achlysia_verify_doi` labeled `VERIFIED_API`, `VERIFIED_PREPRINT`, `PARTIAL_ABSTRACT_ONLY`, or `UNVERIFIED`, showing retraction/notice status from Crossref `updated-by` and OpenAlex `is_retracted` (`"tidak diketahui"` when a source provides no retraction data), never invented citations.

3. **Lens (`references/modules/lens.md`)**
   - **When to use:** Extracting methods, results, or research gaps from local PDFs or open-access papers without loading the full 40k-60k chars unnecessarily.
   - **Example prompt:** `"Bedah metodologi dan research gap dari ./paper.pdf tanpa membaca seluruh halaman."`
   - **Expected output:** PDF metadata (`pdf_inspect.mjs`) and section-sliced extraction (`--section`, `--pages`, `--brief`, default `maxChars: 60000`) adapted to study typology, anchored with `[Sec/p./Table]`, explicit `[NOT REPORTED IN DOCUMENT]` markers for missing items, and 6-axis gap mapping (`Method`, `Dataset/Sample`, `Population/Context`, `Evaluation`, `Theoretical`, `Reproducibility`).

4. **Argus (`references/modules/argus.md`)**
   - **When to use:** Stress-testing any claim, idea, business/career/event plan, architecture proposal, or decision to uncover hidden assumptions and failure modes before committing time or money.
   - **Example prompt:** `"Critique my plan to resign and open a culinary business without 6 months of savings; expose the hidden assumptions and 12-month risks."`
   - **Expected output:** Charitable steelman summary first, separation of `Verified Fact` vs. `Reasoned Interpretation` vs. `Unverified Assumption` vs. `Opinion`, logical fallacy scan, 12-month `Impact x Likelihood` pre-mortem with falsifiability conditions, and calibrated `CONFIDENCE: HIGH | MEDIUM | LOW`.

5. **Enchant (`references/modules/enchant.md`)**
   - **When to use:** Upgrading a rough draft, proposal, or manuscript structure while flagging unsupported claims instead of inventing statistics.
   - **Example prompt:** `"Perbaiki alur dan ketajaman draf proposal bab 1 ini tanpa mengarang data baru."`
   - **Expected output:** 5-axis diagnostic audit (thesis clarity, flow, concrete mechanisms, evidence gaps marked `[NEEDS SOURCE / DATA]`, register fit) plus upgraded text in `Light Polish`, `Structural Upgrade` (default), or `Deep Concept Enrichment` mode.

6. **Paraphrasing (`references/modules/paraphrasing.md`)**
   - **When to use:** Rewriting academic or technical paragraphs structurally to reduce similarity or remove robotic AI phrasing without shifting technical meaning or citations.
   - **Example prompt:** `"Parafrasakan paragraf tinjauan pustaka ini agar lebih natural dan pertahankan semua sitasi aslinya."`
   - **Expected output:** Syntactically rebuilt prose (`Academic Synthesis`, `Structural Rewrite`, `Naturalize / De-AI`, or `Concise Tightening`) with exact terminology, qualifier strength (`suggests` stays `suggests`), and citations locked intact.

7. **Scout (`references/modules/scout.md`)**
   - **When to use:** Automatically picking the single leanest Achlysia module or installed host `SKILL.md` for a prompt, declining routine coding tasks, and screening untrusted inputs for prompt injection.
   - **Example prompt:** `"Route this prompt to the right skill without loading unnecessary reference files."`
   - **Expected output:** Ranked match from `skill_router.mjs` or `achlysia_match_skill` scanning only YAML frontmatter of external skills (`<= 64KB`), returning `shouldActivateAchlysia: false` for routine debugging/CSS, blocking detected prompt injections unless `--confirm-untrusted` is passed, and attaching only the top module playbook when `--include-playbook` is requested.

---

## Bahasa Indonesia

### Contoh Pemakaian CLI

```bash
# Scout: pilih modul atau skill host yang paling hemat konteks
node scripts/skill_router.mjs match --prompt "cek sitasi palsu di daftar pustaka saya" --include-playbook --format markdown

# Scout: arahkan ide usaha atau acara non-teknologi ke Forge
node scripts/skill_router.mjs match --prompt "ide usaha laundry kiloan modal 5 juta masuk akal ga"

# Scholar: cari jurnal Indonesia peer-reviewed dalam format APA 7th
node scripts/scholarly_search.mjs search --query "deteksi hoaks" --sources garuda,doaj,openalex --country ID --brief --limit 5 --format apa

# Scholar: verifikasi DOI beserta status retraksi atau catatan editorial Crossref updated-by
node scripts/scholarly_search.mjs verify --doi "10.1038/s41586-020-2801-z" --format markdown

# Lens: inspeksi PDF lokal lalu ekstrak hanya section yang dibutuhkan
node scripts/pdf_inspect.mjs "./paper.pdf"
node scripts/pdf_extract.mjs "./paper.pdf" --section results --format text
```

### Rincian Playbook 7 Modul

1. **Forge ([`references/modules/forge.md`](../references/modules/forge.md))**
   - **Kapan dipakai:** Saat punya ide atau rencana di domain apa pun (aplikasi, usaha, acara, belajar, karier, atau topik riset) dan butuh hitungan jujur apakah masuk akal, perkiraan biaya (uang/waktu/tenaga), kendala izin/orang/skill, serta opsi yang paling cocok sebelum eksekusi.
   - **Contoh prompt:** `"Saya punya ide usaha laundry koin dekat kampus dengan modal terbatas; bandingkan opsi Cheapest Viable, Balanced, Ambitious, dan Do Nothing lalu beri skor kelayakan."`
   - **Keluaran yang diharapkan:** Konteks proyek + batasan (uang, waktu, orang, skill, izin), perbandingan *Cheapest Viable / Balanced / Ambitious + Do Nothing* beserta penggerak biaya per domain (`[ROUGH ESTIMATE — VERIFY CURRENT PRICING]` jika harga belum terverifikasi), skor berbobot 1-5, dan gate keputusan (`GO` / `GO WITH CONSTRAINTS` / `PIVOT` / `NO-GO / DEFER`) beserta langkah berikutnya.

2. **Scholar ([`references/modules/scholar.md`](../references/modules/scholar.md))**
   - **Kapan dipakai:** Saat mencari jurnal global atau Indonesia yang asli, mengecek keaslian DOI atau daftar pustaka (termasuk status retraksi), melacak sitasi, atau mengekspor BibTeX/RIS/APA.
   - **Contoh prompt:** `"Cari jurnal Indonesia terverifikasi tentang deteksi hoaks dan cek sitasi palsu di daftar pustaka saya."`
   - **Keluaran yang diharapkan:** Daftar temuan deterministik dari `scholarly_search.mjs` atau tool MCP `achlysia_search_papers` / `achlysia_verify_doi` berlabel `VERIFIED_API`, `VERIFIED_PREPRINT`, `PARTIAL_ABSTRACT_ONLY`, atau `UNVERIFIED`, lengkap dengan status retraksi/catatan editorial dari `updated-by` Crossref dan `is_retracted` OpenAlex (`"tidak diketahui"` bila sumber tidak menyediakan data retraksi), tanpa sitasi fiktif.

3. **Lens ([`references/modules/lens.md`](../references/modules/lens.md))**
   - **Kapan dipakai:** Saat membedah metode, hasil, atau celah riset dari PDF lokal maupun paper open-access tanpa membuang token membaca teks penuh 40.000-60.000 karakter.
   - **Contoh prompt:** `"Bedah metodologi dan research gap dari ./paper.pdf tanpa membaca seluruh halaman."`
   - **Keluaran yang diharapkan:** Hasil inspeksi PDF (`pdf_inspect.mjs`) dan ekstraksi terfokus per bagian (`--section`, `--pages`, `--brief`, batas bawaan `maxChars: 60000`) sesuai tipologi studi, disertai rujukan `[Sec/p./Table]`, penanda `[NOT REPORTED IN DOCUMENT]` untuk data yang tidak ada di dokumen, dan pemetaan 6 sumbu *research gap*.

4. **Argus ([`references/modules/argus.md`](../references/modules/argus.md))**
   - **Kapan dipakai:** Saat menguji ketahanan ide, rencana (usaha, pindah kota, acara, karier), klaim, argumen riset, atau keputusan apa pun guna menemukan kelemahan dan masalah yang mungkin muncul sebelum dijalankan.
   - **Contoh prompt:** `"Kritisi rencana saya mau resign demi buka usaha kuliner; cari kelemahan, asumsi tersembunyi, dan risiko 12 bulan ke depan."`
   - **Keluaran yang diharapkan:** Ringkasan versi terkuat ide/argumen (*steelman*), pemisahan fakta vs. asumsi vs. opini, audit sesat pikir, matriks risiko *pre-mortem* 12 bulan (`Impact x Likelihood`) beserta syarat falsifikasi, dan tingkat keyakinan terkalibrasi (`CONFIDENCE: HIGH | MEDIUM | LOW`).

5. **Enchant ([`references/modules/enchant.md`](../references/modules/enchant.md))**
   - **Kapan dipakai:** Saat merapikan dan mempertajam struktur draf, proposal, atau naskah tanpa mengarang angka maupun sumber baru.
   - **Contoh prompt:** `"Perbaiki alur dan ketajaman draf proposal bab 1 ini tanpa mengarang data baru."`
   - **Keluaran yang diharapkan:** Audit diagnostik 5 sumbu (kejelasan tesis, alur logis, mekanisme konkret, celah bukti bertanda `[NEEDS SOURCE / DATA]`, dan kecocokan register) diikuti teks hasil peningkatan (`Light Polish`, `Structural Upgrade`, atau `Deep Concept Enrichment`).

6. **Paraphrasing ([`references/modules/paraphrasing.md`](../references/modules/paraphrasing.md))**
   - **Kapan dipakai:** Saat menulis ulang paragraf akademik/teknis secara struktural untuk menurunkan kemiripan atau menghilangkan gaya bahasa kaku khas AI tanpa mengubah makna maupun sitasi.
   - **Contoh prompt:** `"Parafrasakan paragraf tinjauan pustaka ini agar lebih natural dan pertahankan semua sitasi aslinya."`
   - **Keluaran yang diharapkan:** Teks hasil parafrase berbasis restrukturisasi sintaksis (`Academic Synthesis`, `Structural Rewrite`, `Naturalize / De-AI`, atau `Concise Tightening`) dengan istilah teknis, kekuatan kualifier, dan sitasi tetap terkunci utuh.

7. **Scout ([`references/modules/scout.md`](../references/modules/scout.md))**
   - **Kapan dipakai:** Saat menentukan secara deterministik satu modul Achlysia atau `SKILL.md` host yang paling tepat sebelum memuat referensi panjang ke konteks, menolak tugas coding rutin, dan menyaring *prompt injection*.
   - **Contoh prompt:** `"Pilih modul yang paling cocok dan hemat token untuk prompt ini."`
   - **Keluaran yang diharapkan:** Peringkat hasil dari `skill_router.mjs` atau `achlysia_match_skill` yang hanya membaca YAML frontmatter skill eksternal (`<= 64KB`), mengembalikan `shouldActivateAchlysia: false` untuk debugging/CSS rutin, memblokir pola *prompt injection* (kecuali `--confirm-untrusted`), dan melampirkan playbook modul teratas saja bila `--include-playbook` diminta.
