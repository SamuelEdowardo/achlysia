#!/usr/bin/env node
/**
 * Achlysia MCP Server v2.0.0 — Zero-Dependency Stdio JSON-RPC 2.0 Server.
 * Exposes Achlysia Scholar & Lens deterministic tools plus module prompts
 * to any MCP-compatible client (Claude Desktop, Cursor, Windsurf, Antigravity,
 * VS Code Copilot, Zed, LM Studio, etc.).
 */

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";
import { extractPdfText } from "./pdf_extract.mjs";
import { inspectPdf } from "./pdf_inspect.mjs";
import {
  formatPayload,
  searchPapers,
  traceCitations,
  verifyDoi,
} from "./scholarly_search.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SERVER_INFO = { name: "achlysia-mcp", version: "2.0.0" };
const DEFAULT_PROTOCOL_VERSION = "2025-03-26";

export const TOOLS = [
  {
    name: "achlysia_search_papers",
    description:
      "Search open scholarly databases (OpenAlex, Crossref, arXiv, Europe PMC, PubMed) and return verified metadata or BibTeX/RIS.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search keywords or Boolean query." },
        sources: {
          type: "array",
          items: {
            type: "string",
            enum: ["openalex", "crossref", "arxiv", "europepmc", "pubmed"],
          },
          description: "Databases to query (default: ['openalex', 'arxiv']).",
        },
        limit: { type: "integer", minimum: 1, maximum: 25, description: "Max results per source." },
        yearFrom: { type: "integer", description: "Minimum publication year." },
        yearTo: { type: "integer", description: "Maximum publication year." },
        oaOnly: { type: "boolean", description: "Filter Open Access works where supported." },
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
        pages: { type: "string", description: "Optional page range (e.g. '1-5') when pdftotext is installed." },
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
          capabilities: { tools: {}, prompts: {} },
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
      default:
        return isNotification ? null : makeError(id, -32601, `Method not found: ${method}`);
    }
  } catch (err) {
    return isNotification ? null : makeError(id, -32603, err?.message || String(err));
  }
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
    const response = await handleJsonRpcMessage(parsed);
    if (response !== null) {
      process.stdout.write(`${JSON.stringify(response)}\n`);
    }
  });
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  if (process.argv.includes("--help") || process.argv.includes("-h")) {
    console.log("Achlysia MCP Server v2.0.0 (stdio JSON-RPC 2.0)\nRun via an MCP client with: node scripts/mcp_server.mjs");
  } else {
    startStdioServer();
  }
}
