# Resource Budget Matrix & Resilience Boundaries

On-demand reference for **Achlysia Lens**, **Scholar**, and the **MCP Server** (`scripts/resource_limits.mjs`). Never guess numeric limits; read this table or `DEFAULT_RESOURCE_LIMITS`.

## 1. Corpus Baseline (Data Basis)

- **Tracked binary test fixture:** [`tests/fixtures/sample-10page-paper.pdf`](../tests/fixtures/sample-10page-paper.pdf) = `4,562` bytes (10 pages, all non-image streams compressed cleanly under `10 KiB`).
- **Largest benchmark reference paper (10-page JoGTC PDF):** `1,007,619` bytes (~`0.96 MiB`), `43,447` extracted characters (~`42 KiB` plain text).
- **Margins:** Caps sit `15x` to `25x` above the 10-page JoGTC reference paper to accommodate full multi-chapter theses (*skripsi/tesis*), while aborting gzip/`FlateDecode` bombs (such as a `~65 KB` PDF stream inflating to `64 MiB`) and unannounced multi-hundred-megabyte HTTP payloads before heap exhaustion.

## 2. Budget Matrix (`scripts/resource_limits.mjs`)

| Resource / Surface | Constant | Default Cap | Exceeded Behavior | Override (Trusted Giant Inputs Only) |
|---|---|---|---|---|
| **Local PDF file size** (`stat` before `readFile`) | `maxLocalPdfBytes` | `26,214,400` bytes (`25 MiB`) | Rejects before reading file: `ERR_PDF_FILE_TOO_LARGE` + Indonesian remediation guidance | `ACHLYSIA_MAX_PDF_BYTES` or `--max-pdf-bytes <bytes>` |
| **Per-stream `FlateDecode` inflate** (`zlib.inflateSync` `maxOutputLength`) | `maxPdfStreamInflatedBytes` | `4,194,304` bytes (`4 MiB`) | Skips stream (`skippedStreams++`, reason `stream_output_limit`); never crashes/OOMs | `ACHLYSIA_MAX_PDF_STREAM_BYTES` |
| **Cumulative PDF inflate per file** | `maxPdfTotalInflatedBytes` | `16,777,216` bytes (`16 MiB`) | Stops decompressing further streams (`total_inflate_limit`); skips cleanly | `ACHLYSIA_MAX_PDF_INFLATE_BYTES` or `--max-inflate-bytes <bytes>` |
| **Streams inspected/inflated per PDF** | `maxPdfStreams` | `2,000` streams | Stops scanning extra streams (`stream_count_limit`) | `ACHLYSIA_MAX_PDF_STREAMS` |
| **Compression ratio cap** (enforced when inflated `>` `65,536` bytes / `64 KiB`) | `maxPdfCompressionRatio` | `100` (`100:1`) | Skips anomalous stream (`compression_ratio_limit`) | `ACHLYSIA_MAX_PDF_COMPRESSION_RATIO` |
| **Poppler `pdftotext` execution timeout** | `pdftotextTimeoutMs` (`probe`: `pdftotextProbeTimeoutMs`) | `15,000` ms (`5,000` ms for `doctor -v`) | Subprocess aborted after timeout; falls back to `pure-js-zlib` cleanly (protects Linux/user Poppler installs) | `ACHLYSIA_PDFTOTEXT_TIMEOUT_MS` |
| **Poppler `pdftotext` stdout buffer** | `maxPdftotextOutputBytes` | `10,485,760` bytes (`10 MiB`) | Subprocess stops on huge layout output; falls back cleanly | N/A |
| **Streamed JSON API body** (`fetchJson`) | `maxApiJsonBytes` | `8,388,608` bytes (`8 MiB`) | Cancels stream mid-flight (`ERR_RESPONSE_TOO_LARGE`) without buffering full body or trusting `Content-Length` | `ACHLYSIA_MAX_API_BODY_BYTES` |
| **Streamed XML/HTML text body** (`fetchText`) | `maxApiTextBytes` | `10,485,760` bytes (`10 MiB`) | Cancels stream mid-flight (`ERR_RESPONSE_TOO_LARGE`) before full text decode | `ACHLYSIA_MAX_API_BODY_BYTES` |
| **Streamed OA PDF download** (`fetchPdfBuffer` / `MAX_OA_PDF_BYTES`) | `maxOaPdfBytes` | `15,728,640` bytes (`15 MiB`) | Rejects header or cancels `ReadableStream` mid-flight (`ERR_RESPONSE_TOO_LARGE`) | `ACHLYSIA_MAX_OA_PDF_BYTES` |
| **MCP stdio buffer & frame size** | `maxMcpMessageBytes` | `10,485,760` bytes (`10 MiB`) | Emits JSON-RPC `-32600` error and discards oversized frame/buffer without killing server | `ACHLYSIA_MAX_MCP_MESSAGE_BYTES` |
| **Host `SKILL.md` frontmatter read** | `FRONTMATTER_MAX_BYTES` | `65,536` bytes (`64 KiB`) in `4,096`-byte chunks | Stops reading and skips unclosed/oversized host skill with warning | N/A |

## 3. Override Risk Warning & Honest Scope Limits

- **ID / EN Risk Warning:** Raising `ACHLYSIA_MAX_PDF_BYTES`, `ACHLYSIA_MAX_PDF_STREAM_BYTES`, `ACHLYSIA_MAX_PDF_INFLATE_BYTES`, `ACHLYSIA_MAX_OA_PDF_BYTES`, `ACHLYSIA_MAX_API_BODY_BYTES`, or `ACHLYSIA_MAX_MCP_MESSAGE_BYTES` increases peak Node.js RSS proportionally and increases V8 heap/OOM risk if used on untrusted inputs. Only override defaults for specific trusted documents, or split large documents by `--pages` / `--section`.
- **Honest Limitations:** Resource budgets are **mitigations**, not mathematical proof against every possible resource-exhaustion vector (e.g., pathological fonts inside external Poppler binaries when Poppler is user-installed, or multiple concurrent host tool calls multiplied across workers). Deterministic zero-dependency fuzzing (`tests/fuzz_harness.test.mjs`) verifies bounded no-throw behavior across mutated inputs within fixed CI time/memory budgets.
