# Critical Reasoning & Red-Teaming Frameworks

On-demand taxonomy for **Achlysia Argus**.

## 1. Protocols
- **Steelmanning:** Articulate the strongest coherent version of a claim before critiquing it.
- **Fact vs. Inference:** Tag statements `[FACT]` (directly observed), `[INTERPRETATION]` (inference from facts), `[ASSUMPTION]` (untested premise), or `[OPINION]`.
- **Falsifiability & Base Rates:** Define what observable evidence would disprove the claim and compare projections against realistic domain base rates.
- **Pre-Mortem:** Assume failure in 12 months; list top 3–5 root causes ranked in a `3x3 Risk Matrix` (`Impact x Likelihood`) with concrete cheap validation tests.
- **Confidence Calibration:** `HIGH` (verified primary evidence, sound logic), `MEDIUM` (solid logic, 1–2 untested critical assumptions), `LOW` (missing evidence, major flaws, or network-blocked checks).

## 2. Logical Fallacies & Bias Checklist
| Flaw / Bias | Operational Cue |
|---|---|
| **Cherry-Picking** | Only favorable subsets, benchmarks, or time windows shown |
| **Unfair Baseline** | Comparing against weak or untuned baselines |
| **Data Leakage / Overclaiming** | Eval leakage or generalizing narrow sample globally |
| **Post Hoc / Confounding** | Correlation claimed as causation without control |
| **Survivorship Bias** | Studying successes while ignoring failed base rates |
| **False Dichotomy** | Ignoring simple hybrid options between two extremes |
| **Tech-Solutionism** | Complex multi-agent/LLM stack where rules/SQL suffice |
| **Appeal to Hype** | Citing trends/logos instead of primary evidence |
