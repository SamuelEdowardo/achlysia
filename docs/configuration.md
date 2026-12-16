# Optional Configuration & Environment Variables

[Back to README](../README.md) · [English](#english) | [Bahasa Indonesia](#bahasa-indonesia)

---

## English

Achlysia runs cleanly with zero environment variables configured. Set optional variables below only when adding API keys, extra local skill folders, or trusted-document resource overrides (see [`PRIVACY.md`](../PRIVACY.md) and [`references/resource-limits.md`](../references/resource-limits.md)):

| Variable | Effect |
|---|---|
| `ACHLYSIA_MAILTO` | Sent in HTTP `User-Agent` and OpenAlex polite pool requests |
| `OPENALEX_API_KEY` | Optional OpenAlex API key |
| `S2_API_KEY` | Optional Semantic Scholar API key (`SEMANTIC_SCHOLAR_API_KEY` also supported) |
| `SERPAPI_API_KEY` | Enables `googlescholar` queries via SerpAPI |
| `ACHLYSIA_SKILL_DIRS` | Extra delimited skill root paths scanned by `skill_router.mjs` |
| `ACHLYSIA_MAX_PDF_BYTES`, `ACHLYSIA_MAX_PDF_INFLATE_BYTES`, ... | Optional trusted-document resource overrides (increases RAM/OOM risk on untrusted files; see [`references/resource-limits.md`](../references/resource-limits.md)) |

---

## Bahasa Indonesia

Achlysia berjalan langsung tanpa variabel lingkungan apa pun. Tambahkan variabel opsional berikut hanya bila Anda membutuhkan kunci API tambahan, direktori skill lokal ekstra, atau penyesuaian batas dokumen tepercaya (lihat rinciannya di [`PRIVACY.md`](../PRIVACY.md) dan [`references/resource-limits.md`](../references/resource-limits.md)):

| Variabel | Fungsi |
|---|---|
| `ACHLYSIA_MAILTO` | Dikirim di header `User-Agent` dan polite pool OpenAlex |
| `OPENALEX_API_KEY` | Kunci API OpenAlex opsional |
| `S2_API_KEY` | Kunci API Semantic Scholar opsional (`SEMANTIC_SCHOLAR_API_KEY` juga didukung) |
| `SERPAPI_API_KEY` | Mengaktifkan kueri `googlescholar` via SerpAPI |
| `ACHLYSIA_SKILL_DIRS` | Direktori skill tambahan untuk pemindaian `skill_router.mjs` |
| `ACHLYSIA_MAX_PDF_BYTES`, `ACHLYSIA_MAX_PDF_INFLATE_BYTES`, ... | Override batas sumber daya untuk dokumen tepercaya (berisiko menaikkan pemakaian RAM/OOM pada input tak tepercaya; lihat [`references/resource-limits.md`](../references/resource-limits.md)) |
