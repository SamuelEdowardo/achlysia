#!/usr/bin/env node
/**
 * Achlysia Lens v2.1.0 — Cross-Agent PDF Text Extractor (Zero-Dependency).
 * Strategy:
 *   1. Uses system `pdftotext` (Poppler) if installed on PATH for highest fidelity.
 *   2. Falls back to pure Node.js zlib FlateDecode + BT/ET text stream extraction
 *      supporting both (...) literal strings and <HEX> strings (ASCII & UTF-16BE).
 *   3. Measures readability ratio honestly; if custom font CMaps or scans prevent
 *      clean text recovery, reports `needs_host_pdf_reader_or_ocr` instead of noise.
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import { inspectPdfBuffer } from "./pdf_inspect.mjs";

export function printHelp() {
  console.log(`Achlysia Lens PDF Text Extractor v2.1.0

Usage:
  node scripts/pdf_extract.mjs <file.pdf> [options]

Options:
  --pages <start-end>   Page/stream range (e.g. 1-5 or 2)
  --max-chars <n>       Maximum characters to return (default: 30000)
  --format <fmt>        json | text (default: json)
  --pure-js             Skip external pdftotext and use built-in Node zlib fallback
`);
}

export function parseExtractArgs(argv) {
  const args = argv.slice(2);
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    return { help: true };
  }
  const opts = {
    filePath: null,
    maxChars: 30000,
    format: "json",
    pureJs: false,
  };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--pages") {
      opts.pages = args[++i];
    } else if (a === "--max-chars") {
      opts.maxChars = Math.max(500, Math.min(200000, Number.parseInt(args[++i], 10) || 30000));
    } else if (a === "--format") {
      opts.format = (args[++i] || "json").toLowerCase();
    } else if (a === "--pure-js") {
      opts.pureJs = true;
    } else if (!a.startsWith("-") && !opts.filePath) {
      opts.filePath = a;
    } else {
      throw new Error(`Unknown or duplicate argument: ${a}`);
    }
  }
  if (!opts.filePath) throw new Error("Missing <file.pdf> path.");
  return opts;
}

function decodeByteArray(bytes) {
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let out = "";
    for (let i = 2; i + 1 < bytes.length; i += 2) {
      out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    }
    return out;
  }
  return Buffer.from(bytes).toString("latin1");
}

function decodePdfLiteral(raw) {
  const bytes = [];
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch !== "\\") {
      bytes.push(raw.charCodeAt(i) & 0xff);
      continue;
    }
    const next = raw[++i];
    if (next === undefined) break;
    if (next === "n") bytes.push(10);
    else if (next === "r") bytes.push(13);
    else if (next === "t") bytes.push(9);
    else if (next === "b") bytes.push(8);
    else if (next === "f") bytes.push(12);
    else if (next === "(" || next === ")" || next === "\\") bytes.push(next.charCodeAt(0));
    else if (next === "\r" || next === "\n") {
      if (next === "\r" && raw[i + 1] === "\n") i++;
    } else if (/[0-7]/.test(next)) {
      let oct = next;
      if (/[0-7]/.test(raw[i + 1] || "")) oct += raw[++i];
      if (/[0-7]/.test(raw[i + 1] || "")) oct += raw[++i];
      bytes.push(Number.parseInt(oct, 8) & 0xff);
    } else {
      bytes.push(next.charCodeAt(0) & 0xff);
    }
  }
  return decodeByteArray(bytes);
}

function decodePdfHexString(rawHex) {
  const cleaned = rawHex.replace(/\s+/g, "");
  if (!cleaned || !/^[0-9a-fA-F]+$/.test(cleaned)) return "";
  const padded = cleaned.length % 2 === 1 ? `${cleaned}0` : cleaned;
  const bytes = [];
  for (let i = 0; i < padded.length; i += 2) {
    bytes.push(Number.parseInt(padded.slice(i, i + 2), 16));
  }
  return decodeByteArray(bytes);
}

function extractLiteralsFromTextObject(block) {
  const chunks = [];
  let i = 0;
  while (i < block.length) {
    if (block[i] === "(") {
      let depth = 1;
      const start = i + 1;
      i++;
      while (i < block.length && depth > 0) {
        if (block[i] === "\\") {
          i += 2;
          continue;
        }
        if (block[i] === "(") depth++;
        else if (block[i] === ")") depth--;
        i++;
      }
      chunks.push(decodePdfLiteral(block.slice(start, i - 1)));
    } else if (block[i] === "<" && block[i + 1] !== "<") {
      const closeIdx = block.indexOf(">", i + 1);
      if (closeIdx === -1) break;
      chunks.push(decodePdfHexString(block.slice(i + 1, closeIdx)));
      i = closeIdx + 1;
    } else if (block[i] === "<" && block[i + 1] === "<") {
      const dictClose = block.indexOf(">>", i + 2);
      i = dictClose === -1 ? i + 2 : dictClose + 2;
    } else if (
      block.slice(i, i + 2) === "T*" ||
      block.slice(i, i + 2) === "TD" ||
      block.slice(i, i + 2) === "Td"
    ) {
      chunks.push(" ");
      i += 2;
    } else {
      i++;
    }
  }
  return chunks.join("");
}

function parsePageRange(pagesSpec) {
  if (!pagesSpec) return null;
  const m = String(pagesSpec).trim().match(/^(\d+)(?:-(\d+))?$/);
  if (!m) return null;
  const start = Math.max(1, Number.parseInt(m[1], 10));
  const end = Math.max(start, Number.parseInt(m[2] || m[1], 10));
  return { start, end };
}

export function scoreTextReadability(text) {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length === 0) return { meaningfulChars: 0, ratio: 0 };
  const meaningful = cleaned.match(/[A-Za-z0-9.,;:!?'"()\-/%]/g) || [];
  return {
    meaningfulChars: meaningful.length,
    ratio: Number((meaningful.length / cleaned.length).toFixed(2)),
  };
}

export function extractPdfTextFromBuffer(buf, opts = {}) {
  const maxChars = opts.maxChars ?? 30000;
  const info = inspectPdfBuffer(buf, opts.filePath || "<buffer>");
  if (!info.isValidPdfHeader) {
    return {
      ...info,
      backend: "pure-js-zlib",
      extractionStatus: "invalid_pdf",
      text: "",
    };
  }
  if (info.isEncrypted) {
    return {
      ...info,
      backend: "pure-js-zlib",
      extractionStatus: "encrypted_pdf",
      text: "",
    };
  }

  const raw = buf.toString("latin1");
  const pageSegments = [];

  // 1. Collect uncompressed BT...ET blocks directly from raw content
  const directBlocks = [];
  for (const m of raw.matchAll(/\bBT\b([\s\S]{1,40000}?)\bET\b/g)) {
    directBlocks.push(m[1]);
  }
  if (directBlocks.length > 0) {
    pageSegments.push(directBlocks.map(extractLiteralsFromTextObject).join("\n"));
  }

  // 2. Decompress FlateDecode streams via built-in zlib (each stream treated as a page/segment chunk)
  const streamRe = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  for (const m of raw.matchAll(streamRe)) {
    const startOffset = m.index ?? 0;
    const dictWindow = raw.slice(Math.max(0, startOffset - 300), startOffset);
    if (!/\/FlateDecode\b/.test(dictWindow)) continue;
    const streamBytes = Buffer.from(m[1], "latin1");
    try {
      const inflated = zlib.inflateSync(streamBytes).toString("latin1");
      const streamBlocks = [];
      for (const bt of inflated.matchAll(/\bBT\b([\s\S]{1,40000}?)\bET\b/g)) {
        streamBlocks.push(bt[1]);
      }
      if (streamBlocks.length > 0) {
        pageSegments.push(streamBlocks.map(extractLiteralsFromTextObject).join("\n"));
      }
    } catch {
      // Skip non-standard or image/predictor-encoded flate streams gracefully
    }
  }

  const range = parsePageRange(opts.pages);
  const selectedSegments = range
    ? pageSegments.slice(range.start - 1, range.end)
    : pageSegments;

  const rawText = selectedSegments
    .join("\n\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const readability = scoreTextReadability(rawText);
  const readable = readability.meaningfulChars >= 20 && readability.ratio >= 0.7;
  const truncated = rawText.length > maxChars;
  const text = readable ? rawText.slice(0, maxChars) : "";

  return {
    ...info,
    backend: "pure-js-zlib",
    pagesRequested: opts.pages || null,
    segmentsTotal: pageSegments.length,
    segmentsSelected: selectedSegments.length,
    extractionStatus: readable ? "extracted_ok" : "needs_host_pdf_reader_or_ocr",
    readability,
    truncated,
    text,
  };
}

function tryPopplerPdftotext(resolvedPath, opts) {
  const args = ["-layout"];
  const range = parsePageRange(opts.pages);
  if (range) {
    args.push("-f", String(range.start), "-l", String(range.end));
  }
  args.push(resolvedPath, "-");
  return execFileSync("pdftotext", args, {
    encoding: "utf8",
    maxBuffer: 10 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });
}

export function extractPdfText(filePath, opts = {}) {
  const resolved = path.resolve(filePath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`File not found: ${resolved}`);
  }
  const buf = fs.readFileSync(resolved);
  const maxChars = opts.maxChars ?? 30000;

  if (!opts.pureJs) {
    try {
      const info = inspectPdfBuffer(buf, resolved);
      if (info.isValidPdfHeader && !info.isEncrypted) {
        const popplerText = tryPopplerPdftotext(resolved, opts).trim();
        const readability = scoreTextReadability(popplerText);
        if (readability.meaningfulChars >= 20) {
          return {
            ...info,
            backend: "pdftotext",
            pagesRequested: opts.pages || null,
            extractionStatus: "extracted_ok",
            readability,
            truncated: popplerText.length > maxChars,
            text: popplerText.slice(0, maxChars),
          };
        }
      }
    } catch {
      // pdftotext not installed or failed; fall back to pure-JS extractor
    }
  }

  return extractPdfTextFromBuffer(buf, { ...opts, filePath: resolved });
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  try {
    const opts = parseExtractArgs(process.argv);
    if (opts.help) {
      printHelp();
    } else {
      const result = extractPdfText(opts.filePath, opts);
      if (opts.format === "text") {
        if (result.extractionStatus === "extracted_ok") {
          console.log(result.text);
        } else {
          console.error(`Extraction status: ${result.extractionStatus} (${result.recommendedAction})`);
          process.exitCode = 2;
        }
      } else {
        console.log(JSON.stringify(result, null, 2));
        if (result.extractionStatus === "invalid_pdf") process.exitCode = 2;
      }
    }
  } catch (err) {
    console.error(JSON.stringify({ error: err?.message || String(err) }));
    process.exitCode = 1;
  }
}
