# Critical Reasoning & Red-Teaming Frameworks

Use this reference inside **Achlysia Argus** to run disciplined, non-sycophantic critiques.

## 1. Steelmanning Protocol

Before dismantling an argument, design, or hypothesis:
1. Articulate the **strongest, most coherent version** of the claim—filling minor phrasing gaps charitably while preserving the author's real premise.
2. State explicitly: *"The strongest case for this position is..."*
3. Attack **that strongest version**, not a caricature or weakest edge case.

## 2. Pre-Mortem Analysis (For Tech & Research Plans)

Instead of asking *"What could go wrong?"* (which invites vague lists), run a prospective failure narrative:
1. Assume the project/research **has already failed 12 months from today**.
2. Identify the **3–5 most concrete failure paths** across technical feasibility, budget/resource exhaustion, data availability, adoption/user behavior, or methodological validity.
3. Score each risk in a **3×3 Risk Matrix** (`Impact: High/Medium/Low` × `Likelihood: High/Medium/Low`) and assign a **concrete mitigation or early validation test**.

## 3. Logical Fallacies & Research Bias Checklist

Scan arguments and papers specifically for:

| Flaw / Bias | Operational Cue | Typical Impact |
|---|---|---|
| **Cherry-Picking** | Only favorable datasets, subsets, or time windows reported | Overstates effectiveness |
| **Unfair Baseline** | Comparing proposed method against weak/untuned baselines | Invalidates superiority claims |
| **Data Leakage / Overclaiming** | Test features leaked into training, or sample findings generalized globally | Fails outside narrow benchmark |
| **Post Hoc / Confounding** | Correlation treated as causation without control group or causal design | Misleading intervention recommendations |
| **Survivorship Bias** | Studying only successful projects/papers while ignoring failed attempts | Distorts base-rate feasibility |
| **False Dichotomy** | Presenting only two extremes ("build custom AI or do everything manually") | Misses simpler hybrid solutions |
| **Sunk-Cost / Tech-Solutionism** | Choosing complex tech (e.g. multi-agent LLM) where simple rule/SQL solves the problem | Inflates cost and failure surface |
| **Appeal to Hype / Authority** | Citing "industry trends" or big company names without primary evidence | Masks missing local validation |

## 4. Falsifiability & Base-Rate Sanity Checks

- **Falsifiability Check:** Ask *"What measurable outcome or evidence would prove this hypothesis or product premise wrong?"* If no outcome can falsify it, the claim is unfalsifiable rhetoric, not testable strategy or science.
- **Base-Rate Check:** Anchor optimistic projections (e.g., conversion rates, model accuracy in production, paper replication rate) against realistic domain norms rather than best-case anecdotes.

## 5. Fact vs. Inference Separation Template

When auditing complex proposals, tag key statements cleanly:
- `[FACT]` — Directly observed in verified data/document or tool output.
- `[INTERPRETATION]` — Logical inference drawn from facts (state alternate explanations).
- `[ASSUMPTION]` — Unverified premise required for the plan to succeed (test priority).
- `[OPINION]` — Value judgment or preference.

## 6. Confidence Calibration Checklist

Assign final **Confidence Level** strictly by evidence quality:
- **`HIGH`:** Primary sources verified, logic holds under steelmanning, key assumptions tested or low-impact.
- **`MEDIUM`:** Core reasoning sound, but key assumptions remain unverified or available papers are abstract-only / narrow in scope.
- **`LOW`:** Major missing evidence, untested critical assumptions, high methodological flaws, or network-blocked verification.
