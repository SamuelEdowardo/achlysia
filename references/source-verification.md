# Scholarly Source Verification & API Protocol

Use this reference inside **Achlysia Scholar** to query public academic APIs deterministically and prevent citation hallucinations.

## 1. Supported Public APIs (No Paid API Keys Required)

`scripts/scholarly_search.mjs` queries these open scholarly endpoints directly using Node.js native `fetch`:

| Source | Endpoint | Best Used For | Key Integrity Fields |
|---|---|---|---|
| **OpenAlex** | `https://api.openalex.org/works` | Broad multi-disciplinary search, citation counts, OA PDF links (`best_oa_location`), citation chaining (`cited_by` / `referenced_works`), retraction flags | `doi`, `title`, `publication_year`, `authorships`, `primary_location`, `abstract_inverted_index`, `is_retracted` |
| **Crossref** | `https://api.crossref.org/works` | Authoritative DOI resolution/verification, publisher metadata, journal/proceeding classification, retraction/update notices | `DOI`, `title`, `author`, `container-title`, `published`, `type`, `update-to`, `URL` |
| **arXiv** | `https://export.arxiv.org/api/query` | CS, AI/ML, physics, math preprints with full abstracts and direct PDF links | `id` (`arXiv:...`), `title`, `author`, `published`, `summary`, `link[title=pdf]` |
| **Europe PMC** | `https://www.ebi.ac.uk/europepmc/webservices/rest/search` | Life sciences, medicine, OA full-text XML retrieval (`<pmcid>/fullTextXML`) with `core -> lite` fallback | `doi`, `pmid`, `pmcid`, `title`, `authorString`, `pubYear`, `journalTitle`, `abstractText` |
| **PubMed** | `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/` | Biomedical & clinical literature via `esearch` + `efetch` XML | `PMID`, `ArticleTitle`, `AuthorList`, `Journal`, `ArticleId[doi/pmc]`, `AbstractText` |
| **Semantic Scholar** | `https://api.semanticscholar.org/graph/v1/paper/search` | CS/AI papers, citation counts, OA PDF links (with automatic 429 retry) | `externalIds`, `title`, `authors`, `year`, `venue`, `openAccessPdf`, `abstract` |
| **bioRxiv / medRxiv** | Europe PMC preprint index (`SRC:PPR`) | Keyword-searchable life sciences & clinical preprints | `doi`, `title`, `authorString`, `pubYear`, `abstractText` |

### Polite-Pool & Rate-Limit Etiquette
- Optionally set `ACHLYSIA_MAILTO` in the environment so `scholarly_search.mjs` passes a polite contact email to OpenAlex (`mailto=`) and Crossref `User-Agent` headers, and optionally set `S2_API_KEY` (`SEMANTIC_SCHOLAR_API_KEY`) for dedicated Semantic Scholar quota (never hardcode personal emails or API keys in skill files).
- Keep default `--limit` modest (`5–10` per source) and use `--timeout <ms>` (default `15000`) when endpoints respond slowly.

## 2. Deterministic Commands & Citation Export

1. **Discovery (`search`):** Run `scholarly_search.mjs search` across relevant sources (`openalex,crossref,arxiv,europepmc,pubmed,semanticscholar,biorxiv`) with automatic DOI deduplication and `--sort relevance|citations|recent`.
2. **DOI Audit (`verify`):** Run `scholarly_search.mjs verify --doi "<doi>"` against Crossref + OpenAlex.
3. **Citation Chaining (`citations`):** Run `scholarly_search.mjs citations --doi "<doi>" --direction both|cited-by|references` to find newer citing papers and foundational referenced works via OpenAlex.
4. **Open-Access Full-Text (`fetch`):** Run `scholarly_search.mjs fetch --doi "<doi>"` (or `--pmcid` / `--arxiv`, optionally with `--with-pdf`) to retrieve full-text XML/HTML/PDF (`FULL_TEXT_XML` / `FULL_TEXT_HTML` / `FULL_TEXT_PDF`) or verified abstract fallback (`ABSTRACT_ONLY`).
5. **BibTeX / RIS Export:** Use `--format bibtex` (with automatic unique citekey deduplication) or `--format ris`.

## 3. Publication Type & Verification Status Taxonomy

- **Peer-Reviewed Journal Article:** `article` / `journal-article` in a recognized journal venue.
- **Conference Proceeding:** `proceedings-article` / `conference-paper`.
- **Preprint (Not Peer-Reviewed):** `arXiv`, `bioRxiv`, `medRxiv`, `Preprints.org`, or `type: preprint` / `posted-content`.

| Status | Meaning | Allowed in Final Verified Table? |
|---|---|---|
| `VERIFIED_API` | Confirmed via OpenAlex, Crossref, Europe PMC, or PubMed metadata in this session | Yes |
| `VERIFIED_PREPRINT` | Confirmed via arXiv or preprint metadata in this session (note non-peer-reviewed status) | Yes (labeled Preprint) |
| `PARTIAL_ABSTRACT_ONLY` | Confirmed paper exists, but full text was not retrieved/read | Yes (scope limited to abstract) |
| `UNVERIFIED` | Could not be confirmed by API or blocked by offline/sandbox restrictions | **No** — exclude or display separate warning |

## 4. Offline / Network-Restricted Mode

If `scholarly_search.mjs` reports network errors (e.g., sandbox blocking outbound DNS/HTTPS):
- **Do NOT fall back to reciting DOIs or references from model memory.**
- State clearly which API calls failed and why.
- Offer to either rerun with network permission granted or analyze papers/DOIs pasted directly by the user.
