# Installation & Verification

[Back to README](../README.md) · [English](#english) | [Bahasa Indonesia](#bahasa-indonesia)

---

## English

### 1. Agent Skills (`npx skills add`)
Install for Claude Code, Codex CLI, Cursor, Google Antigravity, Gemini CLI, GitHub Copilot, Windsurf, OpenCode, Cline, or Roo Code (verified to discover 1 root skill `achlysia` via `--list`):

```bash
npx skills add SamuelEdowardo/achlysia --all -g
```

Live Scholar, Lens, and Scout script execution requires a local shell or MCP client (`Node.js 18+`). Skill-only hosts without shell or MCP access run only the text instructions.

### 2. Claude Code / Claude Desktop Plugin Marketplace (GitHub Link)
Install directly from GitHub using `.claude-plugin/marketplace.json` and `.claude-plugin/plugin.json` (bundles root `SKILL.md` and the local `stdio` MCP server):

```text
/plugin marketplace add SamuelEdowardo/achlysia
/plugin install achlysia@achlysia-marketplace
```

### 3. Claude Desktop One-Click Extension (`.mcpb`)
Download `achlysia-v1.1.0.mcpb` from [GitHub Releases](https://github.com/SamuelEdowardo/achlysia/releases) and open it with Claude Desktop. It launches `scripts/mcp_server.mjs` using Claude Desktop's built-in Node.js runtime (`manifest.json`, zero npm dependencies). To build and validate a `.mcpb` locally without committing binaries to git:

```bash
npm run pack:mcpb:validate
npm run pack:mcpb
# or using the official MCPB CLI:
npx @anthropic-ai/mcpb validate manifest.json && npx @anthropic-ai/mcpb pack . achlysia-v1.1.0.mcpb
```

### 4. Claude Web & Chat-Only Hosts (Manual ZIP / Prompt Adapters)
Upload a ZIP of this repository, [`adapters/SYSTEM_PROMPT.md`](../adapters/SYSTEM_PROMPT.md) (`<= 25,000` bytes), or [`adapters/SYSTEM_PROMPT_COMPACT.md`](../adapters/SYSTEM_PROMPT_COMPACT.md) (`<= 3,500` chars) to Claude Web Projects, ChatGPT Projects, or NotebookLM.

**Honest sandbox limit:** Script execution (`scholarly_search.mjs`, `pdf_extract.mjs`) and live academic API network requests are **not verified** inside the Claude web sandbox; local MCP (Claude Desktop `.mcpb`, Claude Code marketplace, or manual MCP config) is the full-capability path.

### 5. Manual Local MCP Server & Environment Verification
Start the local `stdio` JSON-RPC 2.0 MCP server with `npm start` (or `node scripts/mcp_server.mjs`, `Node.js >=18`, NDJSON and `Content-Length` framing, clean stdin EOF exit). It supports both **modern MCP** (`2026-07-28`: `server/discover` and stateless per-request `_meta`) and **legacy MCP** (`2025-11-25`, `2025-06-18`, `2025-03-26`, `2024-11-05` `initialize` handshake), plus stateless operational requests (see [`examples/mcp_config.example.json`](../examples/mcp_config.example.json)):

```json
{
  "mcpServers": {
    "achlysia": {
      "command": "node",
      "args": ["/ABS/PATH/TO/achlysia/scripts/mcp_server.mjs"],
      "env": {
        "ACHLYSIA_MAILTO": "optional-polite-pool@example.com"
      }
    }
  }
}
```

Verify the local workspace:

```bash
npm run doctor -- --offline
npm run adapters:check
npm test
```

Run `npm run doctor` without `--offline` to check live HTTPS reachability (`OpenAlex`, `Crossref`, `DOAJ`, `GARUDA`) alongside local prerequisites. `doctor` exits `0` when healthy or in usable `degraded` mode (optional `pdftotext` absent, Lens falling back to `pure-js-zlib` with explicit warning), exits `1` on CLI usage/runtime errors (note: Windows PowerShell `-Command` without `exit $LASTEXITCODE` also collapses any non-zero exit like `2` into `1`), and exits `2` on hard failures (missing required files/modules/adapters/scripts, version mismatch, Node `< 18`, invalid `mcp_config`, or failed live probes).

---

## Bahasa Indonesia

### 1. Agent Skills (`npx skills add`)
Pasang ke Claude Code, Codex CLI, Cursor, Google Antigravity, Gemini CLI, GitHub Copilot, Windsurf, OpenCode, Cline, atau Roo Code (terverifikasi menemukan tepat 1 skill `achlysia` di root lewat `--list`):

```bash
npx skills add SamuelEdowardo/achlysia --all -g
```

Eksekusi skrip Scholar, Lens, dan Scout memerlukan shell lokal atau klien MCP (`Node.js 18+`); host tanpa shell atau akses MCP hanya menjalankan instruksi teksnya.

### 2. Claude Code / Claude Desktop Plugin Marketplace (Tautan GitHub)
Instal langsung dari link GitHub repo ini memakai `.claude-plugin/marketplace.json` dan `.claude-plugin/plugin.json` (membundel `SKILL.md` root dan server MCP `stdio` lokal):

```text
/plugin marketplace add SamuelEdowardo/achlysia
/plugin install achlysia@achlysia-marketplace
```

### 3. Ekstensi Sekali Klik Claude Desktop (`.mcpb`)
Unduh `achlysia-v1.1.0.mcpb` dari [GitHub Releases](https://github.com/SamuelEdowardo/achlysia/releases) lalu buka di Claude Desktop untuk langsung menjalankan `scripts/mcp_server.mjs` memakai runtime Node.js bawaan Claude Desktop (`manifest.json`, nol dependensi npm). Untuk memvalidasi dan mem-pack `.mcpb` secara lokal tanpa meng-commit biner ke git:

```bash
npm run pack:mcpb:validate
npm run pack:mcpb
# atau memakai CLI resmi MCPB:
npx @anthropic-ai/mcpb validate manifest.json && npx @anthropic-ai/mcpb pack . achlysia-v1.1.0.mcpb
```

### 4. Claude Web & Host Chat-Only (ZIP Manual / Adapter Prompt)
Unggah ZIP repo ini, [`adapters/SYSTEM_PROMPT.md`](../adapters/SYSTEM_PROMPT.md) (`<= 25.000` byte), atau [`adapters/SYSTEM_PROMPT_COMPACT.md`](../adapters/SYSTEM_PROMPT_COMPACT.md) (`<= 3.500` karakter) ke Claude Web Projects, ChatGPT Projects, atau NotebookLM.

**Batas jujur sandbox:** Eksekusi skrip (`scholarly_search.mjs`, `pdf_extract.mjs`) dan panggilan jaringan langsung ke API akademik **belum terverifikasi** di sandbox Claude web; jalur MCP lokal (Claude Desktop `.mcpb`, marketplace Claude Code, atau konfigurasi MCP manual) adalah jalur dengan kemampuan penuh.

### 5. Server MCP Lokal Manual & Verifikasi Lingkungan
Jalankan server MCP `stdio` JSON-RPC 2.0 lokal dengan `npm start` (atau `node scripts/mcp_server.mjs`, `Node.js >=18`, framing NDJSON dan `Content-Length`, keluar bersih saat stdin EOF). Server mendukung **MCP modern** (`2026-07-28`: `server/discover` dan metadata per-request `_meta` stateless) maupun **MCP legacy** (`2025-11-25`, `2025-06-18`, `2025-03-26`, `2024-11-05` handshake `initialize`), serta permintaan operasional stateless (contoh konfigurasi di [`examples/mcp_config.example.json`](../examples/mcp_config.example.json)):

```json
{
  "mcpServers": {
    "achlysia": {
      "command": "node",
      "args": ["/ABS/PATH/TO/achlysia/scripts/mcp_server.mjs"],
      "env": {
        "ACHLYSIA_MAILTO": "optional-polite-pool@example.com"
      }
    }
  }
}
```

Verifikasi instalasi lokal:

```bash
npm run doctor -- --offline
npm run adapters:check
npm test
```

Jalankan `npm run doctor` tanpa `--offline` untuk mengecek keterjangkauan HTTPS langsung (`OpenAlex`, `Crossref`, `DOAJ`, `GARUDA`) sekaligus prasyarat lokal. `doctor` keluar `0` bila sehat atau dalam mode `degraded` yang masih dapat dipakai (`pdftotext` opsional tidak ada, Lens fallback ke `pure-js-zlib` dengan peringatan eksplisit), keluar `1` untuk error sintaks/runtime CLI (catatan: PowerShell `-Command` di Windows tanpa `exit $LASTEXITCODE` juga meratakan exit non-zero seperti `2` menjadi `1`), dan keluar `2` bila gagal keras (file/modul/adapter/skrip wajib hilang, versi tidak cocok, Node `< 18`, `mcp_config` rusak, atau probe live gagal).
