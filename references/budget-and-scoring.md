# Budget Discovery & Dynamic Feasibility Scoring Reference

On-demand scoring rubric for **Achlysia Forge**.

## 1. Context-Specific Dynamic Weighting Matrix

| Criterion | Personal | Academic | Portfolio | Business | Experimental |
|---|---:|---:|---:|---:|---:|
| **Feasibility (Tech & Time)** | 30% | 25% | 25% | 20% | 20% |
| **Budget Efficiency** | 30% | 20% | 20% | 15% | 15% |
| **Technical Suitability** | 20% | 20% | 25% | 15% | 20% |
| **Maintainability** | 10% | 5% | 15% | 15% | 5% |
| **Future / Novelty Potential** | 10% | 30% | 15% | 15% | 40% |
| **Market / Commercial** | 0% | 0% | 0% | 20% | 0% |

- *Academic / Experimental:* score Novelty on scientific contribution, gap clarity, and reproducibility.
- *Portfolio:* score Suitability & Novelty on engineering craft and problem-solving signal.

## 2. 1–5 Scoring Scale & Decision Gate

- **1** Unviable / blows budget / severe mismatch · **2** Fragile / tight margin / heavy workaround · **3** Viable narrow MVP / clear tradeoffs · **4** Controlled cost / clean stack / strong fit · **5** Proven blocks / near-zero burn / high ROI or clear gap.
- **Formula:** $\text{Total} = \sum (\text{Score}_i \times \text{Weight}_i)$ (`1.00–5.00`).
- **Gates:** `4.00–5.00` **`GO`** · `3.00–3.99` **`GO WITH CONSTRAINTS`** (cut scope) · `2.00–2.99` **`PIVOT`** · `< 2.00` **`NO-GO / DEFER`** (state Kill Criteria + cheapest test).

## 3. Cost Driver Checklist
Break estimates by Compute/Hosting tier, LLM/API unit volume, DB/Storage limits, Auth/Domain/Obs, and Hardware. Tag unverified vendor prices `[ROUGH ESTIMATE — VERIFY CURRENT PRICING]`.
