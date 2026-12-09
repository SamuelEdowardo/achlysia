# Examples: Achlysia Enchant & Paraphrasing

> **Note:** Illustrative scenarios demonstrating how **Enchant** (structural refinement) and **Paraphrasing** (meaning-locked rewriting & naturalization) operate without inventing facts or breaking citations.

---

## Part A — Achlysia Enchant (`Structural Upgrade` Mode)

**User Input (Rough Concept / Proposal Snippet):**
> "Di era transformasi digital saat ini, sistem deteksi hoaks berbasis AI sangat penting. Aplikasi kami menggunakan AI canggih untuk mendeteksi berita palsu secara seamless dan akurat hingga 99%. Perlu dicatat bahwa solusi ini revolusioner bagi masyarakat."

### 1. Enhancement Scope & Target Register
- **Mode:** `Structural Upgrade` | **Register:** Technical / Academic Proposal | **Language:** Indonesian

### 2. Diagnostic Findings
1. **Temporal Runway & Buzzword Fluff:** Opens with *"Di era transformasi digital..."* and relies on empty adjectives (*canggih, seamless, revolusioner*).
2. **Unverified Numerical Claim:** Claims *"akurat hingga 99%"* without specifying dataset, metric (F1 vs. accuracy), or study source.
3. **Missing Mechanism:** Does not explain *how* the system verifies claims (e.g., source cross-checking vs. text classification).

### 3. Enhanced Deliverable
> Sistem verifikasi informasi otomatis membantu pembaca menilai kredibilitas klaim berita sebelum menyebarkannya. Pendekatan yang diusulkan memadukan klasifikasi teks dan pencocokan bukti terhadap basis sumber terpercaya untuk menandai klaim yang tidak didukung fakta `[PERLU DETAIL ARSITEKTUR & DATASET UJI]`. Tingkat akurasi target akan diukur menggunakan metrik F1-score pada dataset berita berbahasa Indonesia yang teranotasi `[NEEDS SOURCE / DATA: cantumkan benchmark atau hasil uji awal]`.

### 4. Key Improvements & Verification Flags
- Removed AI-tell openers and ungrounded hype words.
- Replaced the unverified `99%` claim with explicit evaluation criteria (`F1-score`) and flagged missing baseline evidence via `[NEEDS SOURCE / DATA]`.

---

## Part B — Achlysia Paraphrasing (`Academic Synthesis` + `Naturalize`)

**Source Text (With Citations):**
> "Smith et al. (2024) found that retrieval-augmented generation reduced hallucination rates in clinical Q&A from 28% to 11% across 150 physician-evaluated prompts, although latency increased by 420 ms per query."

### 1. Mode, Language & Register
- `Academic Synthesis` | Bahasa Indonesia | Formal Scholarly

### 2. Paraphrased Result
> Pada evaluasi terhadap 150 skenario tanya-jawab klinis yang dinilai oleh dokter, penerapan *retrieval-augmented generation* (RAG) menurunkan tingkat halusinasi dari 28% menjadi 11%, meskipun pendekatan ini menambah latensi pemrosesan sebesar 420 ms per kueri (Smith et al., 2024).

### 3. Fidelity & Verification Notes
- **Terminology Locked:** *retrieval-augmented generation*, *halusinasi*, *latensi*.
- **Bounds & Citations Locked:** `150` prompts, `28% -> 11%`, `420 ms`, `(Smith et al., 2024)` preserved exactly without overstating causal scope beyond clinical Q&A.
