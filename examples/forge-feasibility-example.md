# Example: Achlysia Forge — Feasibility & Budget Evaluation

> **Note:** Illustrative scenario showing expected structure, dynamic weights, and decision gate output. Cost lines carry explicit estimate markers until verified against vendor billing pages.

**User Prompt:**
> "Aku mau bikin aplikasi web pencatat pengeluaran pribadi pakai AI buat baca struk belanja. Budget Rp0 (portofolio). Layak nggak?"

---

## 1. Project Context & Stated Assumptions
- **Context Category:** `Portfolio` (Primary goal: engineering showcase, clean architecture, zero recurring cost).
- **Stated Assumptions:** Solo developer, target completion 3–4 weeks, Rp0 monthly operational budget, free-tier hosting and inference only.

## 2. Problem Statement & Target Users
- **Problem:** Manual expense logging from grocery/retail receipts is tedious, leading users to abandon personal finance trackers.
- **Target Users:** Solo personal users (initially the author + demo evaluators reviewing the portfolio project).

## 3. Solution Options & Architecture Tradeoffs
1. **Option A — Cloud Vision LLM Wrapper (Fastest build, fragile cost):** Send receipt images to a commercial Vision API; simple code, but risks hitting free-tier quota limits if evaluators test heavily.
2. **Option B — Client-Side OCR + Deterministic Parser + Optional Free-Tier LLM Fallback (Recommended):** Run Tesseract.js/browser OCR locally for zero server cost, apply regex/line-item rules first, and use a rate-limited free LLM tier only for messy receipts.

## 4. Recommended Tech Stack & Budget Breakdown
- **Frontend & Hosting:** Vite/React or Next.js static export on Cloudflare Pages / Vercel Hobby (`$0/mo` within hobby limits `[ROUGH ESTIMATE — VERIFY CURRENT PRICING]`).
- **Storage:** Local-first IndexedDB / SQLite WASM (`$0/mo`, zero database ops burden, great privacy story).
- **OCR / Extraction:** Browser-side `tesseract.js` (`$0/mo`, unlimited offline runs).
- **Estimated Total Cost:** `$0` setup and `$0/month` operational cost if kept local-first.

## 5. Key Technical Risks
- Browser OCR accuracy drops on crumpled thermal receipts or low light.
- If a live hosted LLM fallback is exposed without strict rate limiting, public portfolio traffic can exhaust free quotas.

## 6. Weighted Feasibility Scorecard (`Portfolio` Weights)

| Criterion | Weight | Score (1–5) | Weighted | One-Line Justification |
|---|---:|---:|---:|---|
| Feasibility (Tech & Time) | 25% | 4 | 1.00 | Standard browser OCR + IndexedDB fits a 3–4 week solo MVP. |
| Budget Efficiency | 20% | 5 | 1.00 | Local-first processing eliminates backend database and inference bills. |
| Technical Suitability | 25% | 4 | 1.00 | Demonstrates offline-first storage, image preprocessing, and fallback pipelines. |
| Maintainability | 15% | 4 | 0.60 | Minimal backend surface prevents broken demo links months later. |
| Future / Novelty Potential | 15% | 3 | 0.45 | Common domain; stands out only if privacy/offline UX and evaluation benchmarks are shown. |
| Market / Commercial Potential | 0% | — | 0.00 | Not weighted for Portfolio context. |
| **Total Score** | **100%** | — | **4.05 / 5.00** | |

## 7. Final Decision Gate
- **Decision:** **`GO`** (Score `4.05 / 5.00`).
- **Next Steps:** Collect 20 real receipt photos as a local benchmark set, measure plain OCR accuracy first, and only add an optional BYOK (Bring Your Own Key) LLM mode so public demos never incur bills.
