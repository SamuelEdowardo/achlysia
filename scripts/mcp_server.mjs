#!/usr/bin/env node
/**
 * Achlysia MCP Server v1.1.0 — Zero-Dependency Dual-Era Stdio JSON-RPC 2.0 Server.
 * Supports modern MCP (2026-07-28: `server/discover` + stateless per-request `_meta`) and
 * legacy MCP (`2025-11-25`, `2025-06-18`, `2025-03-26`, `2024-11-05` `initialize` handshake)
 * over Content-Length (any header order) and NDJSON stdio framing, 8 tools, 16 resources, and 8 prompts.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { extractPdfText } from "./pdf_extract.mjs";
import { inspectPdf } from "./pdf_inspect.mjs";
import { UNTRUSTED_CONTENT_TEXT_BANNER, resolveResourceLimits } from "./resource_limits.mjs";
import { formatRouterMarkdown, matchPromptToSkills } from "./skill_router.mjs";
import {
  fetchOaText,
  formatPayload,
  runDoctor,
  searchPapers,
  traceCitations,
  verifyDoi,
} from "./scholarly_search.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SERVER_VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).version;
const SERVER_INFO = { name: "achlysia-mcp", version: SERVER_VERSION };
const SERVER_CAPABILITIES = { tools: {}, prompts: {}, resources: {} };
const SERVER_INSTRUCTIONS =
  "Use achlysia_match_skill first to select only the relevant module; use achlysia_verify_doi and achlysia_search_papers for grounded citations; inspect PDFs with achlysia_inspect_pdf before slicing text with achlysia_extract_pdf (--section / --brief).";

export const MODERN_PROTOCOL_VERSIONS = ["2026-07-28"];
export const LEGACY_PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
export const LATEST_LEGACY_PROTOCOL_VERSION = "2025-11-25";
export const SUPPORTED_PROTOCOL_VERSIONS = [
  ...MODERN_PROTOCOL_VERSIONS,
  ...LEGACY_PROTOCOL_VERSIONS,
];

const UNSUPPORTED_PROTOCOL_VERSION_CODE = -32022;
const MODERN_CACHE_TTL_MS = 300000;
const VALID_LOG_LEVELS = new Set([
  "debug",
  "info",
  "notice",
  "warning",
  "error",
  "critical",
  "alert",
  "emergency",
]);

export const TOOL_REGISTRY = [
  {
    name: "achlysia_search_papers",
    description:
      "Search open scholarly databases (OpenAlex, Crossref, arXiv, Europe PMC, PubMed, Semantic Scholar, bioRxiv, DOAJ, Indonesian GARUDA, optional Google Scholar via SERPAPI_API_KEY) with country filtering, DOI deduplication, and BibTeX/RIS/APA export.",
    annotations: {
      title: "Achlysia Scholar Search",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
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
              "doaj",
              "garuda",
              "googlescholar",
              "sinta",
            ],
          },
          description: "Databases to query (default: ['openalex', 'crossref', 'doaj', 'arxiv']).",
        },
        country: {
          type: "string",
          description: "Optional ISO-2 journal country filter (e.g. 'ID' for Indonesian journals in OpenAlex/DOAJ).",
        },
        limit: { type: "integer", minimum: 1, maximum: 25, description: "Max results per source." },
        yearFrom: { type: "integer", minimum: 1800, maximum: 2100, description: "Minimum publication year." },
        yearTo: { type: "integer", minimum: 1800, maximum: 2100, description: "Maximum publication year." },
        oaOnly: { type: "boolean", description: "Filter Open Access works where supported." },
        brief: { type: "boolean", description: "Omit full abstracts in output to minimize prompt tokens." },
        dedupe: { type: "boolean", description: "Merge cross-source duplicates (default: true)." },
        sort: {
          type: "string",
          enum: ["relevance", "citations", "recent"],
          description: "Result sort mode.",
        },
        format: {
          type: "string",
          enum: ["json", "markdown", "bibtex", "ris", "apa"],
          description: "Output formatting (default: markdown).",
        },
      },
      required: ["query"],
    },
    async handler(args) {
      if (!args?.query) throw new Error("Missing required argument: query");
      const payload = await searchPapers({
        query: String(args.query),
        sources: Array.isArray(args.sources) && args.sources.length > 0 ? args.sources : ["openalex", "crossref", "doaj", "arxiv"],
        country: args.country ? String(args.country).toUpperCase() : null,
        limit: args.limit ?? 5,
        yearFrom: args.yearFrom,
        yearTo: args.yearTo,
        oaOnly: Boolean(args.oaOnly),
        brief: Boolean(args.brief),
        dedupe: args.dedupe !== false,
        sort: args.sort || "relevance",
      });
      return formatPayload(payload, args.format || "markdown");
    },
  },
  {
    name: "achlysia_verify_doi",
    description:
      "Deterministically verify a DOI against Crossref and OpenAlex, including retraction status and OA PDF URL.",
    annotations: {
      title: "Achlysia DOI Verifier",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      properties: {
        doi: { type: "string", description: "DOI string or https://doi.org/... URL." },
        format: {
          type: "string",
          enum: ["json", "markdown", "bibtex", "ris", "apa"],
          description: "Output formatting (default: json).",
        },
      },
      required: ["doi"],
    },
    async handler(args) {
      if (!args?.doi) throw new Error("Missing required argument: doi");
      const result = await verifyDoi(String(args.doi));
      return formatPayload(result, args.format || "json");
    },
  },
  {
    name: "achlysia_citation_chain",
    description:
      "Trace forward (cited-by) and backward (referenced) papers from a seed DOI via OpenAlex.",
    annotations: {
      title: "Achlysia Citation Chain Tracer",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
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
          enum: ["json", "markdown", "bibtex", "ris", "apa"],
          description: "Output formatting (default: markdown).",
        },
      },
      required: ["doi"],
    },
    async handler(args) {
      if (!args?.doi) throw new Error("Missing required argument: doi");
      const result = await traceCitations({
        doi: String(args.doi),
        direction: args.direction || "both",
        limit: args.limit ?? 5,
      });
      return formatPayload(result, args.format || "markdown");
    },
  },
  {
    name: "achlysia_fetch_oa_text",
    description:
      "Retrieve open-access full text from Europe PMC XML, arXiv HTML, or optional OA PDF fallback (withPdf: true), with optional section slicing.",
    annotations: {
      title: "Achlysia Open-Access Text Retrieval",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      properties: {
        doi: { type: "string", description: "DOI to resolve via OpenAlex/Europe PMC/arXiv." },
        pmcid: { type: "string", description: "Europe PMC ID (e.g. 'PMC8247123')." },
        arxivId: { type: "string", description: "arXiv ID (e.g. '2305.06983')." },
        section: {
          type: "string",
          description: "Optional paper section to slice (e.g. 'abstract', 'methods', 'results', 'conclusion').",
        },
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
    async handler(args) {
      if (!args?.doi && !args?.pmcid && !args?.arxivId) {
        throw new Error("Provide at least one of: doi, pmcid, or arxivId");
      }
      const result = await fetchOaText({
        doi: args.doi,
        pmcid: args.pmcid,
        arxivId: args.arxivId,
        section: args.section ? String(args.section) : null,
        withPdf: Boolean(args.withPdf),
        maxChars: args.maxChars ?? 60000,
      });
      return formatPayload(result, args.format || "markdown");
    },
  },
  {
    name: "achlysia_inspect_pdf",
    description:
      "Inspect a local PDF file for valid signature, encryption, estimated page count, and selectable text likelihood.",
    annotations: {
      title: "Achlysia PDF Inspector",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        filePath: { type: "string", description: "Path to the local PDF file." },
      },
      required: ["filePath"],
    },
    async handler(args) {
      if (!args?.filePath) throw new Error("Missing required argument: filePath");
      return JSON.stringify(inspectPdf(String(args.filePath)), null, 2);
    },
  },
  {
    name: "achlysia_extract_pdf",
    description:
      "Extract readable text from a local PDF via pdftotext or built-in Node.js zlib fallback, supporting /ToUnicode CMaps, --pages, and --section slicing.",
    annotations: {
      title: "Achlysia PDF Extractor",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        filePath: { type: "string", description: "Path to the local PDF file." },
        pages: { type: "string", description: "Optional page/stream range (e.g. '1-5')." },
        section: {
          type: "string",
          description: "Optional paper section to extract (e.g. 'abstract', 'methods', 'results', 'conclusion').",
        },
        maxChars: { type: "integer", minimum: 500, maximum: 200000, description: "Max characters returned." },
        brief: {
          type: "boolean",
          description: "Return metadata, detected sections, and abstract/preview only to minimize tokens (default: false).",
        },
        pureJs: {
          type: "boolean",
          description: "Bypass Poppler pdftotext and use built-in pure-Node zlib extractor (default: false).",
        },
        format: { type: "string", enum: ["json", "text"], description: "Output format (default: json)." },
      },
      required: ["filePath"],
    },
    async handler(args) {
      if (!args?.filePath) throw new Error("Missing required argument: filePath");
      const res = extractPdfText(String(args.filePath), {
        pages: args.pages,
        section: args.section ? String(args.section) : null,
        maxChars: args.maxChars ?? 60000,
        brief: Boolean(args.brief),
        pureJs: Boolean(args.pureJs),
      });
      if ((args.format || "json") === "text") {
        if (res.extractionStatus === "extracted_ok") {
          return `${UNTRUSTED_CONTENT_TEXT_BANNER}\n\n${res.text}`;
        }
        return res.errorCode
          ? `[${res.errorCode}] ${res.resourceWarning || `Extraction status: ${res.extractionStatus}`}`
          : `Extraction status: ${res.extractionStatus} (${res.recommendedAction})`;
      }
      return JSON.stringify(res, null, 2);
    },
  },
  {
    name: "achlysia_match_skill",
    description:
      "Match a user prompt to the leanest Achlysia module or installed host SKILL.md (frontmatter only) to save context tokens.",
    annotations: {
      title: "Achlysia Scout Skill Router",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        prompt: { type: "string", description: "User prompt or task intent to route." },
        includePlaybook: {
          type: "boolean",
          description: "Attach the top matched Achlysia module playbook (default: false).",
        },
        includeGlobal: {
          type: "boolean",
          description: "Scan standard global skill directories (~/.agents, ~/.claude, ~/.gemini, etc., default: true).",
        },
        limit: { type: "integer", minimum: 1, maximum: 10, description: "Max ranked matches (default: 3)." },
        format: { type: "string", enum: ["json", "markdown"], description: "Output formatting (default: markdown)." },
      },
      required: ["prompt"],
    },
    async handler(args) {
      if (!args?.prompt) throw new Error("Missing required argument: prompt");
      const out = matchPromptToSkills({
        prompt: String(args.prompt),
        includePlaybook: Boolean(args.includePlaybook),
        includeGlobal: args.includeGlobal !== false,
        limit: args.limit,
        rootDir: ROOT,
      });
      return (args.format || "markdown") === "json"
        ? JSON.stringify(out, null, 2)
        : formatRouterMarkdown(out);
    },
  },
  {
    name: "achlysia_doctor",
    description:
      "Check Achlysia runtime prerequisites (Node.js version, Poppler pdftotext, SKILL.md, MCP config) and optional live source reachability.",
    annotations: {
      title: "Achlysia Environment Doctor",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      properties: {
        offline: {
          type: "boolean",
          description: "Skip live HTTPS reachability probes for instant local check (default: true).",
        },
        timeoutMs: {
          type: "integer",
          minimum: 1000,
          maximum: 15000,
          description: "Live probe timeout in ms (default: 5000).",
        },
        format: {
          type: "string",
          enum: ["json", "markdown"],
          description: "Output formatting (default: json).",
        },
      },
    },
    async handler(args) {
      const out = await runDoctor({
        offline: args?.offline !== false,
        timeoutMs: args?.timeoutMs,
      });
      return formatPayload(out, args?.format || "json");
    },
  },
];

export function toPublicToolMetadata(entry) {
  return {
    name: entry.name,
    description: entry.description,
    annotations: entry.annotations,
    inputSchema: entry.inputSchema,
  };
}

export const TOOLS = TOOL_REGISTRY.map(toPublicToolMetadata);

const MODULE_PROMPTS = [
  { name: "achlysia_orchestrator", file: "SKILL.md", description: "Token-first Achlysia 7-module orchestrator contract." },
  { name: "achlysia_forge", file: "references/modules/forge.md", description: "Technology brainstorming, budget discovery & feasibility scorecard." },
  { name: "achlysia_scholar", file: "references/modules/scholar.md", description: "Verified academic search, DOI lookup & citation chaining." },
  { name: "achlysia_lens", file: "references/modules/lens.md", description: "Multi-disciplinary paper analysis & research gap mapping." },
  { name: "achlysia_argus", file: "references/modules/argus.md", description: "Steelmanning, fallacy detection, pre-mortem & critical reasoning." },
  { name: "achlysia_enchant", file: "references/modules/enchant.md", description: "5-axis draft refinement and structural elevation." },
  { name: "achlysia_paraphrasing", file: "references/modules/paraphrasing.md", description: "Academic paraphrasing, citation lock & anti-AI naturalization." },
  { name: "achlysia_scout", file: "references/modules/scout.md", description: "Dynamic skill & module discovery to minimize prompt tokens." },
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
  { uri: "achlysia://references/modules/scout.md", file: "references/modules/scout.md", name: "Module 07: Scout", mimeType: "text/markdown" },
  { uri: "achlysia://examples/forge-feasibility-example.md", file: "examples/forge-feasibility-example.md", name: "Example: Forge Feasibility", mimeType: "text/markdown" },
  { uri: "achlysia://examples/scholar-lens-workflow-example.md", file: "examples/scholar-lens-workflow-example.md", name: "Example: Scholar -> Lens Workflow", mimeType: "text/markdown" },
  { uri: "achlysia://examples/argus-critique-example.md", file: "examples/argus-critique-example.md", name: "Example: Argus Red-Teaming", mimeType: "text/markdown" },
  { uri: "achlysia://examples/enchant-paraphrasing-example.md", file: "examples/enchant-paraphrasing-example.md", name: "Example: Enchant & Paraphrasing", mimeType: "text/markdown" },
];

const REQUIRED_TRIMMED_STRING_KEYS = new Set(["query", "doi", "pmcid", "arxivId", "filePath", "prompt", "section"]);

function validateToolArguments(toolSpec, rawArgs) {
  const inputArgs = rawArgs === undefined ? {} : rawArgs;
  if (typeof inputArgs !== "object" || inputArgs === null || Array.isArray(inputArgs)) {
    return { error: "Invalid params: arguments must be an object" };
  }
  const schema = toolSpec?.inputSchema || {};
  const props = schema.properties || {};
  const requiredKeys = new Set(schema.required || []);
  for (const req of requiredKeys) {
    const val = inputArgs[req];
    if (
      val === undefined ||
      val === null ||
      (props[req]?.type === "string" && (typeof val !== "string" || val.trim() === ""))
    ) {
      return { error: `Invalid params: missing required argument '${req}'` };
    }
  }
  const args = { ...inputArgs };
  for (const [key, val] of Object.entries(args)) {
    const prop = props[key];
    if (!prop) {
      return { error: `Invalid params: unknown argument '${key}'` };
    }
    if (val === undefined || val === null) continue;
    // Treat blank optional strings as absent so clients sending "" for unset fields are accepted
    if (prop.type === "string" && typeof val === "string" && val.trim() === "" && !requiredKeys.has(key)) {
      delete args[key];
      continue;
    }
    if (prop.type === "string") {
      if (typeof val !== "string") {
        return { error: `Invalid params: '${key}' must be a string` };
      }
      if (REQUIRED_TRIMMED_STRING_KEYS.has(key) && requiredKeys.has(key) && val.trim() === "") {
        return { error: `Invalid params: '${key}' cannot be blank` };
      }
    }
    if (prop.type === "boolean" && typeof val !== "boolean") {
      return { error: `Invalid params: '${key}' must be a boolean` };
    }
    if (prop.type === "integer") {
      if (typeof val !== "number" || !Number.isInteger(val)) {
        return { error: `Invalid params: '${key}' must be an integer` };
      }
      if (prop.minimum !== undefined && val < prop.minimum) {
        return { error: `Invalid params: '${key}' (${val}) must be >= ${prop.minimum}` };
      }
      if (prop.maximum !== undefined && val > prop.maximum) {
        return { error: `Invalid params: '${key}' (${val}) must be <= ${prop.maximum}` };
      }
    }
    if (prop.type === "array") {
      if (!Array.isArray(val)) {
        return { error: `Invalid params: '${key}' must be an array` };
      }
      if (prop.items?.enum) {
        for (const item of val) {
          if (!prop.items.enum.includes(item)) {
            return { error: `Invalid params: '${key}' contains unsupported value '${item}'` };
          }
        }
      }
    }
    if (prop.enum && !prop.enum.includes(val)) {
      return { error: `Invalid params: '${key}' must be one of: ${prop.enum.join(", ")}` };
    }
  }
  if (args.yearFrom !== undefined && args.yearTo !== undefined && args.yearFrom > args.yearTo) {
    return { error: `Invalid params: yearFrom (${args.yearFrom}) cannot exceed yearTo (${args.yearTo})` };
  }
  if (toolSpec.name === "achlysia_extract_pdf" && args.pages !== undefined && args.pages !== null) {
    const pm = String(args.pages).trim().match(/^(\d+)(?:-(\d+))?$/);
    if (!pm) {
      return { error: `Invalid params: 'pages' must be N or N-M (got '${args.pages}')` };
    }
    const pStart = Number.parseInt(pm[1], 10);
    const pEnd = Number.parseInt(pm[2] || pm[1], 10);
    if (pStart < 1 || pEnd < pStart) {
      return { error: `Invalid params: invalid 'pages' range '${args.pages}'` };
    }
  }
  if (toolSpec.name === "achlysia_fetch_oa_text") {
    const hasId = [args.doi, args.pmcid, args.arxivId].some(
      (v) => typeof v === "string" && v.trim() !== ""
    );
    if (!hasId) {
      return { error: "Invalid params: provide at least one non-empty doi, pmcid, or arxivId" };
    }
  }
  return { args };
}

function isPlainObject(value) {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function makeResponse(id, result) {
  return { jsonrpc: "2.0", id, result };
}

function makeError(id, code, message, data) {
  const error = { code, message };
  if (data !== undefined) {
    error.data = data;
  }
  return { jsonrpc: "2.0", id: id ?? null, error };
}

function validateModernMeta(id, params) {
  if (!("_meta" in params)) {
    return {
      error: makeError(id, -32602, "Invalid params: missing required '_meta' object for modern MCP request"),
    };
  }
  const meta = params._meta;
  if (!isPlainObject(meta)) {
    return {
      error: makeError(id, -32602, "Invalid params: '_meta' must be an object"),
    };
  }
  const requestedVersion = meta["io.modelcontextprotocol/protocolVersion"];
  if (typeof requestedVersion !== "string" || requestedVersion.trim() === "") {
    return {
      error: makeError(id, -32602, "Invalid params: missing or invalid '_meta[\"io.modelcontextprotocol/protocolVersion\"]'"),
    };
  }
  if (
    "io.modelcontextprotocol/clientCapabilities" in meta &&
    !isPlainObject(meta["io.modelcontextprotocol/clientCapabilities"])
  ) {
    return {
      error: makeError(id, -32602, "Invalid params: '_meta[\"io.modelcontextprotocol/clientCapabilities\"]' must be an object"),
    };
  }
  if (!MODERN_PROTOCOL_VERSIONS.includes(requestedVersion)) {
    return {
      error: makeError(id, UNSUPPORTED_PROTOCOL_VERSION_CODE, "Unsupported protocol version", {
        supported: [...MODERN_PROTOCOL_VERSIONS],
        requested: requestedVersion,
      }),
    };
  }
  if (!("io.modelcontextprotocol/clientCapabilities" in meta)) {
    return {
      error: makeError(id, -32602, "Invalid params: missing required '_meta[\"io.modelcontextprotocol/clientCapabilities\"]'"),
    };
  }
  if ("io.modelcontextprotocol/clientInfo" in meta && meta["io.modelcontextprotocol/clientInfo"] !== undefined) {
    const ci = meta["io.modelcontextprotocol/clientInfo"];
    if (!isPlainObject(ci) || typeof ci.name !== "string" || ci.name.trim() === "" || typeof ci.version !== "string") {
      return {
        error: makeError(id, -32602, "Invalid params: '_meta[\"io.modelcontextprotocol/clientInfo\"]' must include string name and version"),
      };
    }
  }
  if ("io.modelcontextprotocol/logLevel" in meta && meta["io.modelcontextprotocol/logLevel"] !== undefined) {
    const logLevel = meta["io.modelcontextprotocol/logLevel"];
    if (typeof logLevel !== "string" || !VALID_LOG_LEVELS.has(logLevel)) {
      return {
        error: makeError(id, -32602, "Invalid params: unsupported '_meta[\"io.modelcontextprotocol/logLevel\"]'"),
      };
    }
  }
  return { protocolVersion: requestedVersion };
}

function formatEraResult(payload, { modern, cacheable = false }) {
  if (!modern) return payload;
  return {
    ...payload,
    resultType: "complete",
    ...(cacheable ? { ttlMs: MODERN_CACHE_TTL_MS, cacheScope: "public" } : {}),
    _meta: {
      "io.modelcontextprotocol/serverInfo": SERVER_INFO,
    },
  };
}

export function createMcpSession() {
  return { era: null, protocolVersion: null };
}

/**
 * Dispatch a single parsed JSON-RPC 2.0 request or notification across both
 * modern (2026-07-28 per-request `_meta`) and legacy (`initialize`) MCP eras.
 * Returns null for notifications (messages without `id`).
 */
export async function handleJsonRpcMessage(msg, session = null) {
  const isObj = isPlainObject(msg);
  const hasId = isObj && "id" in msg && msg.id !== undefined;
  if (!isObj || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    // Per JSON-RPC 2.0, malformed notifications (no `id`) receive zero reply bytes
    if (isObj && !hasId && ("method" in msg || msg.jsonrpc === "2.0")) {
      return null;
    }
    return makeError(msg?.id, -32600, "Invalid Request");
  }

  const isNotification = !hasId;
  const { id, method } = msg;

  // Per JSON-RPC 2.0, ONLY notifications (messages without an `id`) omit a response.
  if (isNotification) {
    return null;
  }

  if ("params" in msg && msg.params !== undefined && !isPlainObject(msg.params)) {
    return makeError(id, -32602, "Invalid params: params must be an object");
  }
  const params = msg.params === undefined ? {} : msg.params;

  if (method === "initialize") {
    const requestedVersion = params.protocolVersion;
    const protocolVersion = LEGACY_PROTOCOL_VERSIONS.includes(requestedVersion)
      ? requestedVersion
      : LATEST_LEGACY_PROTOCOL_VERSION;
    if (session) {
      session.era = "legacy";
      session.protocolVersion = protocolVersion;
    }
    return makeResponse(id, {
      protocolVersion,
      capabilities: SERVER_CAPABILITIES,
      serverInfo: SERVER_INFO,
    });
  }

  const hasMetaProp = "_meta" in params;
  const metaObj = isPlainObject(params._meta) ? params._meta : null;
  const hasMcpMetaKeys = Boolean(metaObj && Object.keys(metaObj).some((k) => k.startsWith("io.modelcontextprotocol/")));
  const isModernRequest =
    method === "server/discover" ||
    (hasMetaProp && !(session?.era === "legacy" && metaObj && !hasMcpMetaKeys));

  if (isModernRequest) {
    const metaCheck = validateModernMeta(id, params);
    if (metaCheck.error) {
      return metaCheck.error;
    }
  }

  try {
    switch (method) {
      case "server/discover":
        return makeResponse(
          id,
          formatEraResult(
            {
              supportedVersions: [...MODERN_PROTOCOL_VERSIONS],
              capabilities: SERVER_CAPABILITIES,
              instructions: SERVER_INSTRUCTIONS,
            },
            { modern: true, cacheable: true }
          )
        );
      case "ping":
        return makeResponse(id, formatEraResult({}, { modern: isModernRequest }));
      case "tools/list":
        return makeResponse(
          id,
          formatEraResult(
            { tools: TOOL_REGISTRY.map(toPublicToolMetadata) },
            { modern: isModernRequest, cacheable: true }
          )
        );
      case "tools/call": {
        const toolName = params.name;
        const toolEntry = TOOL_REGISTRY.find((entry) => entry.name === toolName);
        if (!toolEntry || typeof toolEntry.handler !== "function") {
          return makeError(id, -32602, `Unknown tool: ${toolName}`);
        }
        const validation = validateToolArguments(toolEntry, params.arguments);
        if (validation.error) {
          return makeError(id, -32602, validation.error);
        }
        try {
          const text = await toolEntry.handler(validation.args);
          return makeResponse(
            id,
            formatEraResult(
              { content: [{ type: "text", text }], isError: false },
              { modern: isModernRequest }
            )
          );
        } catch (toolErr) {
          const rawMsg = toolErr?.message || String(toolErr);
          const formattedErr =
            toolErr?.code && !rawMsg.startsWith(`[${toolErr.code}]`)
              ? `[${toolErr.code}] ${rawMsg}`
              : rawMsg;
          return makeResponse(
            id,
            formatEraResult(
              { content: [{ type: "text", text: formattedErr }], isError: true },
              { modern: isModernRequest }
            )
          );
        }
      }
      case "prompts/list":
        return makeResponse(
          id,
          formatEraResult(
            { prompts: MODULE_PROMPTS.map(({ name, description }) => ({ name, description })) },
            { modern: isModernRequest, cacheable: true }
          )
        );
      case "prompts/get": {
        const entry = MODULE_PROMPTS.find((p) => p.name === params.name);
        if (!entry) {
          return makeError(id, -32602, `Unknown prompt: ${params.name}`);
        }
        const text = fs.readFileSync(path.join(ROOT, entry.file), "utf8");
        return makeResponse(
          id,
          formatEraResult(
            {
              description: entry.description,
              messages: [{ role: "user", content: { type: "text", text } }],
            },
            { modern: isModernRequest }
          )
        );
      }
      case "resources/list":
        return makeResponse(
          id,
          formatEraResult(
            { resources: RESOURCES.map(({ uri, name, mimeType }) => ({ uri, name, mimeType })) },
            { modern: isModernRequest, cacheable: true }
          )
        );
      case "resources/read": {
        const resEntry = RESOURCES.find((r) => r.uri === params.uri);
        if (!resEntry) {
          return makeError(id, -32602, `Unknown resource URI: ${params.uri}`);
        }
        const text = fs.readFileSync(path.join(ROOT, resEntry.file), "utf8");
        return makeResponse(
          id,
          formatEraResult(
            {
              contents: [{ uri: resEntry.uri, mimeType: resEntry.mimeType, text }],
            },
            { modern: isModernRequest, cacheable: true }
          )
        );
      }
      default:
        return makeError(id, -32601, `Method not found: ${method}`);
    }
  } catch (err) {
    return makeError(id, -32603, err?.message || String(err));
  }
}

export async function handleJsonRpcPayload(parsed, session = null) {
  if (Array.isArray(parsed)) {
    if (parsed.length === 0) return makeError(null, -32600, "Invalid Request");
    const replies = [];
    for (const item of parsed) {
      const r = await handleJsonRpcMessage(item, session);
      if (r !== null) replies.push(r);
    }
    return replies.length > 0 ? replies : null;
  }
  return handleJsonRpcMessage(parsed, session);
}

/**
 * Parse both Content-Length framed messages and NDJSON lines incrementally from a stdio Buffer.
 */
export function drainStdioMessages(inputBuffer, opts = {}) {
  const maxMessageBytes =
    opts.maxMessageBytes ?? resolveResourceLimits().maxMcpMessageBytes;
  let buf = Buffer.isBuffer(inputBuffer) ? inputBuffer : Buffer.from(inputBuffer || "", "utf8");
  const messages = [];
  const rejected = [];

  while (buf.length > 0) {
    let leadIdx = 0;
    while (leadIdx < buf.length && (buf[leadIdx] === 13 || buf[leadIdx] === 10)) {
      leadIdx++;
    }
    if (leadIdx > 0) buf = buf.subarray(leadIdx);
    if (buf.length === 0) break;

    const firstNl = buf.indexOf(10);
    const firstLinePreview = buf
      .subarray(0, firstNl === -1 ? Math.min(buf.length, 512) : firstNl)
      .toString("latin1")
      .trim();
    if (/^[A-Za-z][A-Za-z0-9-]*:\s/.test(firstLinePreview)) {
      const crlfEnd = buf.indexOf("\r\n\r\n");
      const lfEnd = buf.indexOf("\n\n");
      let sepIdx = -1;
      let sepLen = 0;
      if (crlfEnd !== -1 && (lfEnd === -1 || crlfEnd < lfEnd)) {
        sepIdx = crlfEnd;
        sepLen = 4;
      } else if (lfEnd !== -1) {
        sepIdx = lfEnd;
        sepLen = 2;
      }
      if (sepIdx === -1) {
        if (buf.length > maxMessageBytes) {
          rejected.push({ framing: "content-length", code: -32600, reason: "Header Content-Length melebihi batas" });
          buf = Buffer.alloc(0);
        }
        break;
      }

      const headerStr = buf.subarray(0, sepIdx).toString("latin1");
      const lenMatch = headerStr.match(/Content-Length:\s*(\d+)/i);
      const bodyLen = lenMatch ? Number.parseInt(lenMatch[1], 10) : -1;
      const bodyStart = sepIdx + sepLen;
      if (bodyLen < 0) {
        buf = buf.subarray(bodyStart);
        continue;
      }
      if (bodyLen > maxMessageBytes) {
        rejected.push({
          framing: "content-length",
          code: -32600,
          reason: `Content-Length (${bodyLen} byte) melebihi batas pesan MCP (${maxMessageBytes} byte)`,
        });
        buf = buf.length >= bodyStart + bodyLen ? buf.subarray(bodyStart + bodyLen) : Buffer.alloc(0);
        continue;
      }
      if (buf.length < bodyStart + bodyLen) break;

      const body = buf.subarray(bodyStart, bodyStart + bodyLen).toString("utf8");
      buf = buf.subarray(bodyStart + bodyLen);
      messages.push({ framing: "content-length", body });
    } else {
      const nlIdx = buf.indexOf(10);
      if (nlIdx === -1) {
        if (buf.length > maxMessageBytes) {
          rejected.push({
            framing: "ndjson",
            code: -32600,
            reason: `Baris NDJSON melebihi batas pesan MCP (${maxMessageBytes} byte)`,
          });
          buf = Buffer.alloc(0);
        }
        break;
      }
      if (nlIdx > maxMessageBytes) {
        rejected.push({
          framing: "ndjson",
          code: -32600,
          reason: `Baris NDJSON (${nlIdx} byte) melebihi batas pesan MCP (${maxMessageBytes} byte)`,
        });
        buf = buf.subarray(nlIdx + 1);
        continue;
      }
      const line = buf.subarray(0, nlIdx).toString("utf8").trim();
      buf = buf.subarray(nlIdx + 1);
      if (line) {
        messages.push({ framing: "ndjson", body: line });
      }
    }
  }

  return { messages, remainder: buf, ...(rejected.length > 0 ? { rejected } : {}) };
}

export function serializeStdioMessage(payload, framing = "ndjson") {
  const json = JSON.stringify(payload);
  if (framing === "content-length") {
    const byteLen = Buffer.byteLength(json, "utf8");
    return `Content-Length: ${byteLen}\r\n\r\n${json}`;
  }
  return `${json}\n`;
}

export function startStdioServer() {
  const maxMessageBytes = resolveResourceLimits().maxMcpMessageBytes;
  let pending = Buffer.alloc(0);
  let queue = Promise.resolve();
  const session = createMcpSession();

  const processFrame = async ({ framing, body }) => {
    let parsed;
    try {
      parsed = JSON.parse(body);
    } catch {
      process.stdout.write(serializeStdioMessage(makeError(null, -32700, "Parse error"), framing));
      return;
    }
    const response = await handleJsonRpcPayload(parsed, session);
    if (response !== null) {
      process.stdout.write(serializeStdioMessage(response, framing));
    }
  };

  process.stdin.on("data", (chunk) => {
    const chunkBuf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, "utf8");
    if (pending.length + chunkBuf.length > maxMessageBytes * 2) {
      pending = Buffer.alloc(0);
      queue = queue.then(() => {
        process.stdout.write(
          serializeStdioMessage(
            makeError(null, -32600, `Stdio input buffer exceeded ${maxMessageBytes * 2} bytes limit`),
            "ndjson"
          )
        );
      });
      return;
    }
    pending = Buffer.concat([pending, chunkBuf]);
    const drained = drainStdioMessages(pending, { maxMessageBytes });
    pending = drained.remainder;
    if (drained.rejected) {
      for (const rej of drained.rejected) {
        queue = queue.then(() => {
          process.stdout.write(serializeStdioMessage(makeError(null, rej.code, rej.reason), rej.framing));
        });
      }
    }
    for (const frame of drained.messages) {
      queue = queue.then(() => processFrame(frame));
    }
  });

  process.stdin.on("end", () => {
    const leftover = pending.toString("utf8").trim();
    if (leftover) {
      pending = Buffer.alloc(0);
      if (/^[A-Za-z][A-Za-z0-9-]*:\s/.test(leftover)) {
        queue = queue.then(() => {
          process.stdout.write(
            serializeStdioMessage(
              makeError(null, -32700, "Parse error: incomplete Content-Length frame at EOF"),
              "content-length"
            )
          );
        });
      } else {
        queue = queue.then(() => processFrame({ framing: "ndjson", body: leftover }));
      }
    }
    queue = queue.finally(() => {
      if (process.stdout.writableLength > 0) {
        process.stdout.once("drain", () => process.exit(0));
      } else {
        process.exit(0);
      }
    });
  });
}

const selfPath = fs.realpathSync(fileURLToPath(import.meta.url));
const isDirectRun = (() => {
  if (!process.argv[1]) return false;
  try {
    const argvPath = fs.realpathSync(path.resolve(process.argv[1]));
    if (argvPath === selfPath) return true;
    if (fs.statSync(argvPath).isDirectory()) {
      const pkgPath = path.join(argvPath, "package.json");
      if (fs.existsSync(pkgPath)) {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
        if (pkg?.main) {
          return fs.realpathSync(path.resolve(argvPath, pkg.main)) === selfPath;
        }
      }
    }
  } catch {
    return path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
  }
  return false;
})();

if (isDirectRun) {
  if (process.argv.includes("--help") || process.argv.includes("-h")) {
    console.log(
      `Achlysia MCP Server v${SERVER_VERSION} (dual-era stdio JSON-RPC 2.0: 2026-07-28 + legacy 2025-11-25/2025-06-18/2025-03-26/2024-11-05)\nRun via an MCP client with: npm start (or node scripts/mcp_server.mjs)`
    );
  } else {
    startStdioServer();
  }
}
