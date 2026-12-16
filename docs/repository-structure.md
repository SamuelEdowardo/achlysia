# Repository Structure

[Back to README](../README.md) · [English](#english) | [Bahasa Indonesia](#bahasa-indonesia)

---

## English

```text
achlysia/
├── SKILL.md                          # Master orchestrator (<= 5,000 chars, v1.1.0)
├── package.json                      # Metadata, npm scripts, and CLI entry points
├── manifest.json                     # MCPB v0.3 desktop extension manifest for Claude Desktop
├── PRIVACY.md                        # Local & outbound data-flow privacy policy
├── .mcpbignore                       # Exclusions when packing .mcpb bundle
├── .claude-plugin/                   # Claude Code / Desktop marketplace & plugin manifests
│   ├── plugin.json
│   └── marketplace.json
├── scripts/
│   ├── skill_router.mjs              # Scout router for 7 modules & host SKILL.md metadata
│   ├── scholarly_search.mjs          # Search, DOI/retraction verify, citations, OA fetch, doctor
│   ├── pdf_inspect.mjs               # Pre-read PDF stat cap, header, encryption & page inspector
│   ├── pdf_extract.mjs               # Bounded Poppler pdftotext + pure-Node zlib/CMap extractor
│   ├── mcp_server.mjs                # Stdio JSON-RPC 2.0 server (8 tools, 16 resources, 8 prompts)
│   ├── resource_limits.mjs           # Shared resource budget matrix & W011 untrusted markers
│   ├── build_adapters.mjs            # Adapter generator and --check/--version/--help validator
│   └── pack_mcpb.mjs                 # Reproducible zero-dep .mcpb validator and packager
├── adapters/                         # AGENTS.md, CLAUDE.md, achlysia.mdc, SYSTEM_PROMPT*.md
├── references/                       # On-demand 7 module playbooks, rubrics & resource-limits.md
├── docs/                             # Bilingual guides (install, CLI, sources, security, config) & demo GIF
│   └── assets/
│       └── achlysia-demo.gif         # 1080x608 9.6s live CLI recording
├── examples/                         # MCP example config and workflow templates
├── benchmark/                        # Fixed benchmark prompt, v1.0.5 through v1.1.0 reports, raw JSON & scripts
├── evals/
│   └── trigger-and-integrity-evals.json
├── tests/                            # Unit, mocked HTTP, MCP, PDF, router, fuzz & spec tests
└── .github/workflows/ci.yml          # Ubuntu (apt poppler-utils) & Windows (pure-js fallback) Node 20/22/24
```

---

## Bahasa Indonesia

```text
achlysia/
├── SKILL.md                          # Orkestrator utama (<= 5.000 karakter, v1.1.0)
├── package.json                      # Metadata, skrip npm, dan entrypoint CLI
├── manifest.json                     # Manifest ekstensi desktop MCPB v0.3 untuk Claude Desktop
├── PRIVACY.md                        # Kebijakan aliran data lokal & panggilan API eksternal
├── .mcpbignore                       # Daftar pengecualian saat membuat paket .mcpb
├── .claude-plugin/                   # Manifest marketplace & plugin Claude Code / Desktop
│   ├── plugin.json
│   └── marketplace.json
├── scripts/
│   ├── skill_router.mjs              # Router Scout untuk 7 modul & metadata SKILL.md host
│   ├── scholarly_search.mjs          # Pencarian, verifikasi DOI/retraksi, sitasi, OA fetch, doctor
│   ├── pdf_inspect.mjs               # Cek batas ukuran PDF via stat, header, enkripsi & halaman
│   ├── pdf_extract.mjs               # Ekstraktor PDF bounded Poppler pdftotext + fallback pure-JS
│   ├── mcp_server.mjs                # Server MCP stdio JSON-RPC 2.0 (8 tool, 16 resource, 8 prompt)
│   ├── resource_limits.mjs           # Matriks batas sumber daya & penanda data tak tepercaya W011
│   ├── build_adapters.mjs            # Generator adapter dan validator --check/--version/--help
│   └── pack_mcpb.mjs                 # Validator dan packager .mcpb zero-dependency
├── adapters/                         # AGENTS.md, CLAUDE.md, achlysia.mdc, SYSTEM_PROMPT*.md
├── references/                       # Playbook 7 modul, rubrik & resource-limits.md
├── docs/                             # Panduan dwibahasa lengkap & aset demo GIF
│   └── assets/
│       └── achlysia-demo.gif         # Rekaman CLI asli 1080x608 berdurasi 9,6 detik
├── examples/                         # Contoh konfigurasi MCP dan templat alur kerja
├── benchmark/                        # Prompt benchmark tetap, laporan v1.0.5 s/d v1.1.0, raw JSON & skrip
├── evals/
│   └── trigger-and-integrity-evals.json
├── tests/                            # Pengujian unit, mock HTTP, MCP, PDF, router, fuzz & spesifikasi
└── .github/workflows/ci.yml          # CI Ubuntu (apt poppler-utils) & Windows (fallback pure-js) Node 20/22/24
```
