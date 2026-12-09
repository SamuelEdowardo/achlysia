# Module 02: Achlysia Scholar — Verified Academic Discovery

Discover papers, Indonesian & global journals, trace citations, retrieve OA full text, and export citations deterministically via `scripts/scholarly_search.mjs` (or `achlysia_*` MCP tools). *(Consult `../source-verification.md` only for API endpoint specs or env key details.)*

## Commands
- **Search:** `node "<skill-dir>/scripts/scholarly_search.mjs" search --query "<q>" --sources openalex,crossref,doaj,arxiv --limit 5 --brief --format markdown`
- **Indonesian Journals (covering SINTA DOIs/DOAJ/GARUDA):** `--sources garuda,doaj,openalex --country ID --format apa`
- **Verify / Citations / OA Text / Doctor:** `verify --doi "<doi>"`, `citations --doi "<doi>"`, `fetch --doi "<doi>" --with-pdf --section methods --format markdown`, `doctor --format markdown`.
- **Exports:** `--format bibtex` (unique citekeys), `ris`, or `apa`.

## Coverage & Integrity Rules
- **Sources:** `openalex`, `crossref`, `doaj`, `garuda`, `arxiv`, `europepmc`, `pubmed`, `semanticscholar` (optional `S2_API_KEY`), `biorxiv`, `googlescholar` (optional `SERPAPI_API_KEY`).
- **SINTA & Unkeyed Google Scholar:** SINTA blocks bots (`403 Forbidden`) and Google Scholar enforces CAPTCHA without an API. Never bypass WAFs/CAPTCHAs; use `garuda,doaj,openalex --country ID` and supply manual portal URLs transparently when requested.
- **Zero Fabrication & Labeling:** Never cite from memory. Label every entry `VERIFIED_API`, `VERIFIED_PREPRINT`, `PARTIAL_ABSTRACT_ONLY`, or `UNVERIFIED`. Distinguish peer-reviewed vs. preprints, flag retractions, and stop on network blocks.

## Output Mode
- **Brief (Default):** Provenance summary + markdown table or APA list (`--brief`), keeping only requested citations.
- **Full:** Provenance + full table + thematic clusters + BibTeX/RIS export + `Verified Source Registry Handoff` for Lens.
