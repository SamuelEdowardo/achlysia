# Scholarly Source Verification & API Protocol

Use this reference inside **Achlysia Scholar** to query public academic APIs deterministically and prevent citation hallucinations.

## 1. Supported Public APIs (No Paid API Keys Required)

`scripts/scholarly_search.mjs` queries these open scholarly endpoints directly using Node.js native `fetch`:

| Source | Endpoint | Best Used For | Key Integrity Fields |
|---|---|---|---|
| **OpenAlex** | `https://api.openalex.org/works` | Broad multi-disciplinary search, `--country` filter (e.g. `ID` for Indonesian journals), citation counts, OA PDF links (`best_oa_location`), citation chaining, retraction flags | `doi`, `title`, `publication_year`, `authorships`, `primary_location`, `abstract_inverted_index`, `is_retracted` |
| **Crossref** | `https://api.crossref.org/works` | Authoritative DOI resolution/verification, publisher metadata, Indonesian/global DOI-registered journals, retraction notices | `DOI`, `title`, `author`, `container-title`, `published`, `type`, `update-to`, `URL` |
| **DOAJ** | `https://doaj.org/api/search/articles/` | Global & Indonesian Open-Access peer-reviewed journals (`--country ID` queries thousands of Indonesian OA/SINTA journals natively without API key) | `bibjson.title`, `bibjson.author`, `bibjson.year`, `bibjson.journal`, `identifier[doi]`, `link`, `abstract` |
| **GARUDA** | `https://garuda.kemdiktisaintek.go.id/documents` | Indonesian Ministry portal indexing accredited Indonesian journals, proceedings & OJS publishers (`title`, `authors`, `DOI`, `abstract`, PDF links) | `title`, `authors`, `year`, `venue`, `doi`, `oaPdfUrl`, `abstract` |
| **arXiv** | `https://export.arxiv.org/api/query` | CS, AI/ML, physics, math preprints with full abstracts and direct PDF links | `id` (`arXiv:...`), `title`, `author`, `published`, `summary`, `link[title=pdf]` |
| **Europe PMC** | `https://www.ebi.ac.uk/europepmc/webservices/rest/search` | Life sciences, medicine, OA full-text XML retrieval (`<pmcid>/fullTextXML`) with `core -> lite` fallback | `doi`, `pmid`, `pmcid`, `title`, `authorString`, `pubYear`, `journalTitle`, `abstractText` |
| **PubMed** | `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/` | Biomedical & clinical literature via `esearch` + `efetch` XML | `PMID`, `ArticleTitle`, `AuthorList`, `Journal`, `ArticleId[doi/pmc]`, `AbstractText` |
| **Semantic Scholar** | `https://api.semanticscholar.org/graph/v1/paper/search` | CS/AI papers, citation counts, OA PDF links (with automatic 429 retry and optional `S2_API_KEY`) | `externalIds`, `title`, `authors`, `year`, `venue`, `openAccessPdf`, `abstract` |
| **bioRxiv / medRxiv** | Europe PMC preprint index (`SRC:PPR`) | Keyword-searchable life sciences & clinical preprints | `doi`, `title`, `authorString`, `pubYear`, `abstractText` |
| **Google Scholar (Optional BYOK)** | `https://serpapi.com/search.json?engine=google_scholar` | Google Scholar index when user sets `SERPAPI_API_KEY`; without a key, reports direct manual search URL transparently instead of scraping reCAPTCHA | `title`, `authors`, `year`, `venue`, `citedByCount`, `oaPdfUrl`, `snippet` |

> **SINTA Note (`sinta.kemdiktisaintek.go.id`):** SINTA blocks automated non-browser HTTP clients (`403 Forbidden`) and lacks an open article-search API. Achlysia respects this boundary and routes Indonesian accredited journal discovery through `garuda`, `doaj --country ID`, `openalex --country ID`, and `crossref`, while providing manual SINTA journal-rank lookup URLs.

### Polite-Pool & Rate-Limit Etiquette
- Optionally set `ACHLYSIA_MAILTO` (`mailto=`), `OPENALEX_API_KEY` (`api_key=`), `S2_API_KEY` (`x-api-key`), and `SERPAPI_API_KEY` (for `googlescholar`) in your environment (never hardcode personal emails or API keys in skill files).
- Run `node scripts/scholarly_search.mjs doctor` to inspect runtime tools (`Node.js`, `pdftotext`) and live endpoint health.
- Keep default `--limit` modest (`5–10` per source) and use `--timeout <ms>` (default `15000`) when endpoints respond slowly.

## 2. Deterministic Commands & Citation Export

1. **Discovery (`search`):** Run `scholarly_search.mjs search` across open global and Indonesian sources (`openalex,crossref,doaj,garuda,arxiv,europepmc,pubmed,semanticscholar,biorxiv`) with `--country ID`, automatic DOI deduplication, and `--sort relevance|citations|recent`.
2. **DOI Audit (`verify`):** Run `scholarly_search.mjs verify --doi "<doi>"` against Crossref + OpenAlex.
3. **Citation Chaining (`citations`):** Run `scholarly_search.mjs citations --doi "<doi>" --direction both|cited-by|references` to find newer citing papers and foundational referenced works via OpenAlex.
4. **Open-Access Full-Text (`fetch`):** Run `scholarly_search.mjs fetch --doi "<doi>"` (or `--pmcid` / `--arxiv`, optionally with `--with-pdf` and `--section <name>`) to retrieve full-text XML/HTML/PDF (`FULL_TEXT_XML` / `FULL_TEXT_HTML` / `FULL_TEXT_PDF`) or verified abstract fallback (`ABSTRACT_ONLY`).
5. **BibTeX / RIS / APA Export:** Use `--format bibtex` (unique citekey deduplication), `--format ris`, or `--format apa` (APA 7th reference strings).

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
