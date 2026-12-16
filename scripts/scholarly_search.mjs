#!/usr/bin/env node
/**
 * Achlysia Scholar v1.1.0 — Deterministic Academic Search, Indonesian Journal & DOAJ Discovery,
 * Cross-Source Deduplication, DOI Verification, Citation Chaining, Open-Access Text Retrieval,
 * BibTeX/RIS/APA Export, Token-Brief Mode, and Environment Doctor.
 * Zero external dependencies (requires Node.js 18+ with native fetch).
 */

import { spawnSync } from "node:child_process";
import dns from "node:dns/promises";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  UNTRUSTED_CONTENT_MARKDOWN_NOTE,
  UNTRUSTED_CONTENT_TEXT_BANNER,
  createResourceLimitError,
  resolveResourceLimits,
  withUntrustedContentMeta,
} from "./resource_limits.mjs";

let _pdfExtractModulePromise = null;
async function loadPdfExtractModule() {
  if (!_pdfExtractModulePromise) {
    _pdfExtractModulePromise = import("./pdf_extract.mjs");
  }
  return _pdfExtractModulePromise;
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_TIMEOUT_MS = 15000;
export const DEFAULT_MAX_RETRY_WAIT_MS = 60000;
export const DEFAULT_MULTI_SOURCE_RETRY_WAIT_MS = 30000;
export const DEFAULT_SEARCH_SOURCES = ["openalex", "crossref", "doaj", "arxiv"];
export const MAX_OA_PDF_BYTES = 15 * 1024 * 1024;
const RETRYABLE_STATUSES = new Set([408, 429, 500, 502, 503, 504]);

export function getUserAgent() {
  const mailto = process.env.ACHLYSIA_MAILTO ? `; mailto:${process.env.ACHLYSIA_MAILTO}` : "";
  return `AchlysiaScholar/1.1.0 (https://github.com/SamuelEdowardo/achlysia${mailto})`;
}

export function printHelp() {
  console.log(`Achlysia Scholar CLI v1.1.0 (Node.js zero-dependency)

Commands:
  search     Search scholarly sources (OpenAlex, Crossref, arXiv, Europe PMC, PubMed, Semantic Scholar, bioRxiv, DOAJ, Garuda, optional Google Scholar via SERPAPI_API_KEY)
  verify     Verify a specific DOI against Crossref and OpenAlex
  citations  Trace forward (cited-by) and backward (references) citations via OpenAlex
  fetch      Retrieve open-access full text (Europe PMC XML / arXiv HTML / OA PDF) with section slicing
  doctor     Verify Node.js version, Poppler pdftotext availability, adapter sync, and API reachability

Search Options:
  --query <text>          Search query (required)
  --sources <list>        Comma-separated: openalex,crossref,arxiv,europepmc,pubmed,semanticscholar,biorxiv,doaj,garuda,googlescholar
  --country <ISO-2>       Filter journal country code where supported (e.g. ID for Indonesian journals in openalex/doaj)
  --limit <n>             Results per source, 1-25 (default: 5)
  --year-from <YYYY>      Filter minimum publication year
  --year-to <YYYY>        Filter maximum publication year
  --sort <mode>           relevance | citations | recent (default: relevance)
  --oa-only               Filter Open Access works where supported
  --brief                 Omit full abstracts in search output to save prompt tokens
  --no-dedupe             Disable cross-source deduplication and metadata merging
  --timeout <ms>          Request timeout in ms, 1000-60000 (default: 15000)
  --format <fmt>          json | markdown | bibtex | ris | apa (default: json)

Verify Options:
  --doi <doi>             DOI string or https://doi.org/... URL (required)
  --timeout <ms>          Request timeout in ms (default: 15000)
  --format <fmt>          json | markdown | bibtex | ris | apa (default: json)

Citations Options:
  --doi <doi>             Seed DOI to trace via OpenAlex (required)
  --direction <dir>       both | cited-by | references (default: both)
  --limit <n>             Max works per direction, 1-25 (default: 5)
  --timeout <ms>          Request timeout in ms (default: 15000)
  --format <fmt>          json | markdown | bibtex | ris | apa (default: json)

Fetch Options:
  --doi <doi>             DOI to resolve via OpenAlex/Europe PMC/arXiv
  --pmcid <PMCID>         Europe PMC identifier (e.g. PMC8247123)
  --arxiv <id>            arXiv identifier (e.g. 2305.06983)
  --section <name>        Extract matching section only (e.g. abstract, methods, results, conclusion)
  --with-pdf              Download & extract OA PDF fallback if XML/HTML is unavailable
  --max-chars <n>         Max extracted characters, 500-200000 (default: 60000)
  --timeout <ms>          Request timeout in ms (default: 15000)
  --format <fmt>          json | text | markdown (default: json)

Doctor Options:
  --offline               Skip live HTTPS reachability probes (environment & config checks only)
  --timeout <ms>          Probe timeout in ms (default: 5000)
  --format <fmt>          json | markdown (default: json)

Doctor Exit Codes:
  0  Healthy or usable degraded mode (core files/versions valid; optional pdftotext missing sets degraded: true and falls back to pure-js-zlib)
  1  CLI syntax or unexpected runtime error (PowerShell '-Command' without 'exit $LASTEXITCODE' also maps non-zero exits like 2 to 1)
  2  Hard failure (missing required files/modules/adapters/scripts, version mismatch, Node < 18, invalid mcp_config, or failed live network probes)

Environment:
  ACHLYSIA_MAILTO         Optional contact email for OpenAlex/Crossref polite pool
  OPENALEX_API_KEY        Optional OpenAlex API key (api_key) for dedicated daily quota
  S2_API_KEY              Optional Semantic Scholar API key (x-api-key) for higher rate limits
  SERPAPI_API_KEY         Optional SerpAPI key enabling legal Google Scholar search (engine=google_scholar)
`);
}

export function parseArgs(argv) {
  const args = argv.slice(2);
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    return { command: "help", opts: {} };
  }
  const command = args[0];
  const opts = {
    sources: [...DEFAULT_SEARCH_SOURCES],
    country: null,
    section: null,
    limit: 5,
    oaOnly: false,
    brief: false,
    dedupe: true,
    sort: "relevance",
    direction: "both",
    withPdf: false,
    offline: false,
    maxChars: 60000,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    format: "json",
  };
  for (let i = 1; i < args.length; i++) {
    const flag = args[i];
    const next = args[i + 1];
    switch (flag) {
      case "--query":
        opts.query = next;
        i++;
        break;
      case "--doi":
        opts.doi = next;
        i++;
        break;
      case "--pmcid":
        opts.pmcid = next;
        i++;
        break;
      case "--arxiv":
        opts.arxivId = next;
        i++;
        break;
      case "--country":
        opts.country = next ? next.trim().toUpperCase() : null;
        i++;
        break;
      case "--section":
        opts.section = next ? next.trim() : null;
        i++;
        break;
      case "--sources":
        opts.sources = (next || "")
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean);
        i++;
        break;
      case "--limit":
        opts.limit = Math.max(1, Math.min(25, Number.parseInt(next, 10) || 5));
        i++;
        break;
      case "--max-chars":
        opts.maxChars = Math.max(500, Math.min(200000, Number.parseInt(next, 10) || 60000));
        i++;
        break;
      case "--year-from":
        opts.yearFrom = Number.parseInt(next, 10) || undefined;
        i++;
        break;
      case "--year-to":
        opts.yearTo = Number.parseInt(next, 10) || undefined;
        i++;
        break;
      case "--sort": {
        const sortVal = (next || "relevance").toLowerCase();
        if (!["relevance", "citations", "recent"].includes(sortVal)) {
          throw new Error(`Unsupported --sort value: ${next}`);
        }
        opts.sort = sortVal;
        i++;
        break;
      }
      case "--direction": {
        const dirVal = (next || "both").toLowerCase();
        if (!["both", "cited-by", "references"].includes(dirVal)) {
          throw new Error(`Unsupported --direction value: ${next}`);
        }
        opts.direction = dirVal;
        i++;
        break;
      }
      case "--timeout":
        opts.timeoutMs = Math.max(
          1000,
          Math.min(60000, Number.parseInt(next, 10) || DEFAULT_TIMEOUT_MS)
        );
        i++;
        break;
      case "--oa-only":
        opts.oaOnly = true;
        break;
      case "--brief":
        opts.brief = true;
        break;
      case "--no-dedupe":
        opts.dedupe = false;
        break;
      case "--with-pdf":
        opts.withPdf = true;
        break;
      case "--offline":
        opts.offline = true;
        break;
      case "--format": {
        const fmt = (next || "json").toLowerCase();
        if (!["json", "markdown", "bibtex", "ris", "apa", "text"].includes(fmt)) {
          throw new Error(`Unsupported --format value: ${next}`);
        }
        opts.format = fmt;
        i++;
        break;
      }
      default:
        throw new Error(`Unknown flag: ${flag}`);
    }
  }
  return { command, opts };
}

export function normalizeDoi(raw) {
  if (!raw) return null;
  return raw
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, "")
    .replace(/^doi:\s*/i, "");
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeUrlForLog(rawUrl) {
  try {
    const u = new URL(rawUrl);
    return `${u.origin}${u.pathname}`;
  } catch {
    return String(rawUrl || "").split("?")[0];
  }
}

function logRetryAttempt(attempt, maxRetries, reason, url, delayMs) {
  process.stderr.write(
    `[achlysia] retry ${attempt + 1}/${maxRetries} (${reason}) ${sanitizeUrlForLog(url)} in ${delayMs}ms\n`
  );
}

export function computeRetryDelayMs(res, attempt) {
  const rawAfter = res?.headers?.get?.("retry-after");
  if (rawAfter !== undefined && rawAfter !== null && String(rawAfter).trim() !== "") {
    const parsedSec = Number.parseFloat(rawAfter);
    if (Number.isFinite(parsedSec) && parsedSec >= 0) {
      return Math.min(60000, Math.round(parsedSec * 1000));
    }
    const dateMs = Date.parse(rawAfter);
    if (Number.isFinite(dateMs)) {
      return Math.min(60000, Math.max(0, dateMs - Date.now()));
    }
  }
  const jitter = Math.floor(Math.random() * 150);
  return Math.min(2500, 350 * 2 ** attempt + jitter);
}

export function isRetryableNetworkError(err) {
  if (!err || err.retryCapExceeded || err.nonRetryable) return false;
  if (err.name === "AbortError") return true;
  if (RETRYABLE_STATUSES.has(err.status)) return true;
  const haystack = `${err.message || ""} ${err.cause?.code || ""} ${err.cause?.message || ""}`;
  return /\bHTTP\s+(?:408|429|500|502|503|504)\b|fetch failed|timeout|ECONNRESET|ETIMEDOUT|EAI_AGAIN|EPIPE|UND_ERR_/i.test(
    haystack
  );
}

function makeRetryCapError(reason, delayMs, capMs, retryAfterRaw = null) {
  const afterDetail = retryAfterRaw ? `Retry-After=${retryAfterRaw}; ` : "";
  const err = new Error(`${reason} (${afterDetail}retry wait ${delayMs}ms exceeds per-source ${capMs}ms cap)`);
  err.retryCapExceeded = true;
  return err;
}

/**
 * Read a Fetch Response body incrementally chunk-by-chunk, enforcing maxBytes during
 * streaming rather than buffering an unbounded arrayBuffer/text payload in RAM.
 */
export async function readResponseBufferWithLimit(
  res,
  maxBytes,
  contextLabel = "HTTP",
  overrideEnvHint = "ACHLYSIA_MAX_API_BODY_BYTES"
) {
  const rawLen = res?.headers?.get?.("content-length");
  if (rawLen !== undefined && rawLen !== null && String(rawLen).trim() !== "") {
    const declaredLen = Number.parseInt(String(rawLen).trim(), 10);
    if (Number.isFinite(declaredLen) && declaredLen > maxBytes) {
      await res.body?.cancel?.("Content-Length exceeded limit").catch(() => {});
      throw createResourceLimitError(
        "ERR_RESPONSE_TOO_LARGE",
        `Respons ${contextLabel} ditolak karena header Content-Length (${declaredLen} byte) melebihi batas ${maxBytes} byte. Setel ${overrideEnvHint} bila sumber tepercaya (peringatan: berisiko meningkatkan pemakaian RAM).`
      );
    }
  }

  if (res?.body && typeof res.body.getReader === "function") {
    const reader = res.body.getReader();
    const chunks = [];
    let totalBytes = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk =
          value instanceof Uint8Array
            ? value
            : Buffer.from(typeof value === "string" ? value : value || "");
        totalBytes += chunk.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel("Response body limit exceeded").catch(() => {});
          throw createResourceLimitError(
            "ERR_RESPONSE_TOO_LARGE",
            `Ukuran body ${contextLabel} saat streaming melebihi batas ${maxBytes} byte (dihentikan pada ${totalBytes} byte). Gunakan --section/--brief atau setel ${overrideEnvHint} hanya untuk sumber tepercaya (peringatan: menaikkan batas meningkatkan pemakaian RAM).`
          );
        }
        chunks.push(chunk);
      }
    } finally {
      reader.releaseLock?.();
    }
    return Buffer.concat(chunks, totalBytes);
  }

  if (typeof res?.arrayBuffer === "function") {
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > maxBytes) {
      throw createResourceLimitError(
        "ERR_RESPONSE_TOO_LARGE",
        `Ukuran body ${contextLabel} (${buf.length} byte) melebihi batas ${maxBytes} byte. Gunakan --section/--brief atau setel ${overrideEnvHint} hanya untuk sumber tepercaya.`
      );
    }
    return buf;
  }

  if (typeof res?.text === "function") {
    const buf = Buffer.from(await res.text(), "utf8");
    if (buf.length > maxBytes) {
      throw createResourceLimitError(
        "ERR_RESPONSE_TOO_LARGE",
        `Ukuran body ${contextLabel} (${buf.length} byte) melebihi batas ${maxBytes} byte.`
      );
    }
    return buf;
  }

  if (typeof res?.json === "function") {
    const data = await res.json();
    const serialized = Buffer.from(JSON.stringify(data), "utf8");
    if (serialized.length > maxBytes) {
      throw createResourceLimitError(
        "ERR_RESPONSE_TOO_LARGE",
        `Ukuran body ${contextLabel} (${serialized.length} byte) melebihi batas ${maxBytes} byte.`
      );
    }
    return serialized;
  }

  return Buffer.alloc(0);
}

export async function fetchWithTimeout(
  url,
  accept,
  asJson,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  maxRetries = 2,
  extraHeaders = {},
  sleepFn = sleep,
  maxTotalRetryWaitMs = DEFAULT_MAX_RETRY_WAIT_MS,
  shouldAbortRetry = null
) {
  let lastError;
  let cumulativeWaitMs = 0;
  const limits = resolveResourceLimits();
  const maxBodyBytes = asJson ? limits.maxApiJsonBytes : limits.maxApiTextBytes;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error("Request timeout")), timeoutMs);
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": getUserAgent(),
          Accept: accept,
          ...extraHeaders,
        },
        signal: controller.signal,
      });
      if (RETRYABLE_STATUSES.has(res.status) && attempt < maxRetries) {
        const delayMs = computeRetryDelayMs(res, attempt);
        const rawAfter = res.headers?.get?.("retry-after");
        clearTimeout(timer);
        await res.body?.cancel?.().catch(() => {});
        if (shouldAbortRetry?.({ status: res.status, attempt, delayMs, cumulativeWaitMs })) {
          const abortErr = makeRetryCapError(`HTTP ${res.status}`, delayMs, maxTotalRetryWaitMs, rawAfter);
          abortErr.message = `HTTP ${res.status} (${rawAfter ? `Retry-After=${rawAfter}; ` : ""}aborted ${delayMs}ms retry: other sources already returned results)`;
          throw abortErr;
        }
        if (cumulativeWaitMs + delayMs > maxTotalRetryWaitMs) {
          throw makeRetryCapError(`HTTP ${res.status}`, delayMs, maxTotalRetryWaitMs, rawAfter);
        }
        cumulativeWaitMs += delayMs;
        logRetryAttempt(attempt, maxRetries, `HTTP ${res.status}`, url, delayMs);
        await sleepFn(delayMs);
        continue;
      }
      if (!res.ok) {
        await res.body?.cancel?.().catch(() => {});
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
      const bodyBuf = await readResponseBufferWithLimit(
        res,
        maxBodyBytes,
        asJson ? "JSON API" : "teks/XML API",
        "ACHLYSIA_MAX_API_BODY_BYTES"
      );
      const text = bodyBuf.toString("utf8");
      return asJson ? JSON.parse(text) : text;
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && isRetryableNetworkError(err)) {
        const delayMs = computeRetryDelayMs(null, attempt);
        const reason = err?.name === "AbortError" ? "timeout" : "network";
        if (cumulativeWaitMs + delayMs > maxTotalRetryWaitMs) {
          throw makeRetryCapError(reason, delayMs, maxTotalRetryWaitMs);
        }
        cumulativeWaitMs += delayMs;
        logRetryAttempt(attempt, maxRetries, reason, url, delayMs);
        await sleepFn(delayMs);
        continue;
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError;
}

function buildHttpReqOpts(opts = {}) {
  const defaultCap =
    Array.isArray(opts.sources) && opts.sources.length > 1
      ? DEFAULT_MULTI_SOURCE_RETRY_WAIT_MS
      : DEFAULT_MAX_RETRY_WAIT_MS;
  return {
    sleepFn: opts._sleepFn,
    maxTotalRetryWaitMs: opts.maxRetryWaitMs ?? defaultCap,
    shouldAbortRetry: opts._shouldAbortRetry || null,
  };
}

function fetchJson(url, timeoutMs, extraHeaders = {}, reqOpts = {}) {
  return fetchWithTimeout(
    url,
    "application/json",
    true,
    timeoutMs,
    2,
    extraHeaders,
    reqOpts.sleepFn || sleep,
    reqOpts.maxTotalRetryWaitMs ?? DEFAULT_MAX_RETRY_WAIT_MS,
    reqOpts.shouldAbortRetry || null
  );
}

function fetchText(
  url,
  timeoutMs,
  accept = "application/atom+xml, application/xml, text/xml",
  reqOpts = {}
) {
  return fetchWithTimeout(
    url,
    accept,
    false,
    timeoutMs,
    2,
    {},
    reqOpts.sleepFn || sleep,
    reqOpts.maxTotalRetryWaitMs ?? DEFAULT_MAX_RETRY_WAIT_MS,
    reqOpts.shouldAbortRetry || null
  );
}

const MAX_PDF_REDIRECTS = 5;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

function createSsrfError(message) {
  const err = new Error(message);
  err.nonRetryable = true;
  err.code = "ERR_SSRF_BLOCKED";
  return err;
}

function parseIpv4Octets(ip) {
  const parts = String(ip).split(".");
  if (parts.length !== 4) return null;
  const octets = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (!Number.isInteger(n) || n < 0 || n > 255) return null;
    octets.push(n);
  }
  return octets;
}

function classifyPrivateIpv4(ip) {
  const o = parseIpv4Octets(ip);
  if (!o) return null;
  const [a, b] = o;
  if (a === 0) return "alamat IPv4 non-routable (0.0.0.0/8)";
  if (a === 10) return "alamat IPv4 privat RFC1918 (10.0.0.0/8)";
  if (a === 100 && b >= 64 && b <= 127) return "alamat IPv4 CGNAT/shared (100.64.0.0/10)";
  if (a === 127) return "alamat loopback IPv4 (127.0.0.0/8)";
  if (a === 169 && b === 254) return "alamat link-local IPv4 (169.254.0.0/16)";
  if (a === 172 && b >= 16 && b <= 31) return "alamat IPv4 privat RFC1918 (172.16.0.0/12)";
  if (a === 192 && b === 168) return "alamat IPv4 privat RFC1918 (192.168.0.0/16)";
  if (a === 198 && (b === 18 || b === 19)) return "alamat IPv4 benchmarking/reserved (198.18.0.0/15)";
  if (a >= 224 && a <= 239) return "alamat IPv4 multicast (224.0.0.0/4)";
  if (a >= 240) return "alamat IPv4 reserved/broadcast (240.0.0.0/4)";
  return null;
}

function parseIpv6Hextets(rawIp) {
  const zoneIdx = rawIp.indexOf("%");
  const ip = zoneIdx >= 0 ? rawIp.slice(0, zoneIdx) : rawIp;
  if (net.isIPv6(ip) === false) return null;
  const halves = ip.split("::");
  if (halves.length > 2) return null;

  const parseSide = (side) => {
    if (!side) return [];
    const tokens = side.split(":");
    const out = [];
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok.includes(".")) {
        if (i !== tokens.length - 1) return null;
        const octets = parseIpv4Octets(tok);
        if (!octets) return null;
        out.push((octets[0] << 8) | octets[1], (octets[2] << 8) | octets[3]);
      } else {
        if (!/^[0-9a-fA-F]{1,4}$/.test(tok)) return null;
        out.push(Number.parseInt(tok, 16));
      }
    }
    return out;
  };

  const left = parseSide(halves[0]);
  if (!left) return null;
  if (halves.length === 1) {
    return left.length === 8 ? left : null;
  }
  const right = parseSide(halves[1]);
  if (!right) return null;
  const missing = 8 - left.length - right.length;
  if (missing < 1) return null;
  return [...left, ...new Array(missing).fill(0), ...right];
}

function classifyPrivateIp(rawIp) {
  const clean = String(rawIp || "").replace(/^\[|\]$/g, "");
  if (!clean) return "alamat IP kosong";
  if (clean.includes("%")) return "alamat IPv6 dengan zone ID lokal";
  const ipVersion = net.isIP(clean);
  if (ipVersion === 4) {
    return classifyPrivateIpv4(clean);
  }
  if (ipVersion === 6) {
    const h = parseIpv6Hextets(clean);
    if (!h) return "alamat IPv6 tidak valid";
    if (h.every((v) => v === 0)) return "alamat IPv6 tidak spesifik (::)";
    if (h.slice(0, 7).every((v) => v === 0) && h[7] === 1) return "alamat loopback IPv6 (::1)";
    if ((h[0] & 0xffc0) === 0xfe80) return "alamat link-local IPv6 (fe80::/10)";
    if ((h[0] & 0xfe00) === 0xfc00) return "alamat IPv6 privat/ULA (fc00::/7)";
    if ((h[0] & 0xff00) === 0xff00) return "alamat multicast IPv6 (ff00::/8)";
    // Check IPv4-mapped ::ffff:0:0/96 (both dotted and hex-normalized forms from WHATWG URL)
    if (h[0] === 0 && h[1] === 0 && h[2] === 0 && h[3] === 0 && h[4] === 0 && (h[5] === 0xffff || h[5] === 0)) {
      const mappedIpv4 = `${h[6] >> 8}.${h[6] & 0xff}.${h[7] >> 8}.${h[7] & 0xff}`;
      const v4Reason = classifyPrivateIpv4(mappedIpv4);
      if (v4Reason) return `${v4Reason} melalui IPv6-mapped ${clean}`;
    }
    return null;
  }
  return null;
}

/**
 * Validate outbound HTTP/HTTPS URLs for OA PDF fetches.
 * Note: resolving DNS before fetch() leaves a theoretical TOCTOU / DNS-rebinding window;
 * this guard blocks non-HTTP(S) protocols, local hostnames, literal private IPs,
 * private DNS answers, and redirects targeting private hosts.
 */
export async function assertPublicHttpUrl(rawUrl, opts = {}) {
  const lookupFn = opts.lookupFn || dns.lookup;
  let parsedUrl;
  try {
    parsedUrl = rawUrl instanceof URL ? rawUrl : new URL(String(rawUrl));
  } catch {
    throw createSsrfError(`URL tidak valid untuk pengambilan PDF: "${String(rawUrl)}"`);
  }

  const hostRaw = parsedUrl.hostname || "";
  const hostClean = hostRaw.replace(/^\[|\]$/g, "").toLowerCase().replace(/\.$/, "");

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw createSsrfError(
      `Unsupported PDF URL protocol: ${parsedUrl.protocol} (hanya http:/https: yang diizinkan untuk host "${hostRaw || "(kosong)"}")`
    );
  }
  if (!hostClean) {
    throw createSsrfError("URL PDF ditolak karena hostname kosong");
  }
  if (hostClean.includes("%")) {
    throw createSsrfError(`URL ke host "${hostRaw}" ditolak karena mengandung IPv6 zone ID lokal`);
  }
  if (hostClean === "localhost" || hostClean.endsWith(".localhost")) {
    throw createSsrfError(`URL ke host "${hostClean}" ditolak karena host loopback lokal tidak diizinkan`);
  }
  if (hostClean.endsWith(".local")) {
    throw createSsrfError(`URL ke host "${hostClean}" ditolak karena domain mDNS .local tidak diizinkan`);
  }

  if (net.isIP(hostClean) !== 0) {
    const privateReason = classifyPrivateIp(hostClean);
    if (privateReason) {
      throw createSsrfError(`URL ke host "${hostRaw}" ditolak karena menggunakan ${privateReason}`);
    }
    return parsedUrl;
  }

  let records;
  try {
    records = await lookupFn(hostClean, { all: true });
  } catch (err) {
    throw createSsrfError(
      `Gagal memvalidasi DNS untuk host "${hostClean}": ${err?.message || "resolusi DNS gagal"} (fail-closed)`
    );
  }
  const normalizedRecords = Array.isArray(records) ? records : records ? [records] : [];
  if (normalizedRecords.length === 0) {
    throw createSsrfError(`Gagal memvalidasi DNS untuk host "${hostClean}": tidak ada alamat IP ditemukan (fail-closed)`);
  }

  for (const record of normalizedRecords) {
    const addr = typeof record === "string" ? record : record?.address;
    const addrClean = String(addr || "").replace(/^\[|\]$/g, "");
    if (!addrClean || net.isIP(addrClean.split("%")[0]) === 0) {
      throw createSsrfError(
        `URL ke host "${hostClean}" ditolak karena hasil DNS tidak valid (${addr || "kosong"})`
      );
    }
    const privateReason = classifyPrivateIp(addrClean);
    if (privateReason) {
      throw createSsrfError(
        `URL ke host "${hostClean}" ditolak karena DNS mengarah ke ${privateReason}`
      );
    }
  }

  return parsedUrl;
}

export async function fetchPdfBuffer(
  url,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  maxBytes = undefined,
  maxRetries = 2,
  sleepFn = sleep,
  maxTotalRetryWaitMs = DEFAULT_MAX_RETRY_WAIT_MS,
  reqOpts = {}
) {
  const effectiveMaxBytes = maxBytes ?? resolveResourceLimits().maxOaPdfBytes;
  const lookupFn = reqOpts?.lookupFn || dns.lookup;
  let currentUrl = await assertPublicHttpUrl(url, { lookupFn });
  let redirectCount = 0;
  let lastError;
  let cumulativeWaitMs = 0;

  while (true) {
    let redirectedUrl = null;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(new Error("Request timeout")), timeoutMs);
      try {
        const res = await fetch(currentUrl.toString(), {
          headers: {
            "User-Agent": getUserAgent(),
            Accept: "application/pdf, application/octet-stream",
          },
          redirect: "manual",
          signal: controller.signal,
        });
        if (REDIRECT_STATUSES.has(res.status)) {
          const location = res.headers?.get?.("location");
          clearTimeout(timer);
          await res.body?.cancel?.().catch(() => {});
          if (!location) {
            throw createSsrfError(
              `Redirect HTTP ${res.status} dari host "${currentUrl.hostname}" tidak menyertakan header Location`
            );
          }
          redirectCount++;
          if (redirectCount > MAX_PDF_REDIRECTS) {
            throw createSsrfError(
              `Terlalu banyak redirect PDF (> ${MAX_PDF_REDIRECTS}) dari host "${currentUrl.hostname}"`
            );
          }
          const nextRawUrl = new URL(location, currentUrl.toString());
          redirectedUrl = await assertPublicHttpUrl(nextRawUrl, { lookupFn });
          break;
        }
        if (RETRYABLE_STATUSES.has(res.status) && attempt < maxRetries) {
          const delayMs = computeRetryDelayMs(res, attempt);
          const rawAfter = res.headers?.get?.("retry-after");
          clearTimeout(timer);
          await res.body?.cancel?.().catch(() => {});
          if (cumulativeWaitMs + delayMs > maxTotalRetryWaitMs) {
            throw makeRetryCapError(`HTTP ${res.status}`, delayMs, maxTotalRetryWaitMs, rawAfter);
          }
          cumulativeWaitMs += delayMs;
          logRetryAttempt(attempt, maxRetries, `HTTP ${res.status}`, currentUrl.toString(), delayMs);
          await sleepFn(delayMs);
          continue;
        }
        if (!res.ok) {
          await res.body?.cancel?.().catch(() => {});
          throw new Error(`HTTP ${res.status} ${res.statusText}`);
        }
        const contentType = (res.headers?.get?.("content-type") || "").toLowerCase();
        const buf = await readResponseBufferWithLimit(
          res,
          effectiveMaxBytes,
          "PDF OA",
          "ACHLYSIA_MAX_OA_PDF_BYTES"
        );
        const hasMagicHeader = buf.subarray(0, 5).toString("latin1") === "%PDF-";
        if (!hasMagicHeader && !contentType.includes("pdf")) {
          throw new Error(`Response from ${currentUrl.hostname} is not a valid PDF document`);
        }
        return buf;
      } catch (err) {
        lastError = err;
        if (attempt < maxRetries && isRetryableNetworkError(err)) {
          const delayMs = computeRetryDelayMs(null, attempt);
          const reason = err?.name === "AbortError" ? "timeout" : "network";
          if (cumulativeWaitMs + delayMs > maxTotalRetryWaitMs) {
            throw makeRetryCapError(reason, delayMs, maxTotalRetryWaitMs);
          }
          cumulativeWaitMs += delayMs;
          logRetryAttempt(attempt, maxRetries, reason, currentUrl.toString(), delayMs);
          await sleepFn(delayMs);
          continue;
        }
        throw err;
      } finally {
        clearTimeout(timer);
      }
    }
    if (redirectedUrl) {
      currentUrl = redirectedUrl;
      continue;
    }
    break;
  }
  throw lastError;
}

export function reconstructOpenAlexAbstract(invertedIndex) {
  if (!invertedIndex || typeof invertedIndex !== "object") return null;
  const words = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    if (!Array.isArray(positions)) continue;
    for (const pos of positions) {
      if (Number.isInteger(pos) && pos >= 0 && pos < 50000) {
        words[pos] = word;
      }
    }
  }
  const text = words.filter(Boolean).join(" ").trim();
  return text || null;
}

export function decodeXmlEntities(text) {
  return String(text || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractXmlTag(block, tag) {
  const re = new RegExp(`<${tag}(?:\\s[^<>]{0,1024})?>([\\s\\S]*?)<\\/${tag}>`, "i");
  const m = String(block || "").match(re);
  return m ? decodeXmlEntities(m[1].replace(/<[^<>]{0,2048}>/g, " ")) : null;
}

export function extractAllXmlTags(block, tag) {
  const re = new RegExp(`<${tag}(?:\\s[^<>]{0,1024})?>([\\s\\S]*?)<\\/${tag}>`, "gi");
  return [...String(block || "").matchAll(re)].map((m) =>
    decodeXmlEntities(m[1].replace(/<[^<>]{0,2048}>/g, " "))
  );
}

export function isPreprintVenueOrType(type, venue, sourceCode) {
  const haystack = `${type || ""} ${venue || ""} ${sourceCode || ""}`.toLowerCase();
  return /\b(preprint|posted-content|ppr|arxiv|biorxiv|medrxiv|preprints\.org|research square|chemrxiv|ssrn)\b/.test(
    haystack
  );
}

export function formatArxivQuery(rawQuery) {
  const trimmed = rawQuery.trim();
  if (/\b(AND|OR|ANDNOT)\b/.test(trimmed) || /^(ti|au|abs|cat|all):/i.test(trimmed)) {
    return trimmed;
  }
  const terms = trimmed.split(/\s+/).filter(Boolean);
  if (terms.length <= 1) return `all:${trimmed}`;
  return terms.map((t) => `all:${t}`).join(" AND ");
}

export const UNKNOWN_RETRACTION_STATUS = "tidak diketahui";

const CROSSREF_RETRACTED_TYPES = new Set([
  "retraction",
  "partial-retraction",
  "withdrawal",
]);
const CROSSREF_CONCERN_TYPES = new Set(["expression-of-concern"]);
const CROSSREF_CORRECTION_TYPES = new Set(["correction", "erratum"]);

const RETRACTION_STATUS_RANK = new Map([
  [UNKNOWN_RETRACTION_STATUS, 0],
  ["not-retracted", 1],
  ["erratum", 2],
  ["correction", 3],
  ["expression-of-concern", 4],
  ["withdrawal", 5],
  ["partial-retraction", 6],
  ["retracted", 7],
]);

function normalizeNoticeType(rawType) {
  return String(rawType || "")
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, "-");
}

function getRetractionRank(status) {
  return RETRACTION_STATUS_RANK.get(status) ?? 0;
}

function inferRetractionState(item) {
  if (!item) {
    return { isRetracted: null, retractionStatus: UNKNOWN_RETRACTION_STATUS, updateNotices: [] };
  }
  const notices = Array.isArray(item.updateNotices) ? [...new Set(item.updateNotices)] : [];
  if (typeof item.retractionStatus === "string" && RETRACTION_STATUS_RANK.has(item.retractionStatus)) {
    const retracted =
      item.isRetracted === true ||
      item.retractionStatus === "retracted" ||
      item.retractionStatus === "partial-retraction" ||
      item.retractionStatus === "withdrawal";
    const isRetracted =
      item.retractionStatus === UNKNOWN_RETRACTION_STATUS && item.isRetracted == null
        ? null
        : retracted;
    return { isRetracted, retractionStatus: item.retractionStatus, updateNotices: notices };
  }
  if (item.isRetracted === true) {
    return { isRetracted: true, retractionStatus: "retracted", updateNotices: notices };
  }
  if (item.isRetracted === false) {
    return { isRetracted: false, retractionStatus: "not-retracted", updateNotices: notices };
  }
  return { isRetracted: null, retractionStatus: UNKNOWN_RETRACTION_STATUS, updateNotices: notices };
}

function mergeRetractionStates(items) {
  let best = { isRetracted: null, retractionStatus: UNKNOWN_RETRACTION_STATUS };
  let bestRank = 0;
  const notices = new Set();

  for (const item of items) {
    const state = inferRetractionState(item);
    for (const n of state.updateNotices) notices.add(n);
    const rank = getRetractionRank(state.retractionStatus);
    if (rank > bestRank) {
      bestRank = rank;
      best = { isRetracted: state.isRetracted, retractionStatus: state.retractionStatus };
    }
  }

  return {
    isRetracted: best.isRetracted,
    retractionStatus: best.retractionStatus,
    updateNotices: [...notices],
  };
}

/**
 * Parse Crossref `updated-by` editorial notice records on the target work.
 * Crossref places retraction/correction notices on the target work's `updated-by`
 * array, whereas `update-to` resides on the notice record itself.
 */
export function parseCrossrefUpdateNotices(item) {
  const updates = Array.isArray(item?.["updated-by"]) ? item["updated-by"] : [];
  const updateNotices = [];
  const seen = new Set();

  for (const u of updates) {
    const norm = normalizeNoticeType(u?.type);
    if (!norm) continue;
    if (
      CROSSREF_RETRACTED_TYPES.has(norm) ||
      CROSSREF_CONCERN_TYPES.has(norm) ||
      CROSSREF_CORRECTION_TYPES.has(norm)
    ) {
      if (!seen.has(norm)) {
        seen.add(norm);
        updateNotices.push(norm);
      }
    }
  }

  let isRetracted = false;
  let retractionStatus = "not-retracted";
  if (seen.has("retraction")) {
    isRetracted = true;
    retractionStatus = "retracted";
  } else if (seen.has("partial-retraction")) {
    isRetracted = true;
    retractionStatus = "partial-retraction";
  } else if (seen.has("withdrawal")) {
    isRetracted = true;
    retractionStatus = "withdrawal";
  } else if (seen.has("expression-of-concern")) {
    retractionStatus = "expression-of-concern";
  } else if (seen.has("correction")) {
    retractionStatus = "correction";
  } else if (seen.has("erratum")) {
    retractionStatus = "erratum";
  }

  return { isRetracted, retractionStatus, updateNotices };
}

export function mapOpenAlexWork(w) {
  if (!w || typeof w !== "object") {
    w = {};
  }
  const authors = (Array.isArray(w.authorships) ? w.authorships : [])
    .map((a) => a?.author?.display_name)
    .filter((n) => typeof n === "string" && n.trim());
  const doi = normalizeDoi(w.doi);
  const venue = w.primary_location?.source?.display_name || null;
  const isPreprint = isPreprintVenueOrType(w.type, venue, "");
  const pmidUrl = w.ids?.pmid;
  const pmcidUrl = w.ids?.pmcid;
  const hasRetractionField = typeof w.is_retracted === "boolean";
  const isRetracted = hasRetractionField ? w.is_retracted : null;
  const retractionStatus = hasRetractionField
    ? (w.is_retracted ? "retracted" : "not-retracted")
    : UNKNOWN_RETRACTION_STATUS;
  return {
    source: "openalex",
    sources: ["openalex"],
    openalexId: w.id ? w.id.replace(/^https?:\/\/openalex\.org\//i, "") : null,
    title: w.title || null,
    authors,
    year: w.publication_year || null,
    type: w.type || null,
    venue,
    doi,
    pmid: pmidUrl ? pmidUrl.replace(/^https?:\/\/pubmed\.ncbi\.nlm\.nih\.gov\//i, "").replace(/\/$/, "") : null,
    pmcid: pmcidUrl ? pmcidUrl.replace(/^https?:\/\/(?:www\.)?ncbi\.nlm\.nih\.gov\/pmc\/articles\//i, "").replace(/\/$/, "") : null,
    url: w.doi || w.id || null,
    oaPdfUrl: w.best_oa_location?.pdf_url || w.open_access?.oa_url || null,
    isOpenAccess: Boolean(w.open_access?.is_oa),
    citedByCount: w.cited_by_count ?? null,
    isRetracted,
    retractionStatus,
    abstract: reconstructOpenAlexAbstract(w.abstract_inverted_index),
    verificationStatus: isPreprint ? "VERIFIED_PREPRINT" : "VERIFIED_API",
  };
}

function appendOpenAlexAuthParams(params) {
  if (process.env.ACHLYSIA_MAILTO) params.set("mailto", process.env.ACHLYSIA_MAILTO);
  if (process.env.OPENALEX_API_KEY) params.set("api_key", process.env.OPENALEX_API_KEY.trim());
}

async function searchOpenAlex(opts) {
  const params = new URLSearchParams({
    search: opts.query,
    "per-page": String(opts.limit),
  });
  const filters = [];
  if (opts.yearFrom && opts.yearTo) {
    filters.push(`publication_year:${opts.yearFrom}-${opts.yearTo}`);
  } else if (opts.yearFrom) {
    filters.push(`from_publication_date:${opts.yearFrom}-01-01`);
  } else if (opts.yearTo) {
    filters.push(`to_publication_date:${opts.yearTo}-12-31`);
  }
  if (opts.oaOnly) {
    filters.push("is_oa:true");
  }
  if (opts.country) {
    filters.push(`primary_location.source.country_code:${opts.country.toUpperCase()}`);
  }
  if (filters.length > 0) {
    params.set("filter", filters.join(","));
  }
  if (opts.sort === "citations") {
    params.set("sort", "cited_by_count:desc");
  } else if (opts.sort === "recent") {
    params.set("sort", "publication_date:desc");
  }
  appendOpenAlexAuthParams(params);

  const data = await fetchJson(`https://api.openalex.org/works?${params.toString()}`, opts.timeoutMs, {}, buildHttpReqOpts(opts));
  return (data.results || []).map((w) => mapOpenAlexWork(w));
}

export function mapCrossrefItem(item) {
  if (!item || typeof item !== "object") {
    item = {};
  }
  const authors = (Array.isArray(item.author) ? item.author : [])
    .map((a) =>
      a && typeof a === "object"
        ? [a.given, a.family].filter((s) => typeof s === "string").join(" ").trim()
        : typeof a === "string"
          ? a.trim()
          : ""
    )
    .filter(Boolean);
  const dateParts =
    item.published?.["date-parts"]?.[0] ||
    item["published-print"]?.["date-parts"]?.[0] ||
    item["published-online"]?.["date-parts"]?.[0] ||
    [];
  const { isRetracted, retractionStatus, updateNotices } = parseCrossrefUpdateNotices(item);
  const rawAbstract = item.abstract
    ? decodeXmlEntities(item.abstract.replace(/<[^>]+>/g, " "))
    : null;
  const venue = Array.isArray(item["container-title"])
    ? item["container-title"][0] || null
    : item["container-title"] || null;
  const isPreprint = isPreprintVenueOrType(item.type, venue, item.institution?.[0]?.name);
  return {
    source: "crossref",
    sources: ["crossref"],
    title: Array.isArray(item.title) ? item.title[0] : item.title || null,
    authors,
    year: dateParts[0] || null,
    type: item.type || null,
    venue,
    doi: normalizeDoi(item.DOI),
    url: item.URL || (item.DOI ? `https://doi.org/${item.DOI}` : null),
    oaPdfUrl: null,
    isOpenAccess: null,
    citedByCount: item["is-referenced-by-count"] ?? null,
    isRetracted,
    retractionStatus,
    ...(updateNotices.length > 0 ? { updateNotices } : {}),
    abstract: rawAbstract,
    verificationStatus: isPreprint ? "VERIFIED_PREPRINT" : "VERIFIED_API",
  };
}

async function searchCrossref(opts) {
  const params = new URLSearchParams({
    query: opts.query,
    rows: String(opts.limit),
  });
  const filters = [];
  if (opts.yearFrom) filters.push(`from-pub-date:${opts.yearFrom}`);
  if (opts.yearTo) filters.push(`until-pub-date:${opts.yearTo}`);
  if (filters.length > 0) {
    params.set("filter", filters.join(","));
  }
  if (opts.sort === "citations") {
    params.set("sort", "is-referenced-by-count");
    params.set("order", "desc");
  } else if (opts.sort === "recent") {
    params.set("sort", "published");
    params.set("order", "desc");
  }

  const data = await fetchJson(`https://api.crossref.org/works?${params.toString()}`, opts.timeoutMs, {}, buildHttpReqOpts(opts));
  return (data.message?.items || []).map((item) => mapCrossrefItem(item));
}

export function parseArxivEntries(xml, opts = {}) {
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/g) || [];
  const results = [];
  for (const entry of entries) {
    const idUrl = extractXmlTag(entry, "id");
    const title = extractXmlTag(entry, "title");
    const summary = extractXmlTag(entry, "summary");
    const published = extractXmlTag(entry, "published");
    const year = published ? Number.parseInt(published.slice(0, 4), 10) : null;
    if (opts.yearFrom && year && year < opts.yearFrom) continue;
    if (opts.yearTo && year && year > opts.yearTo) continue;

    const authorMatches = [...entry.matchAll(/<author>\s*<name>([\s\S]*?)<\/name>/g)];
    const authors = authorMatches.map((m) => decodeXmlEntities(m[1]));
    const pdfMatch = entry.match(/<link[^>]*title="pdf"[^>]*href="([^"]+)"/i);
    const doi = extractXmlTag(entry, "arxiv:doi");
    const arxivId = idUrl ? idUrl.split("/abs/")[1] || idUrl : null;
    results.push({
      source: "arxiv",
      sources: ["arxiv"],
      title,
      authors,
      year,
      type: "preprint",
      venue: "arXiv",
      doi: normalizeDoi(doi) || (arxivId ? `10.48550/arXiv.${arxivId.replace(/v\d+$/i, "")}` : null),
      arxivId,
      url: idUrl,
      oaPdfUrl: pdfMatch ? pdfMatch[1] : null,
      isOpenAccess: true,
      citedByCount: null,
      isRetracted: null,
      retractionStatus: UNKNOWN_RETRACTION_STATUS,
      abstract: summary,
      verificationStatus: "VERIFIED_PREPRINT",
    });
  }
  return results;
}

async function searchArxiv(opts) {
  const params = new URLSearchParams({
    search_query: formatArxivQuery(opts.query),
    start: "0",
    max_results: String(opts.limit),
  });
  if (opts.sort === "recent") {
    params.set("sortBy", "submittedDate");
    params.set("sortOrder", "descending");
  }
  const xml = await fetchText(
    `https://export.arxiv.org/api/query?${params.toString()}`,
    opts.timeoutMs,
    "application/atom+xml, application/xml, text/xml",
    buildHttpReqOpts(opts)
  );
  return parseArxivEntries(xml, opts);
}

export function mapEuropePmcResult(r, sourceTag = "europepmc") {
  const pubTypes = Array.isArray(r.pubTypeList?.pubType)
    ? r.pubTypeList.pubType.join(", ")
    : r.pubType || "";
  const venue =
    r.journalTitle ||
    r.journalInfo?.journal?.title ||
    r.bookOrReportDetails?.publisher ||
    (r.source === "PPR" ? "Preprint Repository" : null);
  const isPreprint = isPreprintVenueOrType(pubTypes, venue, r.source);
  const authors = r.authorString
    ? r.authorString.split(",").map((s) => s.trim()).filter(Boolean)
    : [];
  const oaPdfUrl = r.pmcid
    ? `https://europepmc.org/backend/ptpmcrender.fcgi?accid=${r.pmcid}&blobtype=pdf`
    : null;
  return {
    source: sourceTag,
    sources: [sourceTag],
    title: r.title || null,
    authors,
    year: r.pubYear ? Number.parseInt(r.pubYear, 10) : null,
    type: pubTypes || null,
    venue,
    doi: normalizeDoi(r.doi),
    pmid: r.pmid || null,
    pmcid: r.pmcid || null,
    url: r.doi
      ? `https://doi.org/${normalizeDoi(r.doi)}`
      : r.pmcid
        ? `https://europepmc.org/article/PMC/${r.pmcid.replace(/^PMC/i, "")}`
        : null,
    oaPdfUrl,
    isOpenAccess: r.isOpenAccess === "Y",
    citedByCount: r.citedByCount ?? null,
    isRetracted: null,
    retractionStatus: UNKNOWN_RETRACTION_STATUS,
    abstract: r.abstractText
      ? decodeXmlEntities(String(r.abstractText).replace(/<[^<>]{0,2048}>/g, " "))
      : null,
    verificationStatus: isPreprint ? "VERIFIED_PREPRINT" : "VERIFIED_API",
  };
}

async function runEuropePmcQuery(query, opts, sourceTag = "europepmc") {
  let finalQuery = query;
  if (opts.yearFrom || opts.yearTo) {
    const from = opts.yearFrom || 1900;
    const to = opts.yearTo || new Date().getFullYear();
    finalQuery = `(${finalQuery}) AND (PUB_YEAR:[${from} TO ${to}])`;
  }
  if (opts.oaOnly) {
    finalQuery = `(${finalQuery}) AND (OPEN_ACCESS:y)`;
  }

  const runMode = async (resultType) => {
    const params = new URLSearchParams({
      query: finalQuery,
      resultType,
      pageSize: String(opts.limit),
      format: "json",
    });
    if (opts.sort === "citations") {
      params.set("sort", "CITED desc");
    } else if (opts.sort === "recent") {
      params.set("sort", "P_PDATE_D desc");
    }
    const data = await fetchJson(
      `https://www.ebi.ac.uk/europepmc/webservices/rest/search?${params.toString()}`,
      opts.timeoutMs,
      {},
      buildHttpReqOpts(opts)
    );
    return (data.resultList?.result || []).map((r) => mapEuropePmcResult(r, sourceTag));
  };

  try {
    return await runMode("core");
  } catch {
    return await runMode("lite");
  }
}

async function searchEuropePmc(opts) {
  return runEuropePmcQuery(opts.query, opts, "europepmc");
}

async function searchBioRxiv(opts) {
  const query = `(SRC:PPR) AND (PUBLISHER:"bioRxiv" OR PUBLISHER:"medRxiv") AND (${opts.query})`;
  return runEuropePmcQuery(query, opts, "biorxiv");
}

export function parsePubMedArticlesXml(xml) {
  const articles = xml.match(/<PubmedArticle>[\s\S]*?<\/PubmedArticle>/g) || [];
  return articles.map((article) => {
    const pmid = extractXmlTag(article, "PMID");
    const title = extractXmlTag(article, "ArticleTitle");
    const venue = extractXmlTag(article, "Title") || extractXmlTag(article, "ISOAbbreviation");
    const yearRaw =
      extractXmlTag(article.match(/<PubDate>[\s\S]*?<\/PubDate>/i)?.[0] || "", "Year") ||
      extractXmlTag(article.match(/<PubDate>[\s\S]*?<\/PubDate>/i)?.[0] || "", "MedlineDate");
    const yearMatch = yearRaw ? yearRaw.match(/\b(19|20)\d{2}\b/) : null;
    const year = yearMatch ? Number.parseInt(yearMatch[0], 10) : null;

    const authorBlocks = article.match(/<Author\b[^>]*>[\s\S]*?<\/Author>/g) || [];
    const authors = authorBlocks
      .map((ab) => {
        const fore = extractXmlTag(ab, "ForeName");
        const last = extractXmlTag(ab, "LastName");
        const coll = extractXmlTag(ab, "CollectiveName");
        return coll || [fore, last].filter(Boolean).join(" ").trim();
      })
      .filter(Boolean);

    const doiMatch = article.match(/<ArticleId IdType="doi">([^<]+)<\/ArticleId>/i);
    const pmcMatch = article.match(/<ArticleId IdType="pmc">([^<]+)<\/ArticleId>/i);
    const pubTypes = extractAllXmlTags(article, "PublicationType");
    const abstractParts = extractAllXmlTags(article, "AbstractText");
    const doi = doiMatch ? normalizeDoi(doiMatch[1]) : null;
    const pmcid = pmcMatch ? decodeXmlEntities(pmcMatch[1]) : null;
    const isPreprint = isPreprintVenueOrType(pubTypes.join(", "), venue, "");
    const hasPubTypes = pubTypes.length > 0;
    const isPubMedRetracted = pubTypes.some((pt) => /\bretracted publication\b/i.test(pt));
    const isPubMedConcern = pubTypes.some((pt) => /\bexpression of concern\b/i.test(pt));
    const isPubMedErratum = pubTypes.some((pt) => /\bpublished erratum\b/i.test(pt));
    const isRetracted = hasPubTypes ? isPubMedRetracted : null;
    const retractionStatus = !hasPubTypes
      ? UNKNOWN_RETRACTION_STATUS
      : isPubMedRetracted
        ? "retracted"
        : isPubMedConcern
          ? "expression-of-concern"
          : isPubMedErratum
            ? "erratum"
            : "not-retracted";

    return {
      source: "pubmed",
      sources: ["pubmed"],
      title,
      authors,
      year,
      type: pubTypes.join(", ") || "journal-article",
      venue,
      doi,
      pmid,
      pmcid,
      url: doi
        ? `https://doi.org/${doi}`
        : pmid
          ? `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`
          : null,
      oaPdfUrl: pmcid
        ? `https://pmc.ncbi.nlm.nih.gov/articles/${pmcid}/pdf/`
        : null,
      isOpenAccess: Boolean(pmcid),
      citedByCount: null,
      isRetracted,
      retractionStatus,
      abstract: abstractParts.length > 0 ? abstractParts.join(" ") : null,
      verificationStatus: isPreprint ? "VERIFIED_PREPRINT" : "VERIFIED_API",
    };
  });
}

async function searchPubMed(opts) {
  const esearchParams = new URLSearchParams({
    db: "pubmed",
    term: opts.query,
    retmax: String(opts.limit),
    retmode: "json",
  });
  if (opts.yearFrom || opts.yearTo) {
    esearchParams.set("datetype", "pdat");
    esearchParams.set("mindate", String(opts.yearFrom || 1900));
    esearchParams.set("maxdate", String(opts.yearTo || new Date().getFullYear()));
  }
  if (opts.sort === "recent") {
    esearchParams.set("sort", "pub+date");
  }
  const searchData = await fetchJson(
    `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?${esearchParams.toString()}`,
    opts.timeoutMs,
    {},
    buildHttpReqOpts(opts)
  );
  const idList = searchData.esearchresult?.idlist || [];
  if (idList.length === 0) return [];

  const efetchParams = new URLSearchParams({
    db: "pubmed",
    id: idList.join(","),
    retmode: "xml",
  });
  const xml = await fetchText(
    `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?${efetchParams.toString()}`,
    opts.timeoutMs,
    "application/atom+xml, application/xml, text/xml",
    buildHttpReqOpts(opts)
  );
  return parsePubMedArticlesXml(xml);
}

export function mapSemanticScholarPaper(p) {
  if (!p || typeof p !== "object") {
    p = {};
  }
  const ext = p.externalIds && typeof p.externalIds === "object" ? p.externalIds : {};
  const doi = normalizeDoi(typeof ext.DOI === "string" ? ext.DOI : null);
  const arxivId = ext.ArXiv || null;
  const venue = p.venue || null;
  const types = Array.isArray(p.publicationTypes) ? p.publicationTypes.join(", ") : "";
  const isPreprint = isPreprintVenueOrType(types, venue, !venue && arxivId ? "arxiv" : "");
  return {
    source: "semanticscholar",
    sources: ["semanticscholar"],
    title: p.title || null,
    authors: (Array.isArray(p.authors) ? p.authors : []).map((a) => a?.name).filter((n) => typeof n === "string" && n.trim()),
    year: p.year || null,
    type: types || null,
    venue: venue || (arxivId ? "arXiv" : null),
    doi: doi || (arxivId ? `10.48550/arXiv.${arxivId}` : null),
    arxivId,
    pmid: ext.PubMed || null,
    pmcid: ext.PubMedCentral || null,
    url: p.url || (doi ? `https://doi.org/${doi}` : null),
    oaPdfUrl: p.openAccessPdf?.url || null,
    isOpenAccess: Boolean(p.openAccessPdf?.url),
    citedByCount: p.citationCount ?? null,
    isRetracted: null,
    retractionStatus: UNKNOWN_RETRACTION_STATUS,
    abstract: p.abstract || null,
    verificationStatus: isPreprint ? "VERIFIED_PREPRINT" : "VERIFIED_API",
  };
}

async function searchSemanticScholar(opts) {
  const params = new URLSearchParams({
    query: opts.query,
    limit: String(opts.limit),
    fields: "title,authors,year,venue,externalIds,url,openAccessPdf,abstract,citationCount,publicationTypes",
  });
  if (opts.yearFrom || opts.yearTo) {
    params.set("year", `${opts.yearFrom || ""}-${opts.yearTo || ""}`);
  }
  if (opts.oaOnly) {
    params.set("openAccessPdf", "");
  }
  const s2Key = process.env.S2_API_KEY || process.env.SEMANTIC_SCHOLAR_API_KEY;
  const headers = s2Key ? { "x-api-key": s2Key.trim() } : {};
  const data = await fetchJson(
    `https://api.semanticscholar.org/graph/v1/paper/search?${params.toString()}`,
    opts.timeoutMs,
    headers,
    buildHttpReqOpts(opts)
  );
  return (data.data || []).map(mapSemanticScholarPaper);
}

export function mapDoajArticle(entry) {
  const b = entry?.bibjson || {};
  const identifiers = Array.isArray(b.identifier) ? b.identifier : [];
  const doiId = identifiers.find((i) => String(i.type || "").toLowerCase() === "doi")?.id;
  const doi = normalizeDoi(doiId);
  const year = b.year ? Number.parseInt(String(b.year), 10) : null;
  const authors = (b.author || []).map((a) => a?.name).filter(Boolean);
  const links = Array.isArray(b.link) ? b.link : [];
  const pdfLink =
    links.find((l) => /pdf/i.test(l.content_type || "") || /\.pdf(?:$|\?)/i.test(l.url || ""))?.url ||
    null;
  const fulltextLink = links.find((l) => l.type === "fulltext")?.url || links[0]?.url || null;
  const venue = b.journal?.title || null;
  return {
    source: "doaj",
    sources: ["doaj"],
    title: b.title || null,
    authors,
    year: Number.isFinite(year) ? year : null,
    type: "journal-article",
    venue,
    country: b.journal?.country || null,
    doi,
    url: doi ? `https://doi.org/${doi}` : fulltextLink,
    oaPdfUrl: pdfLink,
    isOpenAccess: true,
    citedByCount: null,
    isRetracted: null,
    retractionStatus: UNKNOWN_RETRACTION_STATUS,
    abstract: b.abstract ? decodeXmlEntities(b.abstract) : null,
    verificationStatus: "VERIFIED_API",
  };
}

export function escapeLuceneQuery(raw) {
  return String(raw || "")
    .trim()
    .replace(/([+\-!(){}[\]^"~*?:\\/]|&&|\|\|)/g, "\\$1");
}

async function searchDoaj(opts) {
  let doajQuery = escapeLuceneQuery(opts.query);
  if (opts.country) {
    doajQuery = `(${doajQuery}) AND bibjson.journal.country:${opts.country.toUpperCase()}`;
  }
  if (opts.yearFrom || opts.yearTo) {
    const fromYear = opts.yearFrom || 1900;
    const toYear = opts.yearTo || new Date().getFullYear();
    doajQuery = `(${doajQuery}) AND bibjson.year:[${fromYear} TO ${toYear}]`;
  }
  const url = `https://doaj.org/api/search/articles/${encodeURIComponent(doajQuery)}?pageSize=${Math.min(25, opts.limit * 2)}`;
  const data = await fetchJson(url, opts.timeoutMs, {}, buildHttpReqOpts(opts));
  const mapped = (data.results || []).map(mapDoajArticle);
  const hasYearFilter = Boolean(opts.yearFrom || opts.yearTo);
  const filtered = mapped.filter((item) => {
    if (hasYearFilter && !item.year) return false;
    if (opts.yearFrom && item.year < opts.yearFrom) return false;
    if (opts.yearTo && item.year > opts.yearTo) return false;
    return true;
  });
  // Client-side sort by publication year descending (DOAJ search API rejects ?sort=year:desc with HTTP 400)
  if (opts.sort === "recent" || hasYearFilter) {
    filtered.sort((a, b) => (b.year || 0) - (a.year || 0));
  }
  return filtered.slice(0, opts.limit);
}

const GARUDA_LANG_ONLY_RE =
  /^(?:bahasa\s+indonesia|indonesia|indonesian|english|bahasa\s+inggris|inggris|bilingual|multilingual|arabic|arab)$/i;

const GARUDA_MONTH_OR_ISSUE_RE =
  /(?:^|[\s,/\-\u2013])(?:jan(?:uary|uari)?|feb(?:ruary|ruari)?|mar(?:ch|et)?|apr(?:il)?|may|mei|jun(?:e|i)?|jul(?:y|i)?|aug(?:ust)?|agustus|sep(?:tember)?|oct(?:ober)?|okt(?:ober)?|nov(?:ember)?|dec(?:ember)?|des(?:ember)?|vol(?:ume)?\.?|no\.?|edisi|issue)\b|^\d+$/i;

/**
 * Parse official Indonesian GARUDA portal HTML search cards (garuda.kemdiktisaintek.go.id).
 */
export function parseGarudaHtml(html, opts = {}) {
  const raw = String(html || "");
  const chunks = raw.split(/<div\b[^>]*\bclass=["'][^"']*\barticle-item\b[^"']*["'][^>]*>/i).slice(1);
  if (chunks.length === 0 && !/\b0\s+documents?\b/i.test(raw)) {
    throw new Error(
      `GARUDA HTML layout drift detected (or error response: 0 .article-item cards in ${raw.length}-char response). Search manually: https://garuda.kemdiktisaintek.go.id/documents?q=${encodeURIComponent(opts.query || "")}`
    );
  }
  const results = [];

  for (const card of chunks) {
    const detailMatch = card.match(
      /<a[^>]*href=["'](?:https?:\/\/[^"']*?)?\/documents\/detail\/(\d+)["'][^>]*>([\s\S]*?)<\/a>/i
    );
    if (!detailMatch) continue;
    const detailId = detailMatch[1];
    const title = decodeXmlEntities(detailMatch[2].replace(/<\/?xmp[^<>]{0,256}>/gi, " ").replace(/<[^<>]{0,2048}>/g, " "));
    if (!title) continue;

    const authors = [...card.matchAll(/<a[^>]*class=["'][^"']*author-article[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi)]
      .map((m) => decodeXmlEntities(m[1].replace(/<\/?xmp[^<>]{0,256}>/gi, " ").replace(/<[^<>]{0,2048}>/g, " ")))
      .filter(Boolean);

    const journalMatch = card.match(
      /<a[^>]*class=["'][^"']*\b(?:title-journal|journal-title)\b[^"']*["'][^>]*>([\s\S]*?)<\/a>/i
    );
    const structuredVenue = journalMatch
      ? decodeXmlEntities(journalMatch[1].replace(/<\/?xmp[^<>]{0,256}>/gi, " ").replace(/<[^<>]{0,2048}>/g, " "))
      : null;

    const subtitleMatch = card.match(/<xmp[^>]*class=["']subtitle-article["'][^>]*>([\s\S]*?)<\/xmp>/i);
    const subtitleRaw = subtitleMatch ? decodeXmlEntities(subtitleMatch[1]) : "";
    const anyYearMatch = subtitleRaw.match(/\((\d{4})\)/) || subtitleRaw.match(/\b(19\d{2}|20\d{2})\b/);
    const year = anyYearMatch ? Number.parseInt(anyYearMatch[1], 10) : null;
    // Extract journal name from the leading segment before Vol/Volume/No/(YYYY);
    // strip/skip language labels (e.g. "Bahasa Indonesia"), and fall back to text
    // after "(YYYY): " only when no leading venue exists and the suffix is a journal name (not date/issue).
    const leadingMatch = subtitleRaw.match(
      /^(.*?)(?:\bVol(?:ume)?\.?\s*\d|\bNo\.?\s*\d|\(\s*(?:19|20)\d{2}\s*\))/i
    );
    const cleanedLeading = leadingMatch
      ? leadingMatch[1]
          .replace(/[\s,;:\-\u2013\u2014]+$/, "")
          .replace(/^(?:bahasa\s+indonesia|bahasa\s+inggris|indonesian|english)\s*[:\-\u2013\u2014|]\s*/i, "")
          .trim()
      : "";
    const leadingVenue = GARUDA_LANG_ONLY_RE.test(cleanedLeading) ? "" : cleanedLeading;
    const colonMatch = subtitleRaw.match(/\(\d{4}\)\s*:\s*(.+)$/);
    const afterColon = colonMatch ? colonMatch[1].trim() : "";
    const colonVenue =
      afterColon && !GARUDA_LANG_ONLY_RE.test(afterColon) && !GARUDA_MONTH_OR_ISSUE_RE.test(afterColon)
        ? afterColon
        : "";
    const venue = structuredVenue || (leadingVenue.length >= 2 ? leadingVenue : colonVenue.length >= 2 ? colonVenue : null);
    const issueInfo = subtitleRaw || null;

    if ((opts.yearFrom || opts.yearTo) && !year) continue;
    if (opts.yearFrom && year && year < opts.yearFrom) continue;
    if (opts.yearTo && year && year > opts.yearTo) continue;

    const doiLink = card.match(/https?:\/\/(?:dx\.)?doi\.org\/([^\s"'<>]+)/i);
    const doiText = card.match(/\bDOI:\s*([0-9]+\.[^\s<]+)/i);
    const doi = normalizeDoi(doiLink?.[1] || doiText?.[1] || null);

    const pdfLinkMatch = card.match(/<a[^>]*href=["'](https?:\/\/[^"']+)["'][^>]*>[\s\S]{0,120}?Download\s+Original/i);
    const oaPdfUrl = pdfLinkMatch?.[1] || null;
    if (opts.oaOnly && !oaPdfUrl && !doi) continue;

    const absMatch = card.match(/<xmp[^>]*class=["']abstract-article["'][^>]*>([\s\S]*?)<\/xmp>/i);
    const abstract = absMatch ? decodeXmlEntities(absMatch[1]) : null;
    const detailUrl = `https://garuda.kemdiktisaintek.go.id/documents/detail/${detailId}`;

    results.push({
      source: "garuda",
      sources: ["garuda"],
      title,
      authors,
      year: Number.isFinite(year) ? year : null,
      type: "journal-article",
      venue,
      ...(issueInfo ? { issueInfo } : {}),
      country: "ID",
      doi,
      url: doi ? `https://doi.org/${doi}` : detailUrl,
      oaPdfUrl,
      isOpenAccess: Boolean(oaPdfUrl),
      citedByCount: null,
      isRetracted: null,
      retractionStatus: UNKNOWN_RETRACTION_STATUS,
      abstract,
      verificationStatus: "VERIFIED_API",
    });
    if (opts.limit && results.length >= opts.limit) break;
  }

  return results;
}

async function searchGaruda(opts) {
  const url = `https://garuda.kemdiktisaintek.go.id/documents?q=${encodeURIComponent(opts.query)}`;
  const html = await fetchText(url, opts.timeoutMs, "text/html, application/xhtml+xml", buildHttpReqOpts(opts));
  return parseGarudaHtml(html, opts);
}

export function mapSerpApiGoogleScholar(item) {
  const summary = item.publication_info?.summary || "";
  const authors = Array.isArray(item.publication_info?.authors)
    ? item.publication_info.authors.map((a) => a.name).filter(Boolean)
    : summary
        .split("-")[0]
        ?.split(",")
        .map((s) => s.replace(/…|\.{3}/g, "").trim())
        .filter((s) => s.length > 1 && !/^\d{4}$/.test(s)) || [];
  const yearMatch = summary.match(/\b(19\d{2}|20\d{2})\b/);
  const year = yearMatch ? Number.parseInt(yearMatch[1], 10) : null;
  const pdfRes = (item.resources || []).find((r) => /pdf/i.test(r.file_format || ""));
  const doiMatch = `${item.link || ""} ${item.snippet || ""}`.match(/10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+/);
  return {
    source: "googlescholar",
    sources: ["googlescholar"],
    title: item.title || null,
    authors,
    year,
    type: null,
    venue: summary || null,
    doi: doiMatch ? normalizeDoi(doiMatch[0].replace(/[.,;)]$/, "")) : null,
    url: item.link || null,
    oaPdfUrl: pdfRes?.link || null,
    isOpenAccess: Boolean(pdfRes?.link),
    citedByCount: item.inline_links?.cited_by?.total ?? null,
    isRetracted: null,
    retractionStatus: UNKNOWN_RETRACTION_STATUS,
    abstract: item.snippet || null,
    verificationStatus: "VERIFIED_API",
  };
}

async function searchGoogleScholar(opts) {
  const apiKey = process.env.SERPAPI_API_KEY?.trim();
  const manualUrl = `https://scholar.google.com/scholar?q=${encodeURIComponent(opts.query)}`;
  if (!apiKey) {
    throw new Error(
      `Requires SERPAPI_API_KEY to query Google Scholar legally without CAPTCHA blocking (manual search: ${manualUrl}). Use openalex, crossref, doaj, or garuda for key-free discovery.`
    );
  }
  const params = new URLSearchParams({
    engine: "google_scholar",
    q: opts.query,
    num: String(Math.min(20, opts.limit)),
    api_key: apiKey,
  });
  if (opts.yearFrom) params.set("as_ylo", String(opts.yearFrom));
  if (opts.yearTo) params.set("as_yhi", String(opts.yearTo));
  if (opts.sort === "recent") params.set("scisbd", "1");

  const data = await fetchJson(
    `https://serpapi.com/search.json?${params.toString()}`,
    opts.timeoutMs,
    {},
    buildHttpReqOpts(opts)
  );
  return (data.organic_results || []).map(mapSerpApiGoogleScholar);
}

async function searchSinta(opts) {
  const manualUrl = `https://sinta.kemdiktisaintek.go.id/journals?q=${encodeURIComponent(opts.query)}`;
  throw new Error(
    `SINTA (sinta.kemdiktisaintek.go.id) blocks automated HTTP clients (403 Forbidden) and lacks an open article search API (manual journal lookup: ${manualUrl}). Use --sources garuda,doaj,openalex --country ID to search SINTA-indexed Indonesian journals automatically.`
  );
}

function normalizeTitleKey(title) {
  return String(title || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function pickBetterVenue(a, b) {
  if (!a) return b;
  if (!b) return a;
  if (/preprint repository/i.test(a) && !/preprint repository/i.test(b)) return b;
  return a.length >= b.length ? a : b;
}

function mergeAuthorsUnion(listA = [], listB = []) {
  const merged = [];
  const seen = new Set();
  for (const rawName of [...(listA || []), ...(listB || [])]) {
    const clean = String(rawName || "").trim();
    if (!clean) continue;
    const normKey = clean.toLowerCase().replace(/\./g, "").replace(/\s+/g, " ");
    if (!seen.has(normKey)) {
      seen.add(normKey);
      merged.push(clean);
    }
  }
  return merged;
}

/**
 * Deduplicate records across sources by DOI (or normalized title + year).
 * Authoritative merge rule: title/type keep Crossref-first order, venue keeps longer
 * non-preprint string via pickBetterVenue, OpenAlex/PubMed/arXiv enrich OA PDF URLs,
 * PMIDs/PMCIDs, and abstracts, and authors combine as a deduplicated union.
 */
export function deduplicateResults(items) {
  const byKey = new Map();
  const output = [];

  for (const item of items) {
    const key = item.doi
      ? `doi:${item.doi.toLowerCase()}`
      : item.title
        ? `title:${normalizeTitleKey(item.title)}:${item.year || ""}`
        : `idx:${output.length}`;

    const existing = byKey.get(key);
    if (!existing) {
      const initialRetraction = inferRetractionState(item);
      const cloned = {
        ...item,
        authors: mergeAuthorsUnion(item.authors, []),
        sources: [...new Set(item.sources || (item.source ? [item.source] : []))],
        isRetracted: initialRetraction.isRetracted,
        retractionStatus: initialRetraction.retractionStatus,
        ...(initialRetraction.updateNotices.length > 0 ? { updateNotices: initialRetraction.updateNotices } : {}),
      };
      byKey.set(key, cloned);
      output.push(cloned);
      continue;
    }

    const mergedSources = new Set([
      ...(existing.sources || []),
      ...(item.sources || (item.source ? [item.source] : [])),
    ]);
    existing.sources = [...mergedSources];
    existing.authors = mergeAuthorsUnion(existing.authors, item.authors);
    existing.venue = pickBetterVenue(existing.venue, item.venue);
    existing.year = existing.year || item.year;
    existing.doi = existing.doi || item.doi;
    existing.pmid = existing.pmid || item.pmid;
    existing.pmcid = existing.pmcid || item.pmcid;
    existing.arxivId = existing.arxivId || item.arxivId;
    existing.openalexId = existing.openalexId || item.openalexId;
    existing.oaPdfUrl = existing.oaPdfUrl || item.oaPdfUrl;
    existing.isOpenAccess = Boolean(existing.isOpenAccess || item.isOpenAccess);
    const mergedRetraction = mergeRetractionStates([existing, item]);
    existing.isRetracted = mergedRetraction.isRetracted;
    existing.retractionStatus = mergedRetraction.retractionStatus;
    if (mergedRetraction.updateNotices.length > 0) {
      existing.updateNotices = mergedRetraction.updateNotices;
    }
    existing.citedByCount =
      Math.max(existing.citedByCount ?? -1, item.citedByCount ?? -1) >= 0
        ? Math.max(existing.citedByCount ?? 0, item.citedByCount ?? 0)
        : null;
    if ((item.abstract?.length || 0) > (existing.abstract?.length || 0)) {
      existing.abstract = item.abstract;
    }
    if (
      existing.verificationStatus === "VERIFIED_PREPRINT" &&
      item.verificationStatus === "VERIFIED_API" &&
      !isPreprintVenueOrType(existing.type || item.type, existing.venue, "")
    ) {
      existing.verificationStatus = "VERIFIED_API";
    }
  }

  return output;
}

export async function verifyDoi(rawDoi, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const doi = normalizeDoi(rawDoi);
  if (!doi) throw new Error("Invalid or empty DOI.");

  const checks = { doi, crossref: null, openalex: null, errors: [] };

  await Promise.all([
    fetchJson(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, timeoutMs)
      .then((d) => {
        checks.crossref = mapCrossrefItem(d.message);
      })
      .catch((err) => checks.errors.push({ source: "crossref", error: err.message })),
    fetchJson(
      (() => {
        const u = new URL(`https://api.openalex.org/works/https://doi.org/${encodeURIComponent(doi)}`);
        appendOpenAlexAuthParams(u.searchParams);
        return u.toString();
      })(),
      timeoutMs
    )
      .then((w) => {
        checks.openalex = mapOpenAlexWork(w);
      })
      .catch((err) => checks.errors.push({ source: "openalex", error: err.message })),
  ]);

  const verified = Boolean(checks.crossref || checks.openalex);
  const mergedRetraction = verified
    ? mergeRetractionStates([checks.crossref, checks.openalex].filter(Boolean))
    : { isRetracted: null, retractionStatus: UNKNOWN_RETRACTION_STATUS, updateNotices: [] };
  const isRetracted = mergedRetraction.isRetracted;
  const retractionStatus = mergedRetraction.retractionStatus;
  // Deterministic merge order: Crossref (authoritative publisher/title/venue) enriched by OpenAlex.
  const mergeCandidates = [checks.crossref, checks.openalex].filter(Boolean);
  const mergedBase = mergeCandidates.length > 0 ? deduplicateResults(mergeCandidates)[0] : null;
  if (mergedBase && checks.crossref?.title) {
    mergedBase.title = checks.crossref.title;
  }
  const mergedIsPreprint = mergedBase
    ? isPreprintVenueOrType(mergedBase.type, mergedBase.venue, "")
    : false;
  const verificationStatus = !verified
    ? "UNVERIFIED"
    : mergedIsPreprint
      ? "VERIFIED_PREPRINT"
      : "VERIFIED_API";
  const merged = mergedBase
    ? {
        ...mergedBase,
        isRetracted,
        retractionStatus,
        ...(mergedRetraction.updateNotices.length > 0 ? { updateNotices: mergedRetraction.updateNotices } : {}),
        verificationStatus,
      }
    : null;

  return withUntrustedContentMeta({
    doi,
    verified,
    isRetracted,
    retractionStatus,
    ...(mergedRetraction.updateNotices.length > 0 ? { updateNotices: mergedRetraction.updateNotices } : {}),
    verificationStatus,
    merged,
    crossref: checks.crossref,
    openalex: checks.openalex,
    errors: checks.errors,
  });
}

export async function traceCitations(rawOpts) {
  const opts = {
    direction: "both",
    limit: 5,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    ...rawOpts,
  };
  opts.limit = Math.max(1, Math.min(25, Number(opts.limit) || 5));
  opts.timeoutMs = Math.max(1000, Math.min(60000, Number(opts.timeoutMs) || DEFAULT_TIMEOUT_MS));
  const doi = normalizeDoi(opts.doi);
  if (!doi) throw new Error("Invalid or empty DOI.");

  const seedUrl = new URL(`https://api.openalex.org/works/https://doi.org/${encodeURIComponent(doi)}`);
  appendOpenAlexAuthParams(seedUrl.searchParams);
  const seed = await fetchJson(seedUrl.toString(), opts.timeoutMs);

  const seedSummary = mapOpenAlexWork(seed);
  const citedBy = [];
  const references = [];
  const errors = [];
  const jobs = [];

  if ((opts.direction === "both" || opts.direction === "cited-by") && seed.cited_by_api_url) {
    try {
      const u = new URL(seed.cited_by_api_url);
      if (u.protocol !== "https:" || u.host.toLowerCase() !== "api.openalex.org") {
        throw createSsrfError(
          `URL cited-by ke host "${u.host || "(kosong)"}" (${u.protocol}) ditolak karena hanya https://api.openalex.org yang diizinkan`
        );
      }
      u.searchParams.set("per-page", String(opts.limit));
      u.searchParams.set("sort", "cited_by_count:desc");
      appendOpenAlexAuthParams(u.searchParams);
      jobs.push(
        fetchJson(u.toString(), opts.timeoutMs)
          .then((d) => citedBy.push(...(d.results || []).map(mapOpenAlexWork)))
          .catch((err) => errors.push({ direction: "cited-by", error: err.message }))
      );
    } catch (err) {
      errors.push({ direction: "cited-by", error: err?.message || String(err) });
    }
  }

  if (
    (opts.direction === "both" || opts.direction === "references") &&
    Array.isArray(seed.referenced_works) &&
    seed.referenced_works.length > 0
  ) {
    const ids = seed.referenced_works
      .slice(0, opts.limit)
      .map((id) => id.replace(/^https?:\/\/openalex\.org\//i, ""));
    const params = new URLSearchParams({
      filter: `openalex:${ids.join("|")}`,
      "per-page": String(opts.limit),
    });
    appendOpenAlexAuthParams(params);
    jobs.push(
      fetchJson(`https://api.openalex.org/works?${params.toString()}`, opts.timeoutMs)
        .then((d) => references.push(...(d.results || []).map(mapOpenAlexWork)))
        .catch((err) => errors.push({ direction: "references", error: err.message }))
    );
  }

  await Promise.all(jobs);
  return withUntrustedContentMeta({
    doi,
    seed: seedSummary,
    direction: opts.direction,
    citedBy,
    references,
    errors,
  });
}

export function extractTextFromEuropePmcXml(xml) {
  const cleaned = String(xml || "")
    .replace(/<front>[\s\S]*?<\/front>/i, "")
    .replace(/<back>[\s\S]*?<\/back>/i, "");
  const parts = [];
  const blockRe = /<(title|p)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi;
  for (const m of cleaned.matchAll(blockRe)) {
    const tag = m[1].toLowerCase();
    const text = decodeXmlEntities(m[2].replace(/<[^<>]{0,2048}>/g, " "));
    if (!text) continue;
    parts.push(tag === "title" ? `\n## ${text}\n` : text);
  }
  return parts.join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
}

function extractBlocksFromHtmlFragment(fragment) {
  const cleaned = String(fragment || "").replace(
    /<(script|style|noscript|template|dialog|form|nav|header|footer|aside)\b[^>]*>[\s\S]*?<\/\1>/gi,
    " "
  );
  const blocks = [];
  for (const m of cleaned.matchAll(/<(h[1-4]|p|li)(\s[^>]*)?>([\s\S]*?)<\/\1>/gi)) {
    const tag = m[1].toLowerCase();
    const attrs = m[2] || "";
    if (
      /\bhidden\b/i.test(attrs) ||
      /\baria-hidden\s*=\s*["']?true["']?/i.test(attrs) ||
      /\bclass\s*=\s*["'][^"']*\b(?:sr-only|modal|modal-body|ltx_page_navbar|ltx_page_footer)\b/i.test(
        attrs
      )
    ) {
      continue;
    }
    const txt = decodeXmlEntities(m[3].replace(/<[^<>]{0,2048}>/g, " "));
    if (!txt || txt.length < 3) continue;
    blocks.push(tag.startsWith("h") ? `\n## ${txt}\n` : txt);
  }
  return blocks.join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function extractTextFromHtml(html) {
  const raw = String(html || "");
  for (const containerRe of [
    /<article\b[^>]*>([\s\S]*)<\/article>/i,
    /<main\b[^>]*>([\s\S]*)<\/main>/i,
  ]) {
    const match = raw.match(containerRe);
    if (match) {
      const containerText = extractBlocksFromHtmlFragment(match[1]);
      if (containerText.length >= 200) return containerText;
    }
  }
  return extractBlocksFromHtmlFragment(raw);
}

async function buildOaTextResponse({ doi, pmcid, arxivId, title, oaPdfUrl, scope, rawText, section, maxChars }) {
  const { sliceTextBySection } = await loadPdfExtractModule();
  const sliced = sliceTextBySection(rawText, section, maxChars);
  return withUntrustedContentMeta({
    doi,
    pmcid,
    arxivId,
    title,
    oaPdfUrl,
    scope,
    sectionsDetected: sliced.sectionsDetected,
    sectionRequested: sliced.sectionRequested,
    sectionMatched: sliced.sectionMatched,
    ...(sliced.sectionWarning ? { sectionWarning: sliced.sectionWarning } : {}),
    totalChars: sliced.totalChars,
    truncated: sliced.truncated,
    text: sliced.text,
  });
}

/**
 * Retrieve open-access full text from Europe PMC XML, arXiv HTML,
 * or (when withPdf is enabled) OA PDF download + extraction, falling back to verified abstract.
 */
export async function fetchOaText(rawOpts) {
  const opts = {
    section: null,
    maxChars: 60000,
    withPdf: false,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    ...rawOpts,
  };
  const maxChars = Math.max(500, Math.min(200000, Number(opts.maxChars) || 60000));
  const timeoutMs = Math.max(1000, Math.min(60000, Number(opts.timeoutMs) || DEFAULT_TIMEOUT_MS));
  const oaReqOpts = {
    sleepFn: opts._sleepFn,
    maxTotalRetryWaitMs: opts.maxRetryWaitMs ?? DEFAULT_MULTI_SOURCE_RETRY_WAIT_MS,
  };

  let doi = normalizeDoi(opts.doi);
  let pmcid = opts.pmcid ? opts.pmcid.trim().toUpperCase() : null;
  let arxivId = opts.arxivId ? opts.arxivId.trim().replace(/^arXiv:/i, "") : null;
  let metadata = null;

  if (doi && !arxivId) {
    const arxivMatch = doi.match(/^10\.48550\/arXiv\.(.+)$/i);
    if (arxivMatch) arxivId = arxivMatch[1];
  }

  if (doi && !pmcid) {
    try {
      const oaUrl = new URL(`https://api.openalex.org/works/https://doi.org/${encodeURIComponent(doi)}`);
      appendOpenAlexAuthParams(oaUrl.searchParams);
      const oaWork = await fetchJson(oaUrl.toString(), timeoutMs, {}, oaReqOpts);
      metadata = mapOpenAlexWork(oaWork);
      pmcid = metadata.pmcid || pmcid;
    } catch {
      // Fallback via Europe PMC by DOI if OpenAlex failed or lacked PMCID
    }
    if (!pmcid) {
      try {
        const epmc = await runEuropePmcQuery(`DOI:"${doi}"`, {
          limit: 1,
          timeoutMs,
          _sleepFn: opts._sleepFn,
          maxRetryWaitMs: oaReqOpts.maxTotalRetryWaitMs,
        });
        if (epmc[0]) {
          metadata = metadata || epmc[0];
          pmcid = epmc[0].pmcid || pmcid;
        }
      } catch {
        // Continue to remaining OA avenues
      }
    }
  }

  if (pmcid) {
    try {
      const xml = await fetchText(
        `https://www.ebi.ac.uk/europepmc/webservices/rest/${encodeURIComponent(pmcid)}/fullTextXML`,
        timeoutMs,
        undefined,
        oaReqOpts
      );
      const text = extractTextFromEuropePmcXml(xml);
      if (text.length >= 50) {
        return await buildOaTextResponse({
          doi: doi || metadata?.doi || null,
          pmcid,
          arxivId,
          title: metadata?.title || null,
          oaPdfUrl: `https://europepmc.org/backend/ptpmcrender.fcgi?accid=${pmcid}&blobtype=pdf`,
          scope: "FULL_TEXT_XML",
          rawText: text,
          section: opts.section,
          maxChars,
        });
      }
    } catch {
      // Fall through to arXiv or abstract fallback
    }
  }

  if (arxivId) {
    try {
      const html = await fetchText(
        `https://arxiv.org/html/${encodeURIComponent(arxivId)}`,
        timeoutMs,
        "text/html, application/xhtml+xml",
        oaReqOpts
      );
      const htmlText = extractTextFromHtml(html);
      if (htmlText.length >= 200) {
        return await buildOaTextResponse({
          doi: doi || `10.48550/arXiv.${arxivId.replace(/v\d+$/i, "")}`,
          pmcid,
          arxivId,
          title: metadata?.title || null,
          oaPdfUrl: `https://arxiv.org/pdf/${arxivId}`,
          scope: "FULL_TEXT_HTML",
          rawText: htmlText,
          section: opts.section,
          maxChars,
        });
      }
    } catch {
      // Fall back to arXiv Atom abstract
    }
    try {
      const xml = await fetchText(
        `https://export.arxiv.org/api/query?id_list=${encodeURIComponent(arxivId)}`,
        timeoutMs,
        undefined,
        oaReqOpts
      );
      const entries = parseArxivEntries(xml);
      if (entries[0]) {
        metadata = metadata || entries[0];
      }
    } catch {
      // Ignore if unreachable
    }
  }

  let pdfFallbackNote = null;
  const candidatePdfUrl =
    opts.pdfUrl ||
    metadata?.oaPdfUrl ||
    (arxivId ? `https://arxiv.org/pdf/${arxivId}` : null) ||
    (pmcid ? `https://europepmc.org/backend/ptpmcrender.fcgi?accid=${pmcid}&blobtype=pdf` : null);

  if (opts.withPdf && candidatePdfUrl) {
    try {
      const pdfBuf = await fetchPdfBuffer(
        candidatePdfUrl,
        timeoutMs,
        resolveResourceLimits().maxOaPdfBytes,
        2,
        opts._sleepFn || sleep,
        oaReqOpts.maxTotalRetryWaitMs,
        { lookupFn: opts._lookupFn }
      );
      const { extractPdfTextFromBuffer } = await loadPdfExtractModule();
      const extracted = extractPdfTextFromBuffer(pdfBuf, {
        filePath: candidatePdfUrl,
        section: opts.section,
        maxChars,
      });
      if (extracted.extractionStatus === "extracted_ok" && extracted.text.length >= 50) {
        return withUntrustedContentMeta({
          doi: doi || metadata?.doi || null,
          pmcid,
          arxivId,
          title: metadata?.title || null,
          oaPdfUrl: candidatePdfUrl,
          scope: "FULL_TEXT_PDF",
          pdfBackend: extracted.backend,
          toUnicodeCmapsFound: extracted.toUnicodeCmapsFound,
          sectionsDetected: extracted.sectionsDetected,
          sectionRequested: extracted.sectionRequested,
          sectionMatched: extracted.sectionMatched,
          totalChars: extracted.totalChars,
          truncated: extracted.truncated,
          text: extracted.text,
        });
      }
      pdfFallbackNote = `PDF extracted status: ${extracted.extractionStatus} (${extracted.recommendedAction})`;
    } catch (err) {
      pdfFallbackNote = `OA PDF fetch failed: ${err?.message || String(err)}`;
    }
  }

  const fallbackText = metadata?.abstract || "";
  return withUntrustedContentMeta({
    doi: doi || metadata?.doi || null,
    pmcid,
    arxivId,
    title: metadata?.title || null,
    oaPdfUrl: candidatePdfUrl,
    scope: fallbackText ? "ABSTRACT_ONLY" : "UNAVAILABLE",
    totalChars: fallbackText.length,
    truncated: fallbackText.length > maxChars,
    ...(pdfFallbackNote ? { pdfFallbackNote } : {}),
    text: fallbackText.slice(0, maxChars),
  });
}

function escapeBibtex(str) {
  return String(str || "").replace(/[{}]/g, "");
}

function normalizeItemFieldStr(val) {
  return typeof val === "string" ? val : val === null || val === undefined ? "" : String(val);
}

function normalizeItemAuthors(authors) {
  if (!Array.isArray(authors)) return [];
  return authors
    .map((a) => (typeof a === "string" ? a.trim() : a === null || a === undefined ? "" : String(a).trim()))
    .filter(Boolean);
}

function makeUniqueCiteKey(item, idx, usedKeys) {
  const safeAuthors = normalizeItemAuthors(item?.authors);
  const firstAuthor = safeAuthors[0] || "unknown";
  const tokens = firstAuthor.trim().split(/\s+/).filter(Boolean);
  const lastToken = tokens[tokens.length - 1] || "unknown";
  const surnameToken =
    tokens.length >= 2 && /^[a-z]{1,2}\.?$/i.test(lastToken) ? tokens[0] : lastToken;
  const authorKey = surnameToken.toLowerCase().replace(/[^a-z0-9]/g, "") || "ref";
  const year = item?.year || "nd";
  const titleWord =
    normalizeItemFieldStr(item?.title)
      .toLowerCase()
      .split(/\s+/)
      .find((w) => w.length > 3 && /^[a-z0-9]+$/i.test(w)) || `item${idx + 1}`;
  const base = `${authorKey}${year}${titleWord}`;
  if (!usedKeys.has(base)) {
    usedKeys.add(base);
    return base;
  }
  const suffixes = "bcdefghijklmnopqrstuvwxyz";
  for (const ch of suffixes) {
    const candidate = `${base}${ch}`;
    if (!usedKeys.has(candidate)) {
      usedKeys.add(candidate);
      return candidate;
    }
  }
  let n = 2;
  while (usedKeys.has(`${base}_${n}`)) n++;
  const numbered = `${base}_${n}`;
  usedKeys.add(numbered);
  return numbered;
}

export function toBibtex(items) {
  const usedKeys = new Set();
  return (Array.isArray(items) ? items : [])
    .filter((item) => item && typeof item === "object")
    .map((item, idx) => {
      const isPreprint = item.verificationStatus === "VERIFIED_PREPRINT";
      const isConf = /proceeding|conference/i.test(normalizeItemFieldStr(item.type));
      const entryType = isPreprint ? "misc" : isConf ? "inproceedings" : "article";
      const key = makeUniqueCiteKey(item, idx, usedKeys);
      const authors = normalizeItemAuthors(item.authors);
      const titleStr = normalizeItemFieldStr(item.title);
      const venueStr = normalizeItemFieldStr(item.venue);
      const fields = [];
      if (titleStr) fields.push(`  title = {${escapeBibtex(titleStr)}}`);
      if (authors.length) fields.push(`  author = {${escapeBibtex(authors.join(" and "))}}`);
      if (item.year) fields.push(`  year = {${item.year}}`);
      if (venueStr) {
        const venueField =
          entryType === "inproceedings" ? "booktitle" : entryType === "article" ? "journal" : "howpublished";
        fields.push(`  ${venueField} = {${escapeBibtex(venueStr)}}`);
      }
      if (item.doi) fields.push(`  doi = {${item.doi}}`);
      if (item.arxivId) fields.push(`  eprint = {${item.arxivId}}`);
      if (item.url) fields.push(`  url = {${item.url}}`);
      fields.push(`  note = {Verification: ${item.verificationStatus || "UNVERIFIED"}}`);
      return `@${entryType}{${key},\n${fields.join(",\n")}\n}`;
    })
    .join("\n\n");
}

export function toRis(items) {
  return (Array.isArray(items) ? items : [])
    .filter((item) => item && typeof item === "object")
    .map((item) => {
      const isConf = /proceeding|conference/i.test(normalizeItemFieldStr(item.type));
      const ty = item.verificationStatus === "VERIFIED_PREPRINT" ? "ELEC" : isConf ? "CONF" : "JOUR";
      const lines = [`TY  - ${ty}`];
      const titleStr = normalizeItemFieldStr(item.title);
      const venueStr = normalizeItemFieldStr(item.venue);
      if (titleStr) lines.push(`TI  - ${titleStr}`);
      for (const a of normalizeItemAuthors(item.authors)) lines.push(`AU  - ${a}`);
      if (item.year) lines.push(`PY  - ${item.year}`);
      if (venueStr) lines.push(`JO  - ${venueStr}`);
      if (item.doi) lines.push(`DO  - ${item.doi}`);
      if (item.url) lines.push(`UR  - ${item.url}`);
      lines.push(`N1  - Verification: ${item.verificationStatus || "UNVERIFIED"}`);
      lines.push("ER  - ");
      return lines.join("\n");
    })
    .join("\n\n");
}

const APA_PARTICLES = new Set([
  "van", "von", "de", "del", "der", "den", "ten", "ter",
  "la", "le", "los", "las", "di", "da", "dos", "das",
  "bin", "binti", "ibn", "al",
]);

function isApaParticle(tok) {
  const clean = String(tok || "").replace(/,+$/, "").toLowerCase();
  return APA_PARTICLES.has(clean) || /^al-/.test(clean);
}

const UNAMBIGUOUS_CORP_RE =
  /\b(organization|organisation|university|universitas|institute|institut|association|ministry|kementerian|commission|foundation|consortium|committee|council|society|department|agency|collaborat|lembaga|direktorat|bappenas|kemendikbud|kemdiktisaintek|kemenkes|kominfo|otoritas|yayasan|persatuan|himpunan|majelis|mahkamah|pemerintah|parlemen|dpr|mpr|dpd|bpkp|kpu|bawaslu|WHO|IEEE|ACM|UNESCO|BPS|BRIN|LIPI|BPK|KPK|BNPB|BMKG|BPOM)\b/i;

const AMBIGUOUS_CORP_TOKEN_RE =
  /\b(badan|statistik|pusat|dewan|perwakilan|rakyat|nasional|daerah|negeri|riset|inovasi|keuangan|pendidikan|kesehatan|republik|indonesia|balai|biro|komisi|ikatan|asosiasi|center|centre|group)\b/gi;

function isCorporateAuthor(name) {
  const cleaned = String(name || "").trim();
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  if (tokens.length < 2) return false;
  if (UNAMBIGUOUS_CORP_RE.test(cleaned)) return true;
  // Require >=2 ambiguous agency tokens so personal names like "Dewan Pratama" stay personal names
  const ambiguousHits = cleaned.match(AMBIGUOUS_CORP_TOKEN_RE) || [];
  return ambiguousHits.length >= 2;
}

function formatInitialTokens(givenTokens) {
  const out = [];
  for (const rawTok of givenTokens) {
    const tok = rawTok.replace(/,+$/, "").trim();
    if (!tok) continue;
    if (tok.includes("-")) {
      const hyphenParts = tok
        .split("-")
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => `${part[0].toUpperCase()}.`);
      if (hyphenParts.length > 0) {
        out.push(hyphenParts.join("-"));
        continue;
      }
    }
    if (/^(?:[A-Z]{1,3}|(?:[A-Za-z]\.){1,4})$/.test(tok)) {
      const letters = tok.replace(/\./g, "").split("").filter(Boolean);
      for (const ch of letters) out.push(`${ch.toUpperCase()}.`);
    } else {
      out.push(`${tok[0].toUpperCase()}.`);
    }
  }
  return out.join(" ");
}

function formatApaAuthor(name) {
  const cleaned = String(name || "").trim();
  if (!cleaned) return "Unknown";
  if (cleaned.includes(",")) {
    const [rawSurname, ...restParts] = cleaned.split(",");
    let surname = rawSurname.trim();
    const restTokens = restParts.join(" ").trim().split(/\s+/).filter(Boolean);
    const trailingParticles = [];
    while (restTokens.length > 1 && isApaParticle(restTokens[restTokens.length - 1])) {
      trailingParticles.unshift(restTokens.pop());
    }
    if (trailingParticles.length > 0) {
      surname = `${trailingParticles.join(" ")} ${surname}`;
    }
    if (restTokens.length === 0) return surname || "Unknown";
    return `${surname}, ${formatInitialTokens(restTokens)}`;
  }
  if (isCorporateAuthor(cleaned)) {
    return cleaned;
  }
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  if (tokens.length <= 1) return tokens[0] || "Unknown";
  if (/^(?:[A-Z]{1,3}|(?:[A-Za-z]\.){1,4})$/.test(tokens[tokens.length - 1])) {
    const surname = tokens.slice(0, -1).join(" ");
    return `${surname}, ${formatInitialTokens([tokens[tokens.length - 1]])}`;
  }
  let surnameStart = tokens.length - 1;
  while (surnameStart >= 2 && isApaParticle(tokens[surnameStart - 1])) {
    surnameStart--;
  }
  const surname = tokens.slice(surnameStart).join(" ");
  const initials = formatInitialTokens(tokens.slice(0, surnameStart));
  return initials ? `${surname}, ${initials}` : surname;
}

function formatApaAuthorList(authors) {
  if (!Array.isArray(authors) || authors.length === 0) return "Unknown Author";
  const formatted = authors.map(formatApaAuthor);
  if (formatted.length === 1) return formatted[0];
  if (formatted.length === 2) return `${formatted[0]}, & ${formatted[1]}`;
  if (formatted.length <= 20) {
    return `${formatted.slice(0, -1).join(", ")}, & ${formatted[formatted.length - 1]}`;
  }
  return `${formatted.slice(0, 19).join(", ")}, ... ${formatted[formatted.length - 1]}`;
}

export function toApa(items) {
  return (Array.isArray(items) ? items : [])
    .filter((item) => item && typeof item === "object")
    .map((item) => {
      const authorsStr = formatApaAuthorList(normalizeItemAuthors(item.authors));
      const yearStr = item.year || "n.d.";
      const rawTitle = normalizeItemFieldStr(item.title || "Untitled").trim() || "Untitled";
      const punctuatedTitle = /[.?!]$/.test(rawTitle) ? rawTitle : `${rawTitle}.`;
      const rawVenue = normalizeItemFieldStr(item.venue).trim();
      const venueStr = rawVenue ? ` *${rawVenue.replace(/\.$/, "")}*.` : "";
      const locStr = item.doi ? ` https://doi.org/${item.doi}` : item.url ? ` ${item.url}` : "";
      return `${authorsStr} (${yearStr}). ${punctuatedTitle}${venueStr}${locStr}`;
    })
    .join("\n\n");
}

function collectExportItems(payload) {
  if (Array.isArray(payload.results)) return payload.results;
  if ("seed" in payload) return [payload.seed, ...(payload.citedBy || []), ...(payload.references || [])];
  if ("doi" in payload && "verified" in payload) {
    if (payload.merged) return [payload.merged];
    const parts = [payload.crossref, payload.openalex].filter(Boolean);
    const merged = parts.length > 0 ? deduplicateResults(parts)[0] : null;
    return merged ? [{ ...merged, verificationStatus: payload.verificationStatus }] : [];
  }
  return [];
}

function formatRetractionTag(item, isVerify = false) {
  const status = item?.retractionStatus;
  if (item?.isRetracted === true) {
    if (status === "partial-retraction") return isVerify ? " (PARTIAL-RETRACTION WARNING)" : " (PARTIAL-RETRACTION)";
    if (status === "withdrawal") return isVerify ? " (WITHDRAWAL WARNING)" : " (WITHDRAWN)";
    return isVerify ? " (RETRACTED WARNING)" : " (RETRACTED)";
  }
  if (status === "expression-of-concern") return " (EXPRESSION OF CONCERN)";
  if (status === "correction") return " (CORRECTION)";
  if (status === "erratum") return " (ERRATUM)";
  if (status === UNKNOWN_RETRACTION_STATUS || item?.isRetracted === null) {
    return " (retraction: tidak diketahui)";
  }
  return "";
}

function formatTableRows(items) {
  const lines = [
    "| Title | First Author | Year | Venue | DOI / ID | Verification |",
    "|---|---|---|---|---|---|",
  ];
  for (const r of items) {
    const firstAuthor = r.authors?.[0]
      ? `${r.authors[0]}${r.authors.length > 1 ? " et al." : ""}`
      : "N/A";
    const id = r.doi || r.arxivId || r.pmcid || r.pmid || "N/A";
    const title = (r.title || "Untitled").replace(/\|/g, "\\|");
    const venue = (r.venue || r.type || "N/A").replace(/\|/g, "\\|");
    lines.push(
      `| ${title} | ${firstAuthor} | ${r.year || "N/A"} | ${venue} | ${id} | ${r.verificationStatus}${formatRetractionTag(r, false)} |`
    );
  }
  return lines;
}

export function toMarkdown(payload) {
  if ("checks" in payload && "ok" in payload) {
    const coreFailed = !payload.localOk || (Array.isArray(payload.findings) && payload.findings.length > 0);
    const statusLabel = coreFailed
      ? "ISSUES DETECTED"
      : !payload.offline && !payload.networkOk
        ? payload.degraded && payload.probesPassed && !payload.probesPassed.startsWith("0/")
          ? `DEGRADED (${payload.probesPassed})`
          : "ISSUES DETECTED"
        : !payload.pdftotextOk
          ? "DEGRADED (pdftotext missing; pure-js-zlib fallback)"
          : "HEALTHY";
    const localLabel = !payload.localOk
      ? "FAILED"
      : !payload.pdftotextOk
        ? "DEGRADED (core OK; optional pdftotext missing, pure-js-zlib fallback active)"
        : "OK";
    const netLabel = payload.offline
      ? "Skipped (offline)"
      : payload.networkOk
        ? `OK (${payload.probesPassed})`
        : payload.degraded
          ? `DEGRADED (${payload.probesPassed})`
          : `FAILED (${payload.probesPassed || "0/0"})`;
    const lines = [
      `### Achlysia Doctor (${statusLabel})`,
      `- **Local Prerequisites:** ${localLabel} | **Network Reachability:** ${netLabel}`,
      `- **Node.js:** ${payload.node.version} (${payload.node.ok ? "OK" : "Requires >= 18"})`,
      `- **Poppler pdftotext:** ${payload.pdftotext.installed ? payload.pdftotext.detail : "Not installed (pure-Node zlib fallback active)"}`,
      `- **MCP Example Config:** ${payload.mcpConfig.ok ? "Valid JSON" : payload.mcpConfig.detail}`,
      `- **Optional API Env:** \`ACHLYSIA_MAILTO\`=${payload.env.ACHLYSIA_MAILTO}, \`OPENALEX_API_KEY\`=${payload.env.OPENALEX_API_KEY}, \`S2_API_KEY\`=${payload.env.S2_API_KEY}, \`SERPAPI_API_KEY\`=${payload.env.SERPAPI_API_KEY}`,
    ];
    if (Array.isArray(payload.findings) && payload.findings.length > 0) {
      lines.push("", "**Temuan:**");
      for (const f of payload.findings) lines.push(`- ${f}`);
    }
    if (Array.isArray(payload.warnings) && payload.warnings.length > 0) {
      lines.push("", "**Warnings:**");
      for (const w of payload.warnings) lines.push(`- ${w}`);
    }
    if (Array.isArray(payload.networkProbes) && payload.networkProbes.length > 0) {
      lines.push("", "#### Live Source Reachability");
      for (const p of payload.networkProbes) {
        lines.push(`- \`${p.source}\`: ${p.ok ? `OK (${p.status})` : `FAILED (${p.error})`}`);
      }
    }
    return lines.join("\n");
  }

  if ("scope" in payload && "text" in payload) {
    const lines = [
      `### Open-Access Retrieval (${payload.scope})`,
      UNTRUSTED_CONTENT_MARKDOWN_NOTE,
      `- **Title:** ${payload.title || "[N/A]"}`,
      `- **Identifier:** ${payload.doi || payload.pmcid || payload.arxivId || "N/A"}`,
      `- **OA PDF:** ${payload.oaPdfUrl || "None reported"}`,
    ];
    if (payload.sectionMatched) {
      lines.push(`- **Section:** ${payload.sectionMatched}`);
    } else if (Array.isArray(payload.sectionsDetected) && payload.sectionsDetected.length > 0) {
      lines.push(`- **Sections Detected:** ${payload.sectionsDetected.slice(0, 8).join(" | ")}`);
    }
    if (payload.pdfFallbackNote) {
      lines.push(`- **PDF Fallback Note:** ${payload.pdfFallbackNote}`);
    }
    lines.push("", payload.text || "[NO EXTRACTABLE TEXT AVAILABLE]");
    return lines.join("\n");
  }

  if ("seed" in payload) {
    const lines = [
      `### Citation Chain for \`${payload.doi}\``,
      UNTRUSTED_CONTENT_MARKDOWN_NOTE,
      `- **Seed Title:** ${payload.seed.title || "[N/A]"} (${payload.seed.year || "N/A"})`,
      `- **Cited-By Returned:** ${payload.citedBy.length} | **References Returned:** ${payload.references.length}`,
    ];
    if (payload.citedBy.length > 0) {
      lines.push("", "#### Cited By (Newer Works)", ...formatTableRows(payload.citedBy));
    }
    if (payload.references.length > 0) {
      lines.push("", "#### References (Foundational Works)", ...formatTableRows(payload.references));
    }
    return lines.join("\n");
  }

  if ("doi" in payload && "verified" in payload) {
    const parts = [payload.crossref, payload.openalex].filter(Boolean);
    const primary = payload.merged || (parts.length > 0 ? deduplicateResults(parts)[0] : null) || {};
    return [
      `### DOI Verification: \`${payload.doi}\``,
      UNTRUSTED_CONTENT_MARKDOWN_NOTE,
      `- **Status:** ${payload.verificationStatus}${formatRetractionTag(payload, true)}`,
      `- **Retraction Status:** ${payload.retractionStatus || UNKNOWN_RETRACTION_STATUS}`,
      `- **Title:** ${primary.title || "[N/A]"}`,
      `- **Year:** ${primary.year || "[N/A]"}`,
      `- **Venue:** ${primary.venue || "[N/A]"}`,
      `- **OA PDF:** ${primary.oaPdfUrl || "None reported"}`,
    ].join("\n");
  }

  const lines = [
    `### Scholar Search Results for \`${payload.query}\``,
    UNTRUSTED_CONTENT_MARKDOWN_NOTE,
    `- **Sources queried:** ${payload.sourcesQueried.join(", ")}`,
    `- **Total results:** ${payload.results.length}`,
    "",
    ...formatTableRows(payload.results),
  ];
  if (Array.isArray(payload.warnings) && payload.warnings.length > 0) {
    lines.push("", "**Warnings:**");
    for (const w of payload.warnings) {
      lines.push(`- ${w}`);
    }
  }
  if (payload.errors.length > 0) {
    lines.push("", "**Errors:**");
    for (const e of payload.errors) {
      lines.push(`- \`${e.source}\`: ${e.error}`);
    }
  }
  return lines.join("\n");
}

export function formatPayload(payload, format = "json") {
  if (format === "text" && "text" in payload) {
    return `${UNTRUSTED_CONTENT_TEXT_BANNER}\n\n${payload.text || ""}`;
  }
  if (format === "markdown") return toMarkdown(payload);
  if (format === "bibtex") return toBibtex(collectExportItems(payload));
  if (format === "ris") return toRis(collectExportItems(payload));
  if (format === "apa") return toApa(collectExportItems(payload));
  return JSON.stringify(payload, null, 2);
}

export async function searchPapers(rawOpts) {
  const opts = {
    sources: [...DEFAULT_SEARCH_SOURCES],
    country: null,
    limit: 5,
    oaOnly: false,
    brief: false,
    dedupe: true,
    sort: "relevance",
    timeoutMs: DEFAULT_TIMEOUT_MS,
    ...rawOpts,
  };
  if (!opts.query) throw new Error("--query is required for search.");
  opts.limit = Math.max(1, Math.min(25, Number(opts.limit) || 5));
  opts.timeoutMs = Math.max(1000, Math.min(60000, Number(opts.timeoutMs) || DEFAULT_TIMEOUT_MS));

  const runners = {
    openalex: searchOpenAlex,
    crossref: searchCrossref,
    arxiv: searchArxiv,
    europepmc: searchEuropePmc,
    pubmed: searchPubMed,
    semanticscholar: searchSemanticScholar,
    biorxiv: searchBioRxiv,
    doaj: searchDoaj,
    garuda: searchGaruda,
    googlescholar: searchGoogleScholar,
    sinta: searchSinta,
  };

  const perSourceResults = opts.sources.map(() => []);
  const perSourceErrors = opts.sources.map(() => null);
  let completedWithResults = 0;
  const runOpts = {
    ...opts,
    _shouldAbortRetry:
      opts.sources.length > 1
        ? ({ status, attempt, delayMs }) =>
            completedWithResults > 0 && ((status === 429 && attempt >= 1) || (status === 429 && delayMs > 15000))
        : null,
  };
  await Promise.all(
    opts.sources.map(async (src, idx) => {
      const fn = runners[src];
      if (!fn) {
        perSourceErrors[idx] = { source: src, error: `Unsupported source "${src}".` };
        return;
      }
      try {
        const items = await fn(runOpts);
        perSourceResults[idx] = items;
        if (items.length > 0) completedWithResults++;
      } catch (err) {
        perSourceErrors[idx] = { source: src, error: err?.message || String(err) };
      }
    })
  );
  // Flatten in fixed opts.sources order for deterministic search ordering before dedupe
  const rawResults = perSourceResults.flat();
  const errors = perSourceErrors.filter(Boolean);

  const deduped = opts.dedupe ? deduplicateResults(rawResults) : rawResults;
  const results = opts.brief
    ? deduped.map(({ abstract: _abstract, ...compact }) => compact)
    : deduped;
  const warnings =
    errors.length > 0
      ? [
          results.length > 0
            ? `Partial results returned: ${errors.map((e) => `${e.source} (${e.error})`).join("; ")}`
            : `All queried sources failed: ${errors.map((e) => `${e.source} (${e.error})`).join("; ")}`,
        ]
      : [];

  return withUntrustedContentMeta({
    query: opts.query,
    sourcesQueried: opts.sources,
    brief: Boolean(opts.brief),
    deduplicated: Boolean(opts.dedupe),
    timestamp: new Date().toISOString(),
    results,
    errors,
    ...(warnings.length > 0 ? { warnings } : {}),
  });
}

const DOCTOR_REQUIRED_MODULES = [
  "references/modules/forge.md",
  "references/modules/scholar.md",
  "references/modules/lens.md",
  "references/modules/argus.md",
  "references/modules/enchant.md",
  "references/modules/paraphrasing.md",
  "references/modules/scout.md",
];

const DOCTOR_REQUIRED_SCRIPTS = [
  "scripts/scholarly_search.mjs",
  "scripts/skill_router.mjs",
  "scripts/pdf_inspect.mjs",
  "scripts/pdf_extract.mjs",
  "scripts/mcp_server.mjs",
  "scripts/build_adapters.mjs",
  "scripts/resource_limits.mjs",
];

const DOCTOR_REQUIRED_ADAPTERS = [
  "adapters/AGENTS.md",
  "adapters/CLAUDE.md",
  "adapters/.cursor/rules/achlysia.mdc",
  "adapters/SYSTEM_PROMPT_COMPACT.md",
  "adapters/SYSTEM_PROMPT.md",
];

function extractSkillFrontmatterVersion(skillMarkdown) {
  const fm = String(skillMarkdown || "").match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!fm) return null;
  const verMatch = fm[1].match(/^\s*version:\s*["']?([^"'\r\n#]+?)["']?\s*$/m);
  return verMatch ? verMatch[1].trim() : null;
}

/**
 * Probe whether an external pdftotext binary is callable on PATH (Poppler or Xpdf).
 * Poppler >= 0.88 writes version info to stderr and exits 0; Xpdf and older Poppler
 * exit 99 and may write version info to stdout or stderr.
 */
export function probePdftotext(spawnFn = spawnSync, timeoutMs = resolveResourceLimits().pdftotextProbeTimeoutMs) {
  const probe = spawnFn("pdftotext", ["-v"], {
    encoding: "utf8",
    timeout: timeoutMs,
    stdio: ["ignore", "pipe", "pipe"],
  });
  const lines = `${probe?.stderr || ""}\n${probe?.stdout || ""}`
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const versionLine = lines.find((line) => /pdftotext version/i.test(line));
  if (!probe?.error && (probe?.status === 0 || Boolean(versionLine))) {
    return { installed: true, detail: versionLine || lines[0] || "installed" };
  }
  return { installed: false, detail: "not found" };
}

/**
 * Inspect local Achlysia runtime prerequisites and optional live academic endpoints.
 */
export async function runDoctor(rawOpts = {}) {
  const rootDir = rawOpts._rootDir ? path.resolve(rawOpts._rootDir) : ROOT;
  const offline = Boolean(rawOpts.offline);
  const timeoutMs = Math.max(1000, Math.min(15000, Number(rawOpts.timeoutMs) || 5000));
  const majorNode = Number.parseInt(process.versions.node.split(".")[0], 10);
  const nodeOk = Number.isFinite(majorNode) && majorNode >= 18;
  const findings = [];

  if (!nodeOk) {
    findings.push(`Versi Node.js ${process.version} belum memenuhi syarat minimum >= 18.`);
  }

  const pdftotext = rawOpts._pdftotextOverride || probePdftotext(rawOpts._spawnSyncFn);

  let mcpConfig = { ok: false, detail: "missing examples/mcp_config.example.json" };
  try {
    const cfg = JSON.parse(
      fs.readFileSync(path.join(rootDir, "examples", "mcp_config.example.json"), "utf8")
    );
    mcpConfig = {
      ok: Boolean(cfg?.mcpServers?.achlysia?.command),
      detail: "examples/mcp_config.example.json valid",
    };
    if (!mcpConfig.ok) {
      findings.push("Konfigurasi contoh MCP tidak valid: field mcpServers.achlysia.command hilang di examples/mcp_config.example.json.");
    }
  } catch (err) {
    mcpConfig = { ok: false, detail: err?.message || String(err) };
    findings.push(`File contoh konfigurasi MCP bermasalah (examples/mcp_config.example.json): ${mcpConfig.detail}`);
  }

  const skillPath = path.join(rootDir, "SKILL.md");
  const skillExists = fs.existsSync(skillPath);
  if (!skillExists) {
    findings.push("File wajib tidak ditemukan: SKILL.md.");
  }

  const pkgPath = path.join(rootDir, "package.json");
  let packageJsonOk = false;
  let pkgVersion = null;
  if (!fs.existsSync(pkgPath)) {
    findings.push("File wajib tidak ditemukan: package.json.");
  } else {
    try {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
      pkgVersion = pkg?.version ? String(pkg.version).trim() : null;
      packageJsonOk = Boolean(pkgVersion);
      if (!packageJsonOk) {
        findings.push("Field version pada package.json kosong atau tidak ditemukan.");
      }
    } catch (err) {
      findings.push(`File package.json tidak valid: ${err?.message || String(err)}`);
    }
  }

  let skillVersion = null;
  let skillTitleVersion = null;
  if (skillExists) {
    try {
      const skillContent = fs.readFileSync(skillPath, "utf8");
      skillVersion = extractSkillFrontmatterVersion(skillContent);
      const titleMatch = skillContent.match(/^#\s+Achlysia\s+v([0-9]+\.[0-9]+\.[0-9]+[^\s]*)/m);
      skillTitleVersion = titleMatch ? titleMatch[1].trim() : null;
      if (!skillVersion) {
        findings.push("Versi metadata pada SKILL.md tidak ditemukan.");
      }
    } catch (err) {
      findings.push(`Gagal membaca SKILL.md: ${err?.message || String(err)}`);
    }
  }

  let versionMatchOk = Boolean(pkgVersion && skillVersion && pkgVersion === skillVersion);
  if (pkgVersion && skillVersion && pkgVersion !== skillVersion) {
    findings.push(
      `Ketidakcocokan versi: package.json (${pkgVersion}) != SKILL.md (${skillVersion}).`
    );
  }
  if (pkgVersion && skillTitleVersion && pkgVersion !== skillTitleVersion) {
    versionMatchOk = false;
    findings.push(
      `Ketidakcocokan versi judul SKILL.md (v${skillTitleVersion}) dengan package.json (v${pkgVersion}).`
    );
  }

  const missingFiles = [];
  const checkRequiredGroup = (pathsList, label) => {
    const missing = [];
    for (const rel of pathsList) {
      if (!fs.existsSync(path.join(rootDir, rel))) {
        missing.push(rel);
        missingFiles.push(rel);
        findings.push(`${label} wajib tidak ditemukan: ${rel}`);
      }
    }
    return missing;
  };

  const missingModules = checkRequiredGroup(DOCTOR_REQUIRED_MODULES, "Modul");
  const missingScripts = checkRequiredGroup(DOCTOR_REQUIRED_SCRIPTS, "Script inti");
  const missingAdapters = checkRequiredGroup(DOCTOR_REQUIRED_ADAPTERS, "Adapter");

  let pdfExtractImportOk = true;
  if (!missingScripts.includes("scripts/pdf_extract.mjs")) {
    try {
      await import(pathToFileURL(path.join(rootDir, "scripts/pdf_extract.mjs")).href);
    } catch (err) {
      pdfExtractImportOk = false;
      findings.push(
        `Gagal memuat script inti scripts/pdf_extract.mjs: ${err?.message || String(err)}`
      );
    }
  } else {
    pdfExtractImportOk = false;
  }

  const env = {
    ACHLYSIA_MAILTO: process.env.ACHLYSIA_MAILTO ? "set" : "unset",
    OPENALEX_API_KEY: process.env.OPENALEX_API_KEY ? "set" : "unset",
    S2_API_KEY: process.env.S2_API_KEY || process.env.SEMANTIC_SCHOLAR_API_KEY ? "set" : "unset",
    SERPAPI_API_KEY: process.env.SERPAPI_API_KEY ? "set" : "unset",
  };

  const networkProbes = [];
  if (!offline) {
    const targets = [
      ["openalex", "https://api.openalex.org/works?per-page=1"],
      ["crossref", "https://api.crossref.org/works?rows=1"],
      ["doaj", "https://doaj.org/api/search/articles/science?pageSize=1"],
      ["garuda", "https://garuda.kemdiktisaintek.go.id/documents?q=test"],
    ];
    await Promise.all(
      targets.map(async ([source, probeUrl]) => {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(new Error("timeout")), timeoutMs);
          try {
            const res = await fetch(probeUrl, {
              headers: { "User-Agent": getUserAgent() },
              signal: controller.signal,
            });
            networkProbes.push({ source, ok: res.ok, status: res.status });
          } finally {
            clearTimeout(timer);
          }
        } catch (err) {
          networkProbes.push({ source, ok: false, error: err?.message || String(err) });
        }
      })
    );
  }

  const modulesOk = missingModules.length === 0;
  const scriptsOk = missingScripts.length === 0 && pdfExtractImportOk;
  const adaptersOk = missingAdapters.length === 0;
  const checks = {
    skillMd: skillExists,
    packageJson: packageJsonOk,
    modules: modulesOk,
    scripts: scriptsOk,
    adapters: adaptersOk,
    versionMatch: versionMatchOk,
    node: nodeOk,
    mcpConfig: mcpConfig.ok,
    pdftotext: pdftotext.installed,
  };
  const warnings = [...findings];
  if (!pdftotext.installed) {
    warnings.push(
      "Optional dependency Poppler pdftotext is not installed; Lens falls back to pure-js-zlib extraction (degraded mode). Install Poppler (pdftotext) for best multi-column/CID layout extraction."
    );
  }
  const coreLocalOk =
    nodeOk &&
    skillExists &&
    packageJsonOk &&
    modulesOk &&
    scriptsOk &&
    adaptersOk &&
    versionMatchOk &&
    mcpConfig.ok;
  // Core installation integrity is required; missing optional pdftotext marks degraded, not hard failure.
  const localOk = coreLocalOk;
  let networkOk = null;
  let networkDegraded = false;
  let probesPassed = null;
  if (!offline) {
    const passedCount = networkProbes.filter((p) => p.ok).length;
    const totalCount = networkProbes.length;
    probesPassed = `${passedCount}/${totalCount}`;
    networkOk = totalCount > 0 && passedCount === totalCount;
    networkDegraded = passedCount > 0 && passedCount < totalCount;
    if (!networkOk) {
      const failedList = networkProbes
        .filter((p) => !p.ok)
        .map((p) => `${p.source} (${p.status ?? p.error ?? "failed"})`)
        .join(", ");
      warnings.push(`Network probes ${probesPassed} passed; failed: ${failedList}`);
    }
  }
  const ok = offline ? localOk : localOk && networkOk;
  const degraded = (!pdftotext.installed && coreLocalOk) || networkDegraded;
  const status = !ok ? "failed" : degraded ? "degraded" : "healthy";
  return {
    ok,
    status,
    localOk,
    pdftotextOk: pdftotext.installed,
    networkOk,
    degraded,
    probesPassed,
    offline,
    node: { ok: nodeOk, version: process.version },
    pdftotext,
    mcpConfig,
    version: { packageJson: pkgVersion, skillMd: skillVersion, match: versionMatchOk },
    missingFiles,
    findings,
    env,
    checks,
    warnings,
    networkProbes,
  };
}

export async function main(argv = process.argv) {
  const { command, opts } = parseArgs(argv);
  if (command === "help") {
    printHelp();
    return;
  }

  if (command === "doctor") {
    const result = await runDoctor(opts);
    console.log(formatPayload(result, opts.format));
    if (!result.ok) process.exitCode = 2;
    return;
  }

  if (command === "verify") {
    if (!opts.doi) throw new Error("--doi is required for verify.");
    const result = await verifyDoi(opts.doi, opts.timeoutMs);
    console.log(formatPayload(result, opts.format));
    if (!result.verified) process.exitCode = 2;
    return;
  }

  if (command === "citations") {
    if (!opts.doi) throw new Error("--doi is required for citations.");
    const result = await traceCitations(opts);
    console.log(formatPayload(result, opts.format));
    return;
  }

  if (command === "fetch") {
    if (!opts.doi && !opts.pmcid && !opts.arxivId) {
      throw new Error("Provide at least one of --doi, --pmcid, or --arxiv for fetch.");
    }
    const result = await fetchOaText(opts);
    console.log(formatPayload(result, opts.format));
    if (result.scope === "UNAVAILABLE") process.exitCode = 2;
    return;
  }

  if (command === "search") {
    const payload = await searchPapers(opts);
    console.log(formatPayload(payload, opts.format));
    if (payload.results.length === 0 && payload.errors.length === payload.sourcesQueried.length) {
      process.exitCode = 2;
    }
    return;
  }

  throw new Error(`Unknown command: ${command}`);
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  main().catch((err) => {
    console.error(JSON.stringify({ error: err?.message || String(err) }));
    process.exitCode = 1;
  });
}
