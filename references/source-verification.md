# Scholarly Source Verification & API Protocol

Use this reference inside **Achlysia Scholar** to query public academic APIs deterministically and prevent citation hallucinations.

## 1. Supported Public APIs (No Paid API Keys Required)

`scripts/scholarly_search.mjs` queries these open scholarly endpoints directly using Node.js native `fetch`:

| Source | Endpoint | Best Used For | Key Integrity Fields |
|---|---|---|---|
| **OpenAlex** | `https://api.openalex.org/works` | Broad multi-disciplinary search, citation counts, OA PDF links (`best_oa_location`), retraction flags (`is_retracted`) | `doi`, `title`, `publication_year`, `authorships`, `primary_location`, `abstract_inverted_index`, `type` |
| **Crossref** | `https://api.crossref.org/works` | Authoritative DOI resolution/verification, publisher metadata, journal/proceeding classification, retraction/update notices | `DOI`, `title`, `author`, `container-title`, `published`, `type`, `update-to`, `URL` |
| **arXiv** | `https://export.arxiv.org/api/query` | CS, AI/ML, physics, math preprints with full abstracts and direct PDF links | `id` (`arXiv:...`), `title`, `author`, `published`, `summary`, `link[title=pdf]` |
| **Europe PMC** | `https://www.ebi.ac.uk/europepmc/webservices/rest/search` | Life sciences, medicine, open-access full-text availability (`isOpenAccess`, `pmcid`, `doi`) | `doi`, `pmid`, `pmcid`, `title`, `authorString`, `pubYear`, `journalTitle`, `abstractText` |

### Polite-Pool & Rate-Limit Etiquette
- Optionally set `ACHLYSIA_MAILTO` in the environment so `scholarly_search.mjs` passes a polite contact email to OpenAlex (`mailto=`) and Crossref `User-Agent` headers (never hardcode personal emails or API keys in skill files).
- Keep default `--limit` modest (`5–10` per source) and avoid hammering endpoints in tight loops.

## 2. Deterministic Verification Workflow

1. **Discovery (`search`):** Run `scholarly_search.mjs search` across relevant sources (`openalex,arxiv,europepmc` or `crossref`).
2. **DOI Audit (`verify`):** When checking a user-provided citation, reference list, or suspicious DOI, run `scholarly_search.mjs verify --doi "<doi>"` against Crossref + OpenAlex.
3. **Cross-Check Rules:**
   - Compare **exact title**, **first author**, **publication year**, and **venue** against the API payload.
   - If the DOI resolves to a completely different paper or `404`, mark it **`UNVERIFIED / INVALID DOI`** immediately.
   - Check `is_retracted` (OpenAlex) and `update-to` / `relation` (Crossref) for retractions or corrections.

## 3. Publication Type Classification

Map source types carefully instead of calling every paper a "journal article":
- **Peer-Reviewed Journal Article:** `article` / `journal-article` in a recognized journal venue.
- **Conference Proceeding:** `proceedings-article` / `conference-paper`.
- **Preprint (Not Peer-Reviewed):** `arXiv`, `bioRxiv`, `medRxiv`, or `type: preprint` / `posted-content`. Always warn when core evidence relies solely on unreviewed preprints.
- **Review / Meta-Analysis:** Secondary synthesis study; do not double-count primary studies contained inside it alongside the review itself without noting overlap.

## 4. Verification Status Tags

| Status | Meaning | Allowed in Final Verified Table? |
|---|---|---|
| `VERIFIED_API` | Confirmed via OpenAlex, Crossref, or Europe PMC metadata in this session | Yes |
| `VERIFIED_PREPRINT` | Confirmed via arXiv / preprint metadata in this session (note non-peer-reviewed status) | Yes (labeled Preprint) |
| `PARTIAL_ABSTRACT_ONLY` | Confirmed paper exists, but full text was not retrieved/read | Yes (scope limited to abstract) |
| `UNVERIFIED` | Could not be confirmed by API or blocked by offline/sandbox restrictions | **No** — exclude or display separate warning |

## 5. Offline / Network-Restricted Mode

If `scholarly_search.mjs` reports network errors (e.g., sandbox blocking outbound DNS/HTTPS):
- **Do NOT fall back to reciting DOIs or references from model memory.**
- State clearly which API calls failed and why.
- Offer to either rerun with network permission granted or analyze papers/DOIs pasted directly by the user.
