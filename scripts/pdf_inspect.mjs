#!/usr/bin/env node
/**
 * Achlysia Lens — Lightweight Zero-Dependency PDF Inspector.
 * Checks PDF header validity, encryption flags, approximate page count,
 * and whether selectable text/font streams exist before deep reading.
 *
 * Usage:
 *   node scripts/pdf_inspect.mjs "<path-to-file.pdf>"
 */

import fs from "node:fs";
import path from "node:path";

function printHelp() {
  console.log(`Achlysia Lens PDF Inspector

Usage:
  node scripts/pdf_inspect.mjs <file.pdf>

Reports JSON metadata (valid PDF header, size, estimated pages, encryption,
and whether selectable text streams or fonts were detected vs likely scan-only).
`);
}

function inspectPdf(filePath) {
  const resolved = path.resolve(filePath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`File not found: ${resolved}`);
  }
  const stat = fs.statSync(resolved);
  if (!stat.isFile()) {
    throw new Error(`Path is not a file: ${resolved}`);
  }

  const buf = fs.readFileSync(resolved);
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
    textLikelihood = "compressed_streams_use_native_reader";
  } else {
    textLikelihood = "likely_image_scan_or_empty";
  }

  return {
    file: resolved,
    sizeBytes: stat.size,
    sizeMB: Number((stat.size / (1024 * 1024)).toFixed(2)),
    isValidPdfHeader: isPdf,
    pdfVersion,
    estimatedPages: estimatedPages === null && hasObjectStreams ? "unknown_compressed_objstm" : estimatedPages ?? 0,
    isEncrypted,
    hasFontObjects,
    hasUncompressedTextOperators: hasTextOperators,
    hasCompressedStreams,
    hasObjectStreams,
    textLikelihood,
    recommendedAction: isEncrypted
      ? "Ask user for an unencrypted PDF or extracted text."
      : typeof estimatedPages === "number" && estimatedPages > 15
        ? "Long PDF: read incrementally by section or delegate chunks via subagent/run_workflow."
        : "Read directly with Antigravity read_file tool.",
  };
}

function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    printHelp();
    process.exit(0);
  }
  const report = inspectPdf(args[0]);
  console.log(JSON.stringify(report, null, 2));
  if (!report.isValidPdfHeader) {
    process.exit(2);
  }
}

try {
  main();
} catch (err) {
  console.error(JSON.stringify({ error: err?.message || String(err) }));
  process.exit(1);
}
