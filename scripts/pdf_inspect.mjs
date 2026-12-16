#!/usr/bin/env node
/**
 * Achlysia Lens v1.1.0 — Tool-Agnostic PDF Inspector (Zero-Dependency).
 * Checks file size limits before reading into memory, validates PDF headers,
 * flags encryption, counts approximate pages, detects selectable text streams,
 * and marks returned metadata as untrusted third-party data (W011).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createResourceLimitError,
  resolveResourceLimits,
  withUntrustedContentMeta,
} from "./resource_limits.mjs";

export function printHelp() {
  console.log(`Achlysia Lens PDF Inspector v1.1.0

Usage:
  node scripts/pdf_inspect.mjs <file.pdf> [--max-pdf-bytes <bytes>]

Options:
  --max-pdf-bytes <n>   Override max local PDF file size in bytes (default: 26214400 / 25 MiB,
                        or ACHLYSIA_MAX_PDF_BYTES; risk warning: raising increases RAM/OOM risk)

Reports JSON metadata (valid PDF header, size, estimated pages, encryption,
and whether selectable text streams or fonts were detected vs likely scan-only).
`);
}

export function parseInspectArgs(argv) {
  const args = argv.slice(2);
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    return { help: true };
  }
  const opts = { filePath: null, maxPdfBytes: undefined };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--max-pdf-bytes") {
      const parsed = Number.parseInt(args[++i], 10);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new Error(`Invalid --max-pdf-bytes value "${args[i]}". Expected positive integer bytes.`);
      }
      opts.maxPdfBytes = parsed;
    } else if (!a.startsWith("-") && !opts.filePath) {
      opts.filePath = a;
    } else {
      throw new Error(`Unknown or duplicate argument: ${a}`);
    }
  }
  if (!opts.filePath) throw new Error("Missing <file.pdf> path.");
  return opts;
}

export function inspectPdfBuffer(buf, resolvedPath = "<buffer>", opts = {}) {
  const limits = resolveResourceLimits({ maxLocalPdfBytes: opts.maxPdfBytes });
  const safeBuf = Buffer.isBuffer(buf) ? buf : Buffer.from(buf || "", "latin1");
  const header = safeBuf.subarray(0, 16).toString("latin1");
  const isPdf = header.startsWith("%PDF-");
  const pdfVersion = isPdf ? header.slice(5, 8) : null;

  const raw = safeBuf.toString("latin1");
  const hasObjectStreams = /\/ObjStm\b/.test(raw);
  const pageMatches = raw.match(/\/Type\s*\/Page\b(?!s)/g);
  const estimatedPages = pageMatches ? pageMatches.length : null;

  const isEncrypted = /\/Encrypt\b/.test(raw);
  const hasFontObjects = /\/Font\b/.test(raw);
  const hasTextOperators = /\bBT\b[\s\S]{0,400}\b(Tj|TJ)\b/.test(raw);
  const hasCompressedStreams = /\/FlateDecode\b/.test(raw);

  let textLikelihood = "unknown";
  if (isEncrypted) {
    textLikelihood = "encrypted_cannot_inspect";
  } else if (hasTextOperators || hasFontObjects) {
    textLikelihood = "likely_selectable_text";
  } else if (hasCompressedStreams || hasObjectStreams) {
    textLikelihood = "compressed_streams_check_extractor";
  } else {
    textLikelihood = "likely_image_scan_or_empty";
  }

  return withUntrustedContentMeta({
    file: resolvedPath,
    sizeBytes: safeBuf.length,
    sizeMB: Number((safeBuf.length / (1024 * 1024)).toFixed(2)),
    maxLocalPdfBytes: limits.maxLocalPdfBytes,
    isValidPdfHeader: isPdf,
    pdfVersion,
    estimatedPages:
      estimatedPages === null && hasObjectStreams
        ? "unknown_compressed_objstm"
        : (estimatedPages ?? 0),
    isEncrypted,
    hasFontObjects,
    hasUncompressedTextOperators: hasTextOperators,
    hasCompressedStreams,
    hasObjectStreams,
    textLikelihood,
    recommendedAction: isEncrypted
      ? "Encrypted PDF: ask the user for an unencrypted copy or extracted text."
      : typeof estimatedPages === "number" && estimatedPages > 15
        ? "Long PDF: read incrementally by section via host PDF reader or scripts/pdf_extract.mjs (delegate per-paper in parallel if host supports subagents)."
        : "Read via host native PDF reader if supported, or run scripts/pdf_extract.mjs to extract text.",
  });
}

export function inspectPdf(filePath, opts = {}) {
  const resolved = path.resolve(filePath);
  const fsImpl = opts._fsImpl || fs;
  if (!fsImpl.existsSync(resolved)) {
    throw new Error(`File not found: ${resolved}`);
  }
  const stat = fsImpl.statSync(resolved);
  if (!stat.isFile()) {
    throw new Error(`Path is not a file: ${resolved}`);
  }
  const limits = resolveResourceLimits({ maxLocalPdfBytes: opts.maxPdfBytes });
  if (stat.size > limits.maxLocalPdfBytes) {
    throw createResourceLimitError(
      "ERR_PDF_FILE_TOO_LARGE",
      `Ukuran file PDF terlalu besar (${stat.size} byte melebihi batas ${limits.maxLocalPdfBytes} byte). Pecah dokumen atau gunakan --pages/--section pada dokumen tepercaya; bila memang dokumen raksasa yang tepercaya, setel ACHLYSIA_MAX_PDF_BYTES atau --max-pdf-bytes (peringatan: menaikkan batas meningkatkan pemakaian RAM/risiko OOM).`
    );
  }
  const buf = fsImpl.readFileSync(resolved);
  return inspectPdfBuffer(buf, resolved, opts);
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  try {
    const parsed = parseInspectArgs(process.argv);
    if (parsed.help) {
      printHelp();
    } else {
      const report = inspectPdf(parsed.filePath, { maxPdfBytes: parsed.maxPdfBytes });
      console.log(JSON.stringify(report, null, 2));
      if (!report.isValidPdfHeader) {
        process.exitCode = 2;
      }
    }
  } catch (err) {
    console.error(
      JSON.stringify({
        ...(err?.code ? { code: err.code } : {}),
        error: err?.message || String(err),
      })
    );
    process.exitCode = err?.isResourceLimitError ? 2 : 1;
  }
}
