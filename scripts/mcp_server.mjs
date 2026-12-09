#!/usr/bin/env node
/**
 * Achlysia MCP Server v2.2.0 — Zero-Dependency Stdio JSON-RPC 2.0 Server.
 * Exposes Achlysia Scholar & Lens deterministic tools (including Open-Access full-text XML/HTML/PDF retrieval),
 * reference docs as MCP Resources, and 7 module prompts to any MCP client.
 */

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import { extractPdfText } from "./pdf_extract.mjs";
import { inspectPdf } from "./pdf_inspect.mjs";
import {
  fetchOaText,
  formatPayload,
  searchPapers,
  traceCitations,
  verifyDoi,
} from "./scholarly_search.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SERVER_VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).version;
const SERVER_INFO = { name: "achlysia-mcp", version: SERVER_VERSION };
const DEFAULT_PROTOCOL_VERSION = "2025-03-26";

export const TOOLS = [
  {
    name: "achlysia_search_papers",
    description:
      "Search open scholarly databases (OpenAlex, Crossref, arXiv, Europe PMC, PubMed, Semantic Scholar, bioRxiv) with automatic DOI deduplication and return verified metadata or BibTeX/RIS.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search keywords or Boolean query." },
        sources: {
          type: "array",
          items: {
            type: "string",
            enum: [
              "openalex",
              "crossref",
              "arxiv",
              "europepmc",
              "pubmed",
              "semanticscholar",
              "biorxiv",
            ],
          },
          description: "Databases to query (default: ['openalex', 'arxiv']).",
        },
        limit: { type: "integer", minimum: 1, maximum: 25, description: "Max results per source." },
        yearFrom: { type: "integer", description: "Minimum publication year." },
        yearTo: { type: "integer", description: "Maximum publication year." },
        oaOnly: { type: "boolean", description: "Filter Open Access works where supported." },
        dedupe: { type: "boolean", description: "Merge cross-source duplicates (default: true)." },
        sort: {
          type: "string",
          enum: ["relevance", "citations", "recent"],
          description: "Result sort mode.",
        },
        format: {
          type: "string",
          enum: ["json", "markdown", "bibtex", "ris"],
          description: "Output formatting (default: markdown).",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "achlysia_verify_doi",
    description:
      "Deterministically verify a DOI against Crossref and OpenAlex, including retraction status and OA PDF URL.",
    inputSchema: {
      type: "object",
      properties: {
        doi: { type: "string", description: "DOI string or https://doi.org/... URL." },
        format: {
          type: "string",
          enum: ["json", "markdown", "bibtex", "ris"],
          description: "Output formatting (default: json).",
        },
      },
      required: ["doi"],
    },
  },
  {
    name: "achlysia_citation_chain",
    description:
      "Trace forward (cited-by) and backward (referenced) papers from a seed DOI via OpenAlex.",
    inputSchema: {
      type: "object",
      properties: {
        doi: { type: "string", description: "Seed DOI to trace." },
        direction: {
          type: "string",
          enum: ["both", "cited-by", "references"],
          description: "Citation trace direction (default: both).",
        },
        limit: { type: "integer", minimum: 1, maximum: 25, description: "Max items per direction." },
        format: {
          type: "string",
          enum: ["json", "markdown", "bibtex", "ris"],
          description: "Output formatting (default: markdown).",
        },
      },
      required: ["doi"],
    },
  },
  {
    name: "achlysia_fetch_oa_text",
    description:
      "Retrieve open-access full text from Europe PMC XML, arXiv HTML, or optional OA PDF fallback (withPdf: true) to bridge Scholar and Lens.",
    inputSchema: {
      type: "object",
      properties: {
        doi: { type: "string", description: "DOI to resolve via OpenAlex/Europe PMC/arXiv." },
        pmcid: { type: "string", description: "Europe PMC ID (e.g. 'PMC8247123')." },
        arxivId: { type: "string", description: "arXiv ID (e.g. '2305.06983')." },
        withPdf: {
          type: "boolean",
          description: "Download & extract OA PDF as fallback when XML/HTML is unavailable (default: false).",
        },
        maxChars: { type: "integer", minimum: 500, maximum: 200000, description: "Max characters." },
        format: {
          type: "string",
          enum: ["json", "markdown", "text"],
          description: "Output formatting (default: markdown).",
        },
      },
    },
  },
  {
    name: "achlysia_inspect_pdf",
    description:
      "Inspect a local PDF file for valid signature, encryption, estimated page count, and selectable text likelihood.",
    inputSchema: {
      type: "object",
      properties: {
        filePath: { type: "string", description: "Path to the local PDF file." },
      },
      required: ["filePath"],
    },
  },
  {
    name: "achlysia_extract_pdf",
    description:
      "Extract readable text from a local PDF via pdftotext or built-in Node.js zlib fallback, with honest readability checking.",
    inputSchema: {
      type: "object",
      properties: {
        filePath: { type: "string", description: "Path to the local PDF file." },
        pages: { type: "string", description: "Optional page/stream range (e.g. '1-5')." },
        maxChars: { type: "integer", minimum: 500, maximum: 200000, description: "Max characters returned." },
        format: { type: "string", enum: ["json", "text"], description: "Output format (default: json)." },
      },
      required: ["filePath"],
    },
  },
];

const MODULE_PROMPTS = [
  { name: "achlysia_orchestrator", file: "SKILL.md", description: "Full Achlysia 6-module orchestrator contract." },
  { name: "achlysia_forge", file: "references/modules/forge.md", description: "Technology brainstorming, budget discovery & feasibility scorecard." },
  { name: "achlysia_scholar", file: "references/modules/scholar.md", description: "Verified academic search, DOI lookup & citation chaining." },
  { name: "achlysia_lens", file: "references/modules/lens.md", description: "Multi-disciplinary paper analysis & research gap mapping." },
  { name: "achlysia_argus", file: "references/modules/argus.md", description: "Steelmanning, fallacy detection, pre-mortem & critical reasoning." },
  { name: "achlysia_enchant", file: "references/modules/enchant.md", description: "5-axis draft refinement and structural elevation." },
  { name: "achlysia_paraphrasing", file: "references/modules/paraphrasing.md", description: "Academic paraphrasing, citation lock & anti-AI naturalization." },
];

export const RESOURCES = [
  { uri: "achlysia://SKILL.md", file: "SKILL.md", name: "Achlysia Master Orchestrator", mimeType: "text/markdown" },
  { uri: "achlysia://references/budget-and-scoring.md", file: "references/budget-and-scoring.md", name: "Forge Budget & Dynamic Weighting Rubric", mimeType: "text/markdown" },
  { uri: "achlysia://references/source-verification.md", file: "references/source-verification.md", name: "Scholar API & Verification Taxonomy", mimeType: "text/markdown" },
  { uri: "achlysia://references/reasoning-frameworks.md", file: "references/reasoning-frameworks.md", name: "Argus Critical Reasoning & Bias Frameworks", mimeType: "text/markdown" },
  { uri: "achlysia://references/writing-standards.md", file: "references/writing-standards.md", name: "Enchant & Paraphrasing Writing Standards", mimeType: "text/markdown" },
  { uri: "achlysia://references/modules/forge.md", file: "references/modules/forge.md", name: "Module 01: Forge", mimeType: "text/markdown" },
  { uri: "achlysia://references/modules/scholar.md", file: "references/modules/scholar.md", name: "Module 02: Scholar", mimeType: "text/markdown" },
  { uri: "achlysia://references/modules/lens.md", file: "references/modules/lens.md", name: "Module 03: Lens", mimeType: "text/markdown" },
  { uri: "achlysia://references/modules/argus.md", file: "references/modules/argus.md", name: "Module 04: Argus", mimeType: "text/markdown" },
  { uri: "achlysia://references/modules/enchant.md", file: "references/modules/enchant.md", name: "Module 05: Enchant", mimeType: "text/markdown" },
  { uri: "achlysia://references/modules/paraphrasing.md", file: "references/modules/paraphrasing.md", name: "Module 06: Paraphrasing", mimeType: "text/markdown" },
];

const TOOL_HANDLERS = {
  async achlysia_search_papers(args) {
    if (!args?.query) throw new Error("Missing required argument: query");
    const payload = await searchPapers({
      query: String(args.query),
      sources: Array.isArray(args.sources) && args.sources.length > 0 ? args.sources : ["openalex", "arxiv"],
      limit: args.limit ?? 5,
      yearFrom: args.yearFrom,
      yearTo: args.yearTo,
      oaOnly: Boolean(args.oaOnly),
      dedupe: args.dedupe !== false,
      sort: args.sort || "relevance",
    });
    return formatPayload(payload, args.format || "markdown");
  },
  async achlysia_verify_doi(args) {
    if (!args?.doi) throw new Error("Missing required argument: doi");
    const result = await verifyDoi(String(args.doi));
    return formatPayload(result, args.format || "json");
  },
  async achlysia_citation_chain(args) {
    if (!args?.doi) throw new Error("Missing required argument: doi");
    const result = await traceCitations({
      doi: String(args.doi),
      direction: args.direction || "both",
      limit: args.limit ?? 5,
    });
    return formatPayload(result, args.format || "markdown");
  },
  async achlysia_fetch_oa_text(args) {
    if (!args?.doi && !args?.pmcid && !args?.arxivId) {
      throw new Error("Provide at least one of: doi, pmcid, or arxivId");
    }
    const result = await fetchOaText({
      doi: args.doi,
      pmcid: args.pmcid,
      arxivId: args.arxivId,
      withPdf: Boolean(args.withPdf),
      maxChars: args.maxChars ?? 30000,
    });
    return formatPayload(result, args.format || "markdown");
  },
  async achlysia_inspect_pdf(args) {
    if (!args?.filePath) throw new Error("Missing required argument: filePath");
    return JSON.stringify(inspectPdf(String(args.filePath)), null, 2);
  },
  async achlysia_extract_pdf(args) {
    if (!args?.filePath) throw new Error("Missing required argument: filePath");
    const res = extractPdfText(String(args.filePath), {
      pages: args.pages,
      maxChars: args.maxChars ?? 30000,
    });
    if ((args.format || "json") === "text") {
      return res.extractionStatus === "extracted_ok"
        ? res.text
        : `Extraction status: ${res.extractionStatus} (${res.recommendedAction})`;
    }
    return JSON.stringify(res, null, 2);
  },
};

function makeResponse(id, result) {
  return { jsonrpc: "2.0", id, result };
}

function makeError(id, code, message) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

/**
 * Dispatch a single parsed JSON-RPC 2.0 request or notification.
 * Returns null for notifications (messages without `id`).
 */
export async function handleJsonRpcMessage(msg) {
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return makeError(msg?.id, -32600, "Invalid Request");
  }

  const isNotification = msg.id === undefined || msg.id === null;
  const { id, method, params = {} } = msg;

  if (method.startsWith("notifications/")) {
    return null;
  }

  try {
    switch (method) {
      case "initialize":
        return makeResponse(id, {
          protocolVersion: params?.protocolVersion || DEFAULT_PROTOCOL_VERSION,
          capabilities: { tools: {}, prompts: {}, resources: {} },
          serverInfo: SERVER_INFO,
        });
      case "ping":
        return makeResponse(id, {});
      case "tools/list":
        return makeResponse(id, { tools: TOOLS });
      case "tools/call": {
        const toolName = params?.name;
        const handler = TOOL_HANDLERS[toolName];
        if (!handler) {
          return isNotification ? null : makeError(id, -32602, `Unknown tool: ${toolName}`);
        }
        try {
          const text = await handler(params?.arguments || {});
          return makeResponse(id, { content: [{ type: "text", text }], isError: false });
        } catch (toolErr) {
          return makeResponse(id, {
            content: [{ type: "text", text: toolErr?.message || String(toolErr) }],
            isError: true,
          });
        }
      }
      case "prompts/list":
        return makeResponse(id, {
          prompts: MODULE_PROMPTS.map(({ name, description }) => ({ name, description })),
        });
      case "prompts/get": {
        const entry = MODULE_PROMPTS.find((p) => p.name === params?.name);
        if (!entry) {
          return isNotification ? null : makeError(id, -32602, `Unknown prompt: ${params?.name}`);
        }
        const text = fs.readFileSync(path.join(ROOT, entry.file), "utf8");
        return makeResponse(id, {
          description: entry.description,
          messages: [{ role: "user", content: { type: "text", text } }],
        });
      }
      case "resources/list":
        return makeResponse(id, {
          resources: RESOURCES.map(({ uri, name, mimeType }) => ({ uri, name, mimeType })),
        });
      case "resources/read": {
        const resEntry = RESOURCES.find((r) => r.uri === params?.uri);
        if (!resEntry) {
          return isNotification ? null : makeError(id, -32602, `Unknown resource URI: ${params?.uri}`);
        }
        const text = fs.readFileSync(path.join(ROOT, resEntry.file), "utf8");
        return makeResponse(id, {
          contents: [{ uri: resEntry.uri, mimeType: resEntry.mimeType, text }],
        });
      }
      default:
        return isNotification ? null : makeError(id, -32601, `Method not found: ${method}`);
    }
  } catch (err) {
    return isNotification ? null : makeError(id, -32603, err?.message || String(err));
  }
}

export async function handleJsonRpcPayload(parsed) {
  if (Array.isArray(parsed)) {
    if (parsed.length === 0) return makeError(null, -32600, "Invalid Request");
    const replies = [];
    for (const item of parsed) {
      const r = await handleJsonRpcMessage(item);
      if (r !== null) replies.push(r);
    }
    return replies.length > 0 ? replies : null;
  }
  return handleJsonRpcMessage(parsed);
}

function startStdioServer() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      process.stdout.write(`${JSON.stringify(makeError(null, -32700, "Parse error"))}\n`);
      return;
    }
    const response = await handleJsonRpcPayload(parsed);
    if (response !== null) {
      process.stdout.write(`${JSON.stringify(response)}\n`);
    }
  });
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  if (process.argv.includes("--help") || process.argv.includes("-h")) {
    console.log(
      `Achlysia MCP Server v${SERVER_VERSION} (stdio JSON-RPC 2.0)\nRun via an MCP client with: node scripts/mcp_server.mjs`
    );
  } else {
    startStdioServer();
  }
}
