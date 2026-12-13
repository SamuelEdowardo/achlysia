# Scholarly Source Verification & API Protocol

On-demand API & verification reference for **Achlysia Scholar**.

## 1. Supported Endpoints

| Source | Endpoint | Focus & Integrity Fields |
|---|---|---|
| **OpenAlex** | `api.openalex.org/works` | Global + Indonesian (`--country ID`) works, citations, `best_oa_location`, `is_retracted` |
| **Crossref** | `api.crossref.org/works` | Authoritative DOI metadata, SINTA/global publisher types, notice/retraction `updated-by` |
| **DOAJ** | `doaj.org/api/search/articles/` | OA journals globally + Indonesia (`--country ID`), DOI, ISSNs, PDF links |
| **GARUDA** | `garuda.kemdiktisaintek.go.id/documents` | Indonesian ministry portal: titles, authors, venues, DOIs, abstracts, PDF links |
| **arXiv** | `export.arxiv.org/api/query` | CS/ML/Physics/Math preprints + PDFs |
| **Europe PMC** | `ebi.ac.uk/europepmc/webservices/rest` | Life sciences/clinical, `<pmcid>/fullTextXML`, auto `core -> lite` fallback |
| **PubMed** | `eutils.ncbi.nlm.nih.gov/entrez/eutils/` | Biomedical `esearch` + `efetch` XML |
| **Semantic Scholar** | `api.semanticscholar.org/graph/v1` | CS/AI citations & OA PDFs (429 retry + optional `S2_API_KEY`) |
| **bioRxiv / medRxiv** | Europe PMC `SRC:PPR` index | Keyword-searchable biology/medical preprints |
| **Google Scholar** | `serpapi.com/search.json` (`SERPAPI_API_KEY`) | Official BYOK query only; never scrapes reCAPTCHA when unkeyed |

- **SINTA Boundary (`403 Forbidden`):** SINTA blocks non-browser bots and exposes no open article API. Route Indonesian discovery via `garuda`, `doaj --country ID`, `openalex --country ID`, and `crossref`.
- **Optional Env Vars:** `ACHLYSIA_MAILTO`, `OPENALEX_API_KEY`, `S2_API_KEY`, `SERPAPI_API_KEY`. Run `scholarly_search.mjs doctor` to check endpoints.

## 2. Verification Status Taxonomy
- `VERIFIED_API`: Confirmed via OpenAlex, Crossref, DOAJ, GARUDA, Europe PMC, PubMed, or Semantic Scholar in this session.
- `VERIFIED_PREPRINT`: Confirmed preprint (arXiv / bioRxiv / medRxiv / `PPR`, not peer-reviewed journal).
- `PARTIAL_ABSTRACT_ONLY`: Metadata/abstract checked; full text unread.
- `UNVERIFIED`: Failed lookup or network-blocked (**exclude** from final verified bibliography; warn instead of reciting from memory).
