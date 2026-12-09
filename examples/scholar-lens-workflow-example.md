# Example: Achlysia Scholar + Lens — Literature Discovery & Matrix Workflow

> **Note:** Illustrative output template demonstrating how `Scholar` hands a `Verified Source Registry` into `Lens` without inventing DOIs or paper contents. Actual runs populate fields strictly from `scripts/scholarly_search.mjs` and `read_file` outputs.

**User Prompt:**
> "Carikan paper terbaru (2022–2025) tentang deteksi prompt injection pada RAG, lalu bandingkan metode dan gap risetnya."

---

## Stage 1: Achlysia Scholar (Discovery & Verification)

- **Query Executed:** `node scripts/scholarly_search.mjs search --query "prompt injection retrieval augmented generation" --sources openalex,arxiv --limit 5 --year-from 2022`
- **Provenance Note:** All entries below must come directly from API output in the active session; DOIs not returned by Crossref/OpenAlex are never fabricated.

| Title | Authors | Year | Type & Venue | DOI / ID | URL / OA PDF | Abstract Scope | Relevance | Verification |
|---|---|---|---|---|---|---|---|---|
| `[API Title 1]` | `[API Authors]` | `2024` | Preprint (arXiv) | `arXiv:xxxx.xxxxx` | `[OA PDF URL]` | Indirect injection via poisoned corpus | Core threat model | `VERIFIED_PREPRINT` |
| `[API Title 2]` | `[API Authors]` | `2024` | Conference Proceeding | `10.xxxx/xxxxx` | `[Landing URL]` | Delimiter & guardrail defenses | Defense benchmark | `VERIFIED_API` |

## Stage 2: Achlysia Lens (Adaptive Analysis & Matrix)

- **Scope Check:** Paper 1 read in full via OA PDF (`SCOPE: FULL-TEXT`); Paper 2 read via abstract only (`SCOPE: ABSTRACT ONLY` — methodology marked incomplete).
- **Study Typology:** `AI / ML & Security Systems`.

| Paper | Study Type | Method / Design | Sample / Dataset | Key Findings & Metrics | Limitations | Evidence Anchor |
|---|---|---|---|---|---|---|
| Paper 1 (2024) | Systems / Security | Corpus poisoning attack + isolation defense | `[Extracted dataset name & size]` | `[Exact ASR / defense drop reported]` | Evaluated only on `[X]` models `[Sec. 5, p. 8]` | `[Sec. 3–5, pp. 4–8]` |
| Paper 2 (2024) | Systems / Security | `[NOT REPORTED IN ABSTRACT]` | `[NOT REPORTED IN ABSTRACT]` | Reports reduced attack rate `[Abstract]` | Full-text methodology unavailable | `[Abstract]` |

## Stage 3: Categorized Research Gaps
- **Evaluation Gap:** Standardized multi-turn RAG benchmarks under adaptive white-box corpus attacks remain limited (`[Paper 1, Sec. 6]`).
- **Practical / Reproducibility Gap:** Latency overhead of dual-LLM guardrail checks under production throughput is `[NOT REPORTED IN DOCUMENT]` across abstract-only results.
