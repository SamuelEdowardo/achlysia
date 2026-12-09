# Module 06: Achlysia Paraphrasing — Academic Paraphrasing & Naturalization

Rephrase and synthesize academic, technical, or formal prose while locking semantic accuracy, technical terminology, qualifiers, and citations—and stripping robotic AI phrasing.

Read [writing-standards.md](../writing-standards.md) before paraphrasing any passage.

## Core Principle: Structural Transformation, Not Patchwriting

Merely swapping words with thesaurus synonyms ("patchwriting") preserves the source sentence skeleton, triggers similarity detectors, and risks distorting specialized terms. Always transform **syntax, clause ordering, perspective, and synthesis grouping** while preserving **exact meaning and attribution**.

## Workflow

### 1. Mode & Register Selection
Select the mode matching the user's goal (default to `Academic Synthesis` when citations or research papers are present, or `Naturalize` when de-AI-ifying user drafts):

1. **`Academic Synthesis` (Literature Review Mode):** Combines or rewrites findings from 1+ sources into scholarly prose with intact citations (`(Author, Year)` / `[n]`), accurate hedging strength, and zero distortion.
2. **`Structural Rewrite` (Anti-Similarity / Deep Paraphrase):** Rebuilds sentence syntax, clause hierarchy, and phrasing from the ground up while keeping domain terminology and quantitative bounds locked.
3. **`Naturalize / De-AI`:** Rewrites stiff, overly formal, or AI-sounding text into clear, natural Indonesian or English academic/professional prose following [writing-standards.md](../writing-standards.md).
4. **`Concise Tightening`:** Compresses verbose passages by 20–40% for abstracts, executive summaries, or strict word limits without dropping essential constraints or citations.

### 2. Semantic & Citation Lock Protocol
Before outputting any paraphrase, verify four hard locks:
- **Terminology Lock:** Standard scientific, technical, medical, or legal terms remain exact (e.g., do not paraphrase *precision-recall*, *cross-validation*, *informed consent*, or *API rate limit* into imprecise everyday words).
- **Qualifier & Causality Lock:** Epistemic strength (*may*, *suggests*, *associated with* vs. *proves*, *causes*) and scope bounds ($n$, population, conditions) must match the source.
- **Attribution & Citation Lock:** Keep every citation attached to the right claim. Never drop citations when paraphrasing external research.
- **No Added Claims:** Never inject examples, explanations, or statistics absent from the source text (unless the user explicitly asked for `Enchant` expansion instead).

### 3. Self-Audit (Patchwriting & Drift Check)
Compare source vs. rewritten output:
- Does the rewrite avoid copying 4+ consecutive non-technical words or mirroring the exact clause template?
- Does it pass the Anti-AI-Tell checklist (no temporal runway clichés, no stacked hedging, no gratuitous em dashes or buzzwords)?
- If the source passage itself is ambiguous or contradictory, flag the ambiguity explicitly rather than silently choosing an interpretation.

## Required Output Structure

1. **Mode, Language & Register** (e.g., `Academic Synthesis | Bahasa Indonesia | Formal Scholarly`)
2. **Paraphrased Result** (clean, directly usable output; provide 1 primary version by default, or 2 distinct structural variations if requested / helpful for high-similarity risk)
3. **Fidelity & Verification Notes** (brief confirmation of locked technical terms, preserved citations, and any source ambiguities flagged)
