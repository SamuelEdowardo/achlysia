#!/usr/bin/env node
/**
 * Achlysia Lens v1.0.1 — Tool-Agnostic PDF Inspector (Zero-Dependency).
 * Checks PDF header validity, encryption flags, approximate page count,
 * and whether selectable text/font streams exist before extraction/reading.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function printHelp() {
  console.log(`Achlysia Lens PDF Inspector v1.0.1

Usage:
  node scripts/pdf_inspect.mjs <file.pdf>

Reports JSON metadata (valid PDF header, size, estimated pages, encryption,
and whether selectable text streams or fonts were detected vs likely scan-only).
`);
}

export function inspectPdfBuffer(buf, resolvedPath = "<buffer>") {
  const header = buf.subarray(0, 16).toString("latin1");
  const isPdf = header.startsWith("%PDF-");
  const pdfVersion = isPdf ? header.slice(5, 8) : null;

  const raw = buf.toString("latin1");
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

  return {
    file: resolvedPath,
    sizeBytes: buf.length,
    sizeMB: Number((buf.length / (1024 * 1024)).toFixed(2)),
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
  };
}

export function inspectPdf(filePath) {
  const resolved = path.resolve(filePath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`File not found: ${resolved}`);
  }
  const stat = fs.statSync(resolved);
  if (!stat.isFile()) {
    throw new Error(`Path is not a file: ${resolved}`);
  }
  const buf = fs.readFileSync(resolved);
  return inspectPdfBuffer(buf, resolved);
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  try {
    const args = process.argv.slice(2);
    if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
      printHelp();
    } else {
      const report = inspectPdf(args[0]);
      console.log(JSON.stringify(report, null, 2));
      if (!report.isValidPdfHeader) {
        process.exitCode = 2;
      }
    }
  } catch (err) {
    console.error(JSON.stringify({ error: err?.message || String(err) }));
    process.exitCode = 1;
  }
}
