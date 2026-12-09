# Budget Discovery & Dynamic Feasibility Scoring Reference

Use this reference inside **Achlysia Forge** to size project costs honestly and compute context-weighted feasibility scores.

## 1. Context-Specific Dynamic Weighting Matrix

Select the row matching the project's primary goal before scoring:

| Criterion | Personal Use | Academic Project | Portfolio | Business / Commercial | Experimental / Research |
|---|---:|---:|---:|---:|---:|
| **Feasibility (Tech & Time)** | 30% | 25% | 25% | 20% | 20% |
| **Budget Efficiency** | 30% | 20% | 20% | 15% | 15% |
| **Technical Suitability** | 20% | 20% | 25% | 15% | 20% |
| **Maintainability** | 10% | 5% | 15% | 15% | 5% |
| **Future / Novelty Potential** | 10% | 30% | 15% | 15% | 40% |
| **Market / Commercial Potential** | 0% | 0% | 0% | 20% | 0% |
| **Total Weight** | **100%** | **100%** | **100%** | **100%** | **100%** |

- In **Academic Project** and **Experimental / Research**, score *Future / Novelty Potential* on scientific novelty, clear gap contribution, and reproducibility.
- In **Portfolio**, score *Technical Suitability* and *Future / Novelty Potential* on engineering craft, demonstrable problem-solving, and signal to evaluators.

## 2. Anchored 1–5 Scoring Rubric

| Score | Feasibility | Budget Efficiency | Technical Suitability | Maintainability | Future / Novelty | Market / Commercial |
|---|---|---|---|---|---|---|
| **1** | Requires skills/infra completely unavailable | Blows budget; unviable recurring burn | Severe over-engineering or mismatched stack | Brittle; single-person bottleneck; high churn | Obsolete or already commoditized with no edge | No clear buyer/pain; saturated zero-moat space |
| **2** | Heavy unknowns or fragile external dependencies | Tight margin; hidden API/compute spikes | Works only with awkward workarounds | Complex ops/infra burden for team size | Marginal improvement; unclear durability | Weak willingness-to-pay or unclear distribution |
| **3** | Achievable as narrow MVP with clear tradeoffs | Fits budget via free tiers or scoped usage | Solid practical fit with minor compromises | Manageable with discipline and tests | Clear differentiation or useful niche | Validated pain point, needs positioning test |
| **4** | Well within builder capacity and timeline | Predictable, controlled cost per user/run | Clean architecture matched to workload | Modular, standard stack, low ops load | Strong 1–3 yr relevance or clear research gap | Strong pain + viable acquisition/monetization path |
| **5** | Proven building blocks, realistic milestones | Near-zero cost or clear positive unit margin | Minimal, idiomatic stack for exact requirements | Trivial maintenance, self-contained & tested | Compelling novelty/moat and reusable foundation | Urgent underserved need with measurable ROI |

**Formula:** $\text{Total Score} = \sum (\text{Score}_i \times \text{Weight}_i)$ where $\sum \text{Weight}_i = 1.00$.

## 3. Decision Gate & Kill Criteria

| Total Score | Gate | Required Action |
|---|---|---|
| `4.00 – 5.00` | **`GO`** | Proceed with recommended MVP architecture and milestone plan. |
| `3.00 – 3.99` | **`GO WITH CONSTRAINTS`** | Cut non-core scope, lock cost caps, and mitigate top 1–2 risks before building. |
| `2.00 – 2.99` | **`PIVOT`** | Keep the core problem if valid, but replace the technical approach, target user, or cost model. |
| `< 2.00` | **`NO-GO / DEFER`** | Do not build as proposed. State exact **Kill Criteria** and the cheapest validation check if revisited. |

## 4. Honest Cost Estimation Worksheet

Never output a single ungrounded currency figure. Break costs into explicit cost drivers:
1. **Compute & Hosting:** Static/serverless vs. VPS vs. GPU (specify baseline tier or free-tier limits).
2. **External APIs / LLMs:** Estimate monthly unit volume (e.g., requests/day × average input/output tokens) and state whether local/open-weights fallback exists.
3. **Database & Storage:** Free tier quotas vs. paid scaling threshold.
4. **Domain, Auth & Observability:** Optional vs. mandatory from day 1.
5. **Hardware / Physical:** One-time purchase cost (if IoT/local GPU).

Mark any price not verified live from vendor docs in the current session with:
`[ROUGH ESTIMATE — VERIFY CURRENT PRICING]`.
