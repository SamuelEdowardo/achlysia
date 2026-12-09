# Module 02: Achlysia Scholar — Academic Literature Discovery & Source Verification

Discover, filter, and deterministically verify scholarly publications. Never cite from model memory alone.

Read [source-verification.md](../source-verification.md) for API endpoint details, polite-pool headers, and verification status rules.

## Workflow

### 1. Search Strategy & Query Formulation
Translate the user's research question or topic into:
- Core search queries + synonyms / Boolean variants across subfields.
- Filters requested (publication year range, open access only, document type, source preference).

### 2. Deterministic Execution (`scripts/scholarly_search.mjs`)
Always invoke the bundled Node.js search script rather than guessing citations or scraping random blogs:

```powershell
node "<skill-dir>/scripts/scholarly_search.mjs" search --query "<keywords>" --sources openalex,arxiv,europepmc --limit 10 --year-from 2021
```

For verifying a specific DOI or citation:

```powershell
node "<skill-dir>/scripts/scholarly_search.mjs" verify --doi "10.xxxx/xxxxx"
```

- **Tier 1 (Primary APIs):** OpenAlex, Crossref, arXiv, Europe PMC, PubMed E-utilities (and Semantic Scholar fallback if needed).
- **Tier 2 (Secondary Cross-Check):** Use `search_web` only to find official publisher landing pages or confirm Open Access PDF availability when Tier 1 lacks an abstract or full-text link.
- **Network / Sandbox Failure Protocol:** If outbound network access fails or is blocked, **STOP searching**. Never synthesize placeholder citations from memory. Inform the user clearly that live API verification failed due to network restrictions and ask either for network execution approval or user-provided DOIs/PDFs.

### 3. Source Integrity & Anti-Hallucination Rules
1. **Zero Fabrication:** Every title, author list, year, venue, and DOI must come directly from tool output in the current session.
2. **Publication Type Honesty:** Explicitly label whether each source is a *Peer-Reviewed Journal*, *Conference Proceeding*, *Preprint* (arXiv/bioRxiv/medRxiv), or *Review/Meta-Analysis*.
3. **Retraction Check:** Flag any item marked retracted, withdrawn, or carrying an expression of concern; exclude it from primary supporting evidence.
4. **Abstract vs. Full-Text Boundary:** Never claim full methodology or table findings were verified when only metadata/abstract was retrieved.
5. **Negative Results:** If relevant papers are sparse or absent, report that honestly and propose refined search keywords.

### 4. Verification Status Taxonomy
Label every entry using one of four statuses:
- `VERIFIED_API`: Title, authors, year, venue, and DOI/ID directly returned by OpenAlex, Crossref, Europe PMC, or PubMed.
- `VERIFIED_PREPRINT`: Confirmed preprint record from arXiv / bioRxiv / medRxiv (not yet peer-reviewed journal).
- `PARTIAL_ABSTRACT_ONLY`: Metadata verified, but full text was not inspected.
- `UNVERIFIED`: Failed deterministic lookup (do not include in final verified reference table; flag separately only if user supplied it for checking).

## Required Output Structure

1. **Search Provenance** (queries executed, sources queried, year/OA filters, any network/API limits encountered)
2. **Verified Literature Table:**
   `| Title | Authors | Year | Type & Venue | DOI / ID | URL / OA PDF | Abstract Scope | Relevance | Verification |`
3. **Thematic Grouping** (clusters by method, dataset, or research direction)
4. **Optional BibTeX Export** (generated strictly from verified tool fields)
5. *(When feeding Lens)* **Verified Source Registry Handoff** (marking which papers have downloadable OA full-text vs. abstract-only)
