# Academic Sources

[Back to README](../README.md) · [English](#english) | [Bahasa Indonesia](#bahasa-indonesia)

---

## English

| Source flag | Endpoint / Portal | Capabilities | Access |
|---|---|---|---|
| `openalex` | `api.openalex.org/works` | Global & Indonesian (`--country ID`) works, citations, OA PDFs, `is_retracted` | Key-free (`OPENALEX_API_KEY`, `ACHLYSIA_MAILTO` optional) |
| `crossref` | `api.crossref.org/works` | Authoritative DOI resolution, publisher metadata, `updated-by` retractions & notices | Key-free |
| `doaj` | `doaj.org/api/search/articles` | Open-access peer-reviewed journals globally & Indonesia (`--country ID`) | Key-free (retraction status `"tidak diketahui"`) |
| `garuda` | `garuda.kemdiktisaintek.go.id` | Indonesian ministry portal: titles, authors, venues, DOIs, abstracts, PDF links | Key-free HTML parser (retraction `"tidak diketahui"`) |
| `arxiv`, `europepmc`, `pubmed`, `biorxiv` | Official REST / XML APIs | Preprints, life sciences, clinical studies (`fullTextXML`), PubMed `PublicationType` retractions | Key-free (`arxiv`/`europepmc`/`biorxiv` retraction `"tidak diketahui"`) |
| `semanticscholar` | `api.semanticscholar.org/graph/v1` | CS/AI papers, citation counts, OA PDF links | Key-free (`S2_API_KEY` optional; retraction `"tidak diketahui"`) |
| `googlescholar` | `serpapi.com/search.json` | Google Scholar via official SerpAPI when keyed, else manual link | Optional BYOK (`SERPAPI_API_KEY`; retraction `"tidak diketahui"`) |

**SINTA Policy:** SINTA (`sinta.kemdiktisaintek.go.id`) blocks automated HTTP clients with `403 Forbidden` and provides no open article search API. Achlysia never bypasses WAFs or CAPTCHAs; route Indonesian discovery via `--sources garuda,doaj,openalex --country ID`.

---

## Bahasa Indonesia

| Flag sumber | Endpoint / Portal | Kemampuan | Akses |
|---|---|---|---|
| `openalex` | `api.openalex.org/works` | Publikasi global & Indonesia (`--country ID`), pelacakan sitasi, PDF OA, `is_retracted` | Tanpa kunci (`OPENALEX_API_KEY`, `ACHLYSIA_MAILTO` opsional) |
| `crossref` | `api.crossref.org/works` | Resolusi DOI resmi, metadata penerbit, status retraksi & catatan editorial `updated-by` | Tanpa kunci |
| `doaj` | `doaj.org/api/search/articles` | Jurnal peer-reviewed open-access global & Indonesia (`--country ID`) | Tanpa kunci (status retraksi `"tidak diketahui"`) |
| `garuda` | `garuda.kemdiktisaintek.go.id` | Portal kementerian Indonesia: judul, penulis, jurnal, DOI, abstrak, tautan PDF | Parser HTML tanpa kunci (retraksi `"tidak diketahui"`) |
| `arxiv`, `europepmc`, `pubmed`, `biorxiv` | REST / XML API Resmi | Preprint, ilmu hayati, studi klinis (`fullTextXML`), retraksi `PublicationType` PubMed | Tanpa kunci (retraksi `arxiv`/`europepmc`/`biorxiv` `"tidak diketahui"`) |
| `semanticscholar` | `api.semanticscholar.org/graph/v1` | Paper CS/AI, jumlah sitasi, tautan PDF open-access | Tanpa kunci (`S2_API_KEY` opsional; retraksi `"tidak diketahui"`) |
| `googlescholar` | `serpapi.com/search.json` | Google Scholar via SerpAPI resmi jika ber-API-key, atau tautan pencarian manual | BYOK opsional (`SERPAPI_API_KEY`; retraksi `"tidak diketahui"`) |

**Kebijakan SINTA:** SINTA (`sinta.kemdiktisaintek.go.id`) memblokir klien HTTP otomatis (`403 Forbidden`) dan tidak menyediakan API pencarian artikel terbuka. Achlysia tidak pernah mem-bypass WAF atau CAPTCHA; pencarian jurnal Indonesia diarahkan lewat `--sources garuda,doaj,openalex --country ID`.
