#!/usr/bin/env node
/**
 * Achlysia Lens v1.1.0 — Cross-Agent PDF Text Extractor (Zero-Dependency).
 * Strategy:
 *   1. Uses system `pdftotext` (Poppler) if installed on PATH for highest fidelity.
 *   2. Falls back to pure Node.js zlib FlateDecode + BT/ET text stream extraction
 *      supporting (...) literal strings, <HEX> strings (ASCII & UTF-16BE),
 *      basic /ToUnicode CMap tables (beginbfchar / beginbfrange), and --section slicing.
 *   3. Measures readability ratio honestly; if custom font encodings or scans prevent
 *      clean text recovery, reports `needs_host_pdf_reader_or_ocr` instead of noise.
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import { inspectPdfBuffer } from "./pdf_inspect.mjs";
import {
  UNTRUSTED_CONTENT_TEXT_BANNER,
  createResourceLimitError,
  resolveResourceLimits,
  withUntrustedContentMeta,
} from "./resource_limits.mjs";

export function printHelp() {
  console.log(`Achlysia Lens PDF Text Extractor v1.1.0

Usage:
  node scripts/pdf_extract.mjs <file.pdf> [options]

Options:
  --pages <start-end>     Page/stream range (e.g. 1-5 or 2)
  --section <name>        Extract a matching section (e.g. abstract, methods, results, conclusion)
  --max-chars <n>         Maximum characters to return (default: 60000)
  --brief                 Return metadata, detected sections, and abstract/preview only (saves tokens)
  --format <fmt>          json | text (default: json)
  --pure-js               Skip external pdftotext and use built-in Node zlib fallback
  --max-pdf-bytes <n>     Override max local PDF file size in bytes (default: 26214400 / 25 MiB)
  --max-inflate-bytes <n> Override max cumulative FlateDecode inflate bytes (default: 16777216 / 16 MiB)

Resource Env Overrides (trusted giant documents only; raising increases RAM/OOM risk):
  ACHLYSIA_MAX_PDF_BYTES, ACHLYSIA_MAX_PDF_STREAM_BYTES, ACHLYSIA_MAX_PDF_INFLATE_BYTES,
  ACHLYSIA_MAX_PDF_STREAMS, ACHLYSIA_MAX_PDF_COMPRESSION_RATIO, ACHLYSIA_PDFTOTEXT_TIMEOUT_MS
`);
}

export function parseExtractArgs(argv) {
  const args = argv.slice(2);
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    return { help: true };
  }
  const opts = {
    filePath: null,
    section: null,
    maxChars: 60000,
    brief: false,
    format: "json",
    pureJs: false,
    maxPdfBytes: undefined,
    maxInflateBytes: undefined,
  };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--pages") {
      opts.pages = args[++i];
    } else if (a === "--section") {
      opts.section = args[++i];
    } else if (a === "--max-chars") {
      opts.maxChars = Math.max(500, Math.min(200000, Number.parseInt(args[++i], 10) || 60000));
    } else if (a === "--brief") {
      opts.brief = true;
    } else if (a === "--format") {
      opts.format = (args[++i] || "json").toLowerCase();
    } else if (a === "--pure-js") {
      opts.pureJs = true;
    } else if (a === "--max-pdf-bytes") {
      const parsed = Number.parseInt(args[++i], 10);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new Error(`Invalid --max-pdf-bytes value "${args[i]}". Expected positive integer bytes.`);
      }
      opts.maxPdfBytes = parsed;
    } else if (a === "--max-inflate-bytes") {
      const parsed = Number.parseInt(args[++i], 10);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new Error(`Invalid --max-inflate-bytes value "${args[i]}". Expected positive integer bytes.`);
      }
      opts.maxInflateBytes = parsed;
    } else if (!a.startsWith("-") && !opts.filePath) {
      opts.filePath = a;
    } else {
      throw new Error(`Unknown or duplicate argument: ${a}`);
    }
  }
  if (!opts.filePath) throw new Error("Missing <file.pdf> path.");
  if (opts.pages !== undefined) parsePageRange(opts.pages);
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

function parsePdfLiteralBytes(raw) {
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
  return bytes;
}

function decodePdfLiteral(raw, specificCmap = null) {
  const bytes = parsePdfLiteralBytes(raw);
  if (specificCmap && specificCmap.codeHexLen === 2 && bytes.length > 0) {
    let hits = 0;
    const mapped = [];
    for (const b of bytes) {
      const hexKey = b.toString(16).toUpperCase().padStart(2, "0");
      const val = specificCmap.map.get(hexKey);
      if (val !== undefined) {
        hits++;
        mapped.push(val);
      } else if (b === 32) {
        hits++;
        mapped.push(" ");
      }
    }
    if (hits / bytes.length >= 0.6) {
      return mapped.join("");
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

function decodeCmapTargetHex(hex) {
  const cleaned = String(hex || "").replace(/\s+/g, "");
  if (!cleaned || !/^[0-9a-fA-F]+$/.test(cleaned)) return "";
  if (cleaned.length <= 2) {
    return String.fromCharCode(Number.parseInt(cleaned, 16));
  }
  const padded = cleaned.padStart(Math.ceil(cleaned.length / 4) * 4, "0");
  let out = "";
  for (let i = 0; i + 3 < padded.length; i += 4) {
    out += String.fromCharCode(Number.parseInt(padded.slice(i, i + 4), 16));
  }
  return out;
}

/**
 * Parse a PDF /ToUnicode CMap stream (beginbfchar / beginbfrange) into a lookup map.
 */
export function parseToUnicodeCmap(cmapText) {
  const src = String(cmapText || "");
  if (!/begincmap[\s\S]*endcmap/i.test(src)) return null;

  const map = new Map();
  let codeHexLen = 0;

  const codeSpaceMatch = src.match(/begincodespacerange\s*([\s\S]*?)\s*endcodespacerange/i);
  if (codeSpaceMatch) {
    const csPair = codeSpaceMatch[1].match(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/);
    if (csPair) codeHexLen = csPair[1].length;
  }

  for (const sec of src.matchAll(/beginbfchar\s*([\s\S]*?)\s*endbfchar/gi)) {
    for (const pair of sec[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g)) {
      const key = pair[1].toUpperCase();
      if (!codeHexLen) codeHexLen = key.length;
      map.set(key, decodeCmapTargetHex(pair[2]));
    }
  }

  for (const sec of src.matchAll(/beginbfrange\s*([\s\S]*?)\s*endbfrange/gi)) {
    const body = sec[1];
    const rangeRe = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(?:\[([^\]]+)\]|<([0-9a-fA-F]+)>)/g;
    for (const m of body.matchAll(rangeRe)) {
      const startHex = m[1].toUpperCase();
      const endHex = m[2].toUpperCase();
      const keyLen = startHex.length;
      if (!codeHexLen) codeHexLen = keyLen;
      const startNum = Number.parseInt(startHex, 16);
      const endNum = Number.parseInt(endHex, 16);
      if (!Number.isFinite(startNum) || !Number.isFinite(endNum) || endNum < startNum || endNum - startNum > 4096) {
        continue;
      }

      if (m[3]) {
        const arrTargets = [...m[3].matchAll(/<([0-9a-fA-F]+)>/g)].map((x) => x[1]);
        for (let offset = 0; offset <= endNum - startNum && offset < arrTargets.length; offset++) {
          const codeKey = (startNum + offset).toString(16).toUpperCase().padStart(keyLen, "0");
          map.set(codeKey, decodeCmapTargetHex(arrTargets[offset]));
        }
      } else if (m[4]) {
        const dstStartNum = Number.parseInt(m[4], 16);
        if (!Number.isFinite(dstStartNum)) continue;
        for (let offset = 0; offset <= endNum - startNum; offset++) {
          const codeKey = (startNum + offset).toString(16).toUpperCase().padStart(keyLen, "0");
          map.set(codeKey, String.fromCodePoint(dstStartNum + offset));
        }
      }
    }
  }

  if (map.size === 0) return null;
  return { codeHexLen: codeHexLen || 4, map };
}

function decodeHexWithCmap(rawHex, cmap) {
  const cleaned = rawHex.replace(/\s+/g, "").toUpperCase();
  if (!cleaned || !/^[0-9A-F]+$/.test(cleaned) || cleaned.startsWith("FEFF")) {
    return null;
  }
  const step = cmap.codeHexLen;
  if (cleaned.length < step || cleaned.length % step !== 0) return null;

  let hits = 0;
  let total = 0;
  const parts = [];
  for (let i = 0; i < cleaned.length; i += step) {
    total++;
    const key = cleaned.slice(i, i + step);
    const decoded = cmap.map.get(key);
    if (decoded !== undefined) {
      hits++;
      parts.push(decoded);
    }
  }
  if (total === 0 || hits / total < 0.5) return null;
  return parts.join("");
}

function resolveFontCmaps(raw, objStreamBodies, cmapByObj, allCmaps) {
  const fontObjToCmapObj = new Map();
  const fontNameToCmap = new Map();

  const scanContainer = (text) => {
    for (const m of text.matchAll(/(\d+)\s+\d+\s+obj\b([\s\S]{1,1500}?)(?=\bstream\b|\bendobj\b)/g)) {
      const objNum = m[1];
      const dict = m[2];
      const toUni = dict.match(/\/ToUnicode\s+(\d+)\s+\d+\s+R/);
      if (toUni && cmapByObj.has(toUni[1])) {
        fontObjToCmapObj.set(objNum, cmapByObj.get(toUni[1]));
      }
    }
  };

  scanContainer(raw);
  for (const body of objStreamBodies) scanContainer(body);

  const linkFontNames = (text) => {
    for (const m of text.matchAll(/\/([A-Za-z0-9_+.-]+)\s+(\d+)\s+\d+\s+R/g)) {
      if (fontObjToCmapObj.has(m[2])) {
        fontNameToCmap.set(m[1], fontObjToCmapObj.get(m[2]));
      }
    }
  };

  linkFontNames(raw);
  for (const body of objStreamBodies) linkFontNames(body);

  let fallbackCmap = null;
  if (allCmaps.length > 0) {
    const merged = new Map();
    const len = allCmaps[0].codeHexLen;
    for (const cm of allCmaps) {
      for (const [k, v] of cm.map.entries()) {
        if (!merged.has(k)) merged.set(k, v);
      }
    }
    fallbackCmap = { codeHexLen: len, map: merged };
  }

  return { fontNameToCmap, fallbackCmap };
}

function estimatePdfTextWidth(text, fontSize = 10) {
  let sum = 0;
  for (const ch of String(text || "")) {
    if (ch === "W") sum += 0.95;
    else if (ch === "M") sum += 0.85;
    else if (/[GOQ]/.test(ch)) sum += 0.78;
    else if (/[mw]/.test(ch)) sum += 0.74;
    else if (/[A-Z]/.test(ch)) sum += 0.72;
    else if (/[il1.,:;!|'\s]/.test(ch)) sum += 0.28;
    else sum += 0.54;
  }
  return sum * fontSize;
}

function mulPdfMatrix(outer, inner) {
  return [
    outer[0] * inner[0] + outer[2] * inner[1],
    outer[1] * inner[0] + outer[3] * inner[1],
    outer[0] * inner[2] + outer[2] * inner[3],
    outer[1] * inner[2] + outer[3] * inner[3],
    outer[0] * inner[4] + outer[2] * inner[5] + outer[4],
    outer[1] * inner[4] + outer[3] * inner[5] + outer[5],
  ];
}

function applyPdfMatrix(m, x, y) {
  return {
    x: m[0] * x + m[2] * y + m[4],
    y: m[1] * x + m[3] * y + m[5],
  };
}

function isPointInMediaBox(pt, mediaBox) {
  if (!mediaBox || !pt) return true;
  return (
    pt.x >= mediaBox.x0 - 20 &&
    pt.x <= mediaBox.x1 + 20 &&
    pt.y >= mediaBox.y0 - 20 &&
    pt.y <= mediaBox.y1 + 20
  );
}

function extractLiteralsFromTextObject(block, cmapCtx = null, ctm = [1, 0, 0, 1, 0, 0], mediaBox = null) {
  const chunks = [];
  let i = 0;
  let activeFont = null;
  let activeTfSize = 10;
  let activeTmScale = 1;
  const ctmScale = Math.hypot(ctm[0], ctm[1]) || 1;
  let lineX = 0;
  let lineY = 0;
  let hasPosition = false;
  let textLeading = 12;
  let lastPageX = null;
  let lastPageY = null;
  let textSinceMove = "";

  let inTjArray = false;
  const isVisible = () => !mediaBox || !hasPosition || isPointInMediaBox(applyPdfMatrix(ctm, lineX, lineY), mediaBox);

  while (i < block.length) {
    if (block[i] === "[") {
      inTjArray = true;
      i++;
    } else if (block[i] === "]") {
      inTjArray = false;
      i++;
    } else if (block[i] === "(") {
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
      const specificCmap = activeFont ? cmapCtx?.fontNameToCmap?.get(activeFont) : null;
      const decoded = decodePdfLiteral(block.slice(start, i - 1), specificCmap);
      if (isVisible()) {
        chunks.push(decoded);
        textSinceMove += decoded;
      }
    } else if (block[i] === "<" && block[i + 1] !== "<") {
      const closeIdx = block.indexOf(">", i + 1);
      if (closeIdx === -1) break;
      const rawHex = block.slice(i + 1, closeIdx);
      const specificCmap = activeFont ? cmapCtx?.fontNameToCmap?.get(activeFont) : null;
      const candidateCmap = specificCmap || cmapCtx?.fallbackCmap;
      const cmapDecoded = candidateCmap ? decodeHexWithCmap(rawHex, candidateCmap) : null;
      const decoded = cmapDecoded !== null ? cmapDecoded : decodePdfHexString(rawHex);
      if (isVisible()) {
        chunks.push(decoded);
        textSinceMove += decoded;
      }
      i = closeIdx + 1;
    } else if (block[i] === "<" && block[i + 1] === "<") {
      const dictClose = block.indexOf(">>", i + 2);
      i = dictClose === -1 ? i + 2 : dictClose + 2;
    } else if (block[i] === "/") {
      const tfMatch = block.slice(i, i + 96).match(/^\/([A-Za-z0-9_+.-]+)\s+(\d+(?:\.\d+)?)\s+Tf\b/);
      if (tfMatch) {
        activeFont = tfMatch[1];
        activeTfSize = Number.parseFloat(tfMatch[2]) || 10;
        i += tfMatch[0].length;
      } else {
        i++;
      }
    } else if (inTjArray && block[i] === "-") {
      const kernMatch = block.slice(i, i + 32).match(/^-(\d+(?:\.\d+)?)/);
      if (kernMatch) {
        if (Number.parseFloat(kernMatch[1]) >= 120 && isVisible()) {
          chunks.push(" ");
          textSinceMove += " ";
        }
        i += kernMatch[0].length;
      } else {
        i++;
      }
    } else if (
      block.slice(i, i + 2) === "TL" &&
      (i === 0 || /\s/.test(block[i - 1])) &&
      (i + 2 >= block.length || /[\s/<([\])]/.test(block[i + 2]))
    ) {
      const tlMatch = block.slice(Math.max(0, i - 24), i).match(/(-?\d+(?:\.\d+)?)\s*$/);
      if (tlMatch) {
        textLeading = Number.parseFloat(tlMatch[1]) || 12;
      }
      i += 2;
    } else if (block.slice(i, i + 2) === "T*") {
      lineY -= textLeading;
      if (isVisible() && chunks.length > 0) {
        chunks.push("\n");
      }
      const pt = applyPdfMatrix(ctm, lineX, lineY);
      lastPageX = hasPosition ? pt.x : null;
      lastPageY = hasPosition ? pt.y : null;
      textSinceMove = "";
      i += 2;
    } else if (
      block.slice(i, i + 2) === "Tm" &&
      (i === 0 || /\s/.test(block[i - 1])) &&
      (i + 2 >= block.length || /[\s/<([\])]/.test(block[i + 2]))
    ) {
      const coords = block
        .slice(Math.max(0, i - 64), i)
        .match(
          /(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s*$/
        );
      if (coords) {
        const currScale = Math.abs(Number.parseFloat(coords[1])) || 1;
        lineX = Number.parseFloat(coords[5]);
        lineY = Number.parseFloat(coords[6]);
        hasPosition = true;
        const pagePt = applyPdfMatrix(ctm, lineX, lineY);
        const effFontSize = activeTfSize * activeTmScale * ctmScale;
        if (isVisible()) {
          if (lastPageY !== null && Math.abs(pagePt.y - lastPageY) > 3 && chunks.length > 0) {
            chunks.push("\n");
          } else if (
            lastPageX !== null &&
            chunks.length > 0 &&
            pagePt.x > lastPageX + estimatePdfTextWidth(textSinceMove, effFontSize) + effFontSize * 0.6
          ) {
            chunks.push(" ");
          }
          lastPageX = pagePt.x;
          lastPageY = pagePt.y;
          textSinceMove = "";
        }
        activeTmScale = currScale;
      }
      i += 2;
    } else if (
      (block.slice(i, i + 2) === "TD" || block.slice(i, i + 2) === "Td") &&
      (i + 2 >= block.length || /[\s/<([\])]/.test(block[i + 2]))
    ) {
      const isTD = block.slice(i, i + 2) === "TD";
      const coords = block.slice(Math.max(0, i - 32), i).match(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s*$/);
      const tx = coords ? Number.parseFloat(coords[1]) : 0;
      const ty = coords ? Number.parseFloat(coords[2]) : 0;
      if (isTD && coords) {
        textLeading = -ty;
      }
      if (!hasPosition) {
        lineX = tx;
        lineY = ty;
        hasPosition = Boolean(coords);
      } else {
        lineX += tx;
        lineY += ty;
      }
      if (isVisible() && chunks.length > 0) {
        if (Math.abs(ty) >= 5) {
          chunks.push("\n");
        } else if (Math.abs(tx) > 0) {
          chunks.push(" ");
        }
      }
      if (Math.abs(ty) >= 5 || !hasPosition) {
        textSinceMove = "";
        lastPageX = null;
        lastPageY = null;
      } else if (isVisible()) {
        textSinceMove += " ";
      }
      i += 2;
    } else {
      i++;
    }
  }
  return chunks.join("");
}

function parsePageRange(pagesSpec) {
  if (pagesSpec === undefined || pagesSpec === null || String(pagesSpec).trim() === "") return null;
  const raw = String(pagesSpec).trim();
  const m = raw.match(/^(\d+)(?:-(\d+))?$/);
  if (!m) {
    throw new Error(`Invalid --pages range "${pagesSpec}". Expected N or N-M with 1 <= N <= M.`);
  }
  const start = Number.parseInt(m[1], 10);
  const end = Number.parseInt(m[2] || m[1], 10);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 1 || end < start) {
    throw new Error(`Invalid --pages range "${pagesSpec}". Expected 1 <= start <= end.`);
  }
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

const SECTION_ALIASES = {
  abstract: ["abstract", "abstrak", "ringkasan"],
  introduction: ["introduction", "pendahuluan", "background", "latar belakang"],
  related: ["related work", "literature review", "tinjauan pustaka", "kajian pustaka"],
  methods: ["method", "methods", "methodology", "metode", "metodologi", "materials and methods", "experimental setup"],
  results: ["result", "results", "findings", "experiments", "evaluation", "hasil"],
  discussion: ["discussion", "pembahasan", "analysis"],
  conclusion: ["conclusion", "conclusions", "kesimpulan", "simpulan"],
  references: ["reference", "references", "bibliography", "daftar pustaka"],
};

const KNOWN_HEADING_RE =
  /^[ \t]*(?:##+[ \t]*)?(?:(?:[1-9]\d*(?:\.\d+){0,2}|[IVX]+)[ \t]*\.?[ \t]+)?(Abstract|Abstrak|Introduction|Pendahuluan|Background(?:[ \t]+and[ \t]+Related[ \t]+Work)?|Latar[ \t]+Belakang|Related[ \t]+Work|Literature[ \t]+Review|Tinjauan[ \t]+Pustaka|Kajian[ \t]+Pustaka|Methodology(?:[ \t]+Penelitian)?|Methods|Metode(?:[ \t]+Penelitian)?|Metodologi(?:[ \t]+Penelitian)?|Materials[ \t]+and[ \t]+Methods|Experimental[ \t]+Setup|Experiments|Evaluation|Results(?:[ \t]+and[ \t]+Discussion)?|Findings|Hasil(?:[ \t]+dan[ \t]+Pembahasan)?|Discussion(?:[ \t]+and[ \t]+Conclusions?)?|Pembahasan|Limitations|Conclusions?(?:[ \t]+and[ \t]+Future[ \t]+Work)?|Simpulan(?:[ \t]+dan[ \t]+Saran)?|Kesimpulan(?:[ \t]+dan[ \t]+Saran)?|References|Bibliography|Daftar[ \t]+Pustaka|Appendix)\b(?:[ \t]*[:.\-\u2013\u2014\u2212][ \t]*(?=\S)|[ \t]*[:.\-]?[ \t]*$)/gim;

const MARKDOWN_HEADING_RE = /^[ \t]*##+[ \t]+([^\n]{2,90})$/gm;

export function normalizeLayoutText(rawText) {
  return String(rawText || "")
    .split(/\r?\n|\f/)
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Detect structural paper section boundaries across PDF, HTML, or XML full text.
 */
export function detectTextSections(rawText) {
  const src = String(rawText || "");
  if (!src) return [];
  const hits = new Map();

  for (const re of [MARKDOWN_HEADING_RE, KNOWN_HEADING_RE]) {
    re.lastIndex = 0;
    for (const m of src.matchAll(re)) {
      const idx = m.index ?? 0;
      const linePrefix = src.slice(Math.max(0, src.lastIndexOf("\n", idx - 1) + 1), idx);
      if (linePrefix.trim().length > 0) continue;
      const rawLineEnd = src.indexOf("\n", idx);
      const fullLine = (rawLineEnd === -1 ? src.slice(idx) : src.slice(idx, rawLineEnd))
        .replace(/^\s*##+\s*/, "")
        .trim();
      if (!fullLine) continue;
      // For KNOWN_HEADING_RE, use m[0] stripped of separators so inline prose
      // after "Abstrak−..." never pollutes the section heading label.
      const heading =
        re === MARKDOWN_HEADING_RE
          ? fullLine
          : m[0]
              .replace(/^[ \t]*##+[ \t]*/, "")
              .replace(/[\s:.\-\u2013\u2014\u2212]+$/, "")
              .trim();
      if (!heading || heading.length > 90) continue;
      const lineStart = src.lastIndexOf("\n", idx - 1) + 1;
      if (!hits.has(lineStart)) {
        hits.set(lineStart, {
          heading,
          normalized: heading.toLowerCase(),
          startChar: idx,
        });
      }
    }
  }

  const ordered = [...hits.values()].sort((a, b) => a.startChar - b.startChar);
  return ordered.map((item, i) => ({
    ...item,
    endChar: i + 1 < ordered.length ? ordered[i + 1].startChar : src.length,
  }));
}

/**
 * Extract only the requested section (if matched), plus available heading outline.
 */
export function sliceTextBySection(fullText, sectionQuery, maxChars = 60000) {
  const src = String(fullText || "").trim();
  const sections = detectTextSections(src);
  const headings = sections.map((s) => s.heading);

  if (!sectionQuery) {
    const outText = src.slice(0, maxChars);
    return {
      sectionsDetected: headings,
      sectionRequested: null,
      sectionMatched: null,
      totalChars: outText.length,
      fullChars: src.length,
      truncated: src.length > maxChars,
      text: outText,
    };
  }

  const q = String(sectionQuery).trim().toLowerCase();
  const terms = new Set([q]);
  for (const [canon, aliasList] of Object.entries(SECTION_ALIASES)) {
    if (canon === q || aliasList.some((a) => a.includes(q) || q.includes(a))) {
      for (const a of aliasList) terms.add(a);
    }
  }

  const matchIdx = sections.findIndex((s) =>
    [...terms].some((t) => s.normalized.includes(t))
  );
  if (matchIdx === -1) {
    return {
      sectionsDetected: headings,
      sectionRequested: sectionQuery,
      sectionMatched: null,
      sectionWarning: `Requested section "${sectionQuery}" was not found. Available sections: ${headings.length > 0 ? headings.join(", ") : "none detected"}`,
      totalChars: 0,
      fullChars: 0,
      truncated: false,
      text: "",
    };
  }

  const target = sections[matchIdx];
  const sliced = src.slice(target.startChar, target.endChar).trim();
  const outText = sliced.slice(0, maxChars);
  return {
    sectionsDetected: headings,
    sectionRequested: sectionQuery,
    sectionMatched: target.heading,
    totalChars: outText.length,
    fullChars: sliced.length,
    truncated: sliced.length > maxChars,
    text: outText,
  };
}

function buildPageOutOfRangePayload(info, backend, extraMeta, opts, maxCount) {
  return withUntrustedContentMeta({
    ...info,
    backend,
    ...extraMeta,
    pagesRequested: opts.pages || null,
    sectionsDetected: [],
    sectionRequested: opts.section || null,
    sectionMatched: null,
    extractionStatus: "page_out_of_range",
    pageWarning: `Requested page range "${opts.pages}" exceeds document page count (${maxCount}).`,
    readability: { meaningfulChars: 0, ratio: 0 },
    totalChars: 0,
    truncated: false,
    text: "",
  });
}

function finalizeExtractedOutput(rawText, info, backend, extraMeta, opts) {
  const maxChars = opts.maxChars ?? 60000;
  const brief = Boolean(opts.brief);
  const readability = scoreTextReadability(rawText);
  const readable =
    (readability.meaningfulChars >= 20 && readability.ratio >= 0.7) ||
    (readability.meaningfulChars >= 5 && readability.ratio >= 0.85);
  let sliced;
  let briefScope = null;
  if (!readable) {
    sliced = {
      sectionsDetected: [],
      sectionRequested: opts.section || null,
      sectionMatched: null,
      totalChars: 0,
      truncated: false,
      text: "",
    };
  } else if (brief) {
    if (opts.section) {
      sliced = sliceTextBySection(rawText, opts.section, Math.min(maxChars, 2500));
      briefScope = sliced.sectionMatched ? "section" : null;
    } else {
      const abs = sliceTextBySection(rawText, "abstract", Math.min(maxChars, 2500));
      if (abs.sectionMatched) {
        sliced = abs;
        briefScope = "abstract";
      } else {
        const previewLimit = Math.min(maxChars, 1500);
        const previewText = rawText.slice(0, previewLimit).trim();
        sliced = {
          sectionsDetected: abs.sectionsDetected,
          sectionRequested: null,
          sectionMatched: null,
          totalChars: previewText.length,
          fullChars: rawText.length,
          truncated: rawText.length > previewLimit,
          text: previewText,
        };
        briefScope = "preview";
      }
    }
  } else {
    sliced = sliceTextBySection(rawText, opts.section, maxChars);
  }
  const hitResourceLimit = Boolean(extraMeta?._resourceLimitHit);
  const cleanedExtraMeta = { ...extraMeta };
  delete cleanedExtraMeta._resourceLimitHit;

  const extractionStatus = !readable
    ? hitResourceLimit
      ? "resource_limit_exceeded"
      : "needs_host_pdf_reader_or_ocr"
    : opts.section && !sliced.sectionMatched
      ? "section_not_found"
      : "extracted_ok";

  return withUntrustedContentMeta({
    ...info,
    backend,
    ...cleanedExtraMeta,
    ...(brief ? { brief: true, ...(briefScope ? { briefScope } : {}) } : {}),
    pagesRequested: opts.pages || null,
    sectionsDetected: sliced.sectionsDetected,
    sectionRequested: sliced.sectionRequested,
    sectionMatched: sliced.sectionMatched,
    ...(sliced.sectionWarning ? { sectionWarning: sliced.sectionWarning } : {}),
    extractionStatus,
    readability,
    totalChars: sliced.totalChars,
    ...(sliced.fullChars !== undefined ? { fullChars: sliced.fullChars } : {}),
    truncated: sliced.truncated,
    text: sliced.text,
  });
}

export function sliceStreamDictWindow(raw, startOffset) {
  const prevEndStream = raw.lastIndexOf("endstream", startOffset);
  const prevEndObj = raw.lastIndexOf("endobj", startOffset);
  const floor = Math.max(
    0,
    startOffset - 600,
    prevEndStream !== -1 ? prevEndStream + 9 : 0,
    prevEndObj !== -1 ? prevEndObj + 6 : 0
  );
  return raw.slice(floor, startOffset);
}

function parsePdfMediaBox(raw) {
  const m = String(raw || "").match(
    /\/MediaBox\s*\[\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s*\]/
  );
  if (!m) return null;
  return {
    x0: Number.parseFloat(m[1]),
    y0: Number.parseFloat(m[2]),
    x1: Number.parseFloat(m[3]),
    y1: Number.parseFloat(m[4]),
  };
}

function extractPositionedTextObjects(streamBody) {
  const s = String(streamBody || "");
  const entries = [];
  const stack = [];
  let ctm = [1, 0, 0, 1, 0, 0];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if (ch === "(") {
      i++;
      let depth = 1;
      while (i < s.length && depth > 0) {
        if (s[i] === "\\") {
          i += 2;
          continue;
        }
        if (s[i] === "(") depth++;
        else if (s[i] === ")") depth--;
        i++;
      }
    } else if (ch === "<" && s[i + 1] !== "<") {
      const close = s.indexOf(">", i + 1);
      i = close === -1 ? s.length : close + 1;
    } else if (ch === "q" && (i === 0 || /[\s\]>)/]/.test(s[i - 1])) && (i + 1 >= s.length || /[\s\[<(]/.test(s[i + 1]))) {
      stack.push([...ctm]);
      i++;
    } else if (ch === "Q" && (i === 0 || /[\s\]>)/]/.test(s[i - 1])) && (i + 1 >= s.length || /[\s\[<(]/.test(s[i + 1]))) {
      if (stack.length > 0) ctm = stack.pop();
      i++;
    } else if (
      s.slice(i, i + 2) === "cm" &&
      (i === 0 || /\s/.test(s[i - 1])) &&
      (i + 2 >= s.length || /[\s\[<(]/.test(s[i + 2]))
    ) {
      const m = s
        .slice(Math.max(0, i - 96), i)
        .match(
          /(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s*$/
        );
      if (m) {
        const op = [1, 2, 3, 4, 5, 6].map((idx) => Number.parseFloat(m[idx]));
        ctm = mulPdfMatrix(ctm, op);
      }
      i += 2;
    } else if (
      s.slice(i, i + 2) === "BT" &&
      (i === 0 || /[\s\]>)/]/.test(s[i - 1])) &&
      (i + 2 >= s.length || /[\s/<([\]]/.test(s[i + 2]))
    ) {
      const bodyStart = i + 2;
      let j = bodyStart;
      let bodyEnd = s.length;
      while (j < s.length) {
        if (s[j] === "(") {
          j++;
          let d = 1;
          while (j < s.length && d > 0) {
            if (s[j] === "\\") {
              j += 2;
              continue;
            }
            if (s[j] === "(") d++;
            else if (s[j] === ")") d--;
            j++;
          }
        } else if (s[j] === "<" && s[j + 1] !== "<") {
          const c = s.indexOf(">", j + 1);
          j = c === -1 ? s.length : c + 1;
        } else if (
          s.slice(j, j + 2) === "ET" &&
          (j === 0 || /[\s\]>)/]/.test(s[j - 1])) &&
          (j + 2 >= s.length || /[\s\[<(]/.test(s[j + 2]))
        ) {
          bodyEnd = j;
          j += 2;
          break;
        } else {
          j++;
        }
      }
      entries.push({ body: s.slice(bodyStart, bodyEnd), ctm: [...ctm] });
      i = j;
    } else {
      i++;
    }
  }
  return entries;
}

function joinTextObjectsByBaseline(entries, cmapCtx, mediaBox = null) {
  let out = "";
  let prevLastY = null;
  let prevEndX = null;
  let prevFontSize = 10;
  for (const entry of entries) {
    const block = typeof entry === "string" ? entry : entry.body;
    const ctm = typeof entry === "string" ? [1, 0, 0, 1, 0, 0] : entry.ctm || [1, 0, 0, 1, 0, 0];
    const text = extractLiteralsFromTextObject(block, cmapCtx, ctm, mediaBox);
    if (!text) continue;
    const tfMatch = block.match(/\/[A-Za-z0-9_+.-]+\s+(\d+(?:\.\d+)?)\s+Tf\b/);
    const tfSize = tfMatch ? Number.parseFloat(tfMatch[1]) || 10 : 10;
    const tmMatches = [
      ...block.matchAll(
        /(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+Tm\b/g
      ),
    ];
    const tmScale = tmMatches.length > 0 ? Math.abs(Number.parseFloat(tmMatches[tmMatches.length - 1][1])) || 1 : 1;
    const ctmScale = Math.hypot(ctm[0], ctm[1]) || 1;
    const fontSize = tfSize * tmScale * ctmScale;
    const visibleTms = tmMatches
      .map((m) => applyPdfMatrix(ctm, Number.parseFloat(m[5]), Number.parseFloat(m[6])))
      .filter((pt) => !mediaBox || isPointInMediaBox(pt, mediaBox));
    const firstPt = visibleTms[0] || null;
    const lastPt = visibleTms[visibleTms.length - 1] || null;
    const firstX = firstPt ? firstPt.x : null;
    const firstY = firstPt ? firstPt.y : null;
    const lastX = lastPt ? lastPt.x : null;
    const lastY = lastPt ? lastPt.y : null;
    if (!out) {
      out = text;
    } else if (prevLastY !== null && firstY !== null && Math.abs(firstY - prevLastY) <= 3) {
      const needsGap =
        out.length > 0 &&
        !/[\s\-(]$/.test(out) &&
        !/^[\s.,:;?!)\]]/.test(text) &&
        /(?:^|\s)\d+\.$/.test(out.trim()) &&
        /^[A-Za-z]/.test(text);
      const wideXGap =
        out.length > 0 &&
        !/[\s]$/.test(out) &&
        !/^[\s]/.test(text) &&
        prevEndX !== null &&
        firstX !== null &&
        firstX > prevEndX + prevFontSize * 0.6;
      out += (needsGap || wideXGap ? " " : "") + text;
    } else {
      out += "\n" + text;
    }
    if (lastY !== null) prevLastY = lastY;
    if (lastX !== null) {
      const lastLine = text.split("\n").pop() || "";
      prevEndX = lastX + estimatePdfTextWidth(lastLine, fontSize);
      prevFontSize = fontSize;
    } else if (text.includes("\n")) {
      prevEndX = null;
    }
  }
  return out;
}

export function extractPdfTextFromBuffer(buf, opts = {}) {
  const safeBuf = Buffer.isBuffer(buf) ? buf : Buffer.from(buf || "", "latin1");
  const limits = resolveResourceLimits({
    maxLocalPdfBytes: opts.maxPdfBytes,
    maxPdfStreamInflatedBytes: opts.maxStreamInflatedBytes,
    maxPdfTotalInflatedBytes: opts.maxInflateBytes,
    maxPdfStreams: opts.maxPdfStreams,
    maxPdfCompressionRatio: opts.maxPdfCompressionRatio,
  });
  const info = inspectPdfBuffer(safeBuf, opts.filePath || "<buffer>", {
    maxPdfBytes: limits.maxLocalPdfBytes,
  });
  if (!info.isValidPdfHeader) {
    return withUntrustedContentMeta({
      ...info,
      backend: "pure-js-zlib",
      extractionStatus: "invalid_pdf",
      text: "",
    });
  }
  if (info.isEncrypted) {
    return withUntrustedContentMeta({
      ...info,
      backend: "pure-js-zlib",
      extractionStatus: "encrypted_pdf",
      text: "",
    });
  }
  if (safeBuf.length > limits.maxLocalPdfBytes) {
    return withUntrustedContentMeta({
      ...info,
      backend: "pure-js-zlib",
      extractionStatus: "resource_limit_exceeded",
      errorCode: "ERR_PDF_FILE_TOO_LARGE",
      resourceWarning: `Ukuran buffer PDF (${safeBuf.length} byte) melebihi batas ${limits.maxLocalPdfBytes} byte. Pecah dokumen atau naikkan ACHLYSIA_MAX_PDF_BYTES / --max-pdf-bytes bila dokumen tepercaya (peringatan: berisiko menaikkan pemakaian RAM).`,
      skippedStreams: 0,
      text: "",
    });
  }

  const raw = safeBuf.toString("latin1");
  const inflatedStreams = [];
  const objStreamBodies = [];
  const cmapByObj = new Map();
  const allCmaps = [];

  let totalStreamsSeen = 0;
  let processedFlateStreams = 0;
  let totalInflatedBytes = 0;
  let skippedStreams = 0;
  const skippedStreamReasons = {};
  const skippedStreamDetails = [];
  let resourceLimitHit = false;

  const recordSkippedStream = (reason, detail) => {
    skippedStreams++;
    skippedStreamReasons[reason] = (skippedStreamReasons[reason] || 0) + 1;
    if (reason !== "zlib_error") resourceLimitHit = true;
    if (skippedStreamDetails.length < 25) {
      skippedStreamDetails.push({ reason, ...detail });
    }
  };

  // 1. Decompress FlateDecode streams first under bounded per-stream, cumulative, count & ratio caps
  const streamRanges = [];
  const maxRawStreamsScan = limits.maxPdfStreams * 5;
  const streamRe = /stream\r?\n([\s\S]*?)endstream/g;
  for (const m of raw.matchAll(streamRe)) {
    totalStreamsSeen++;
    const startOffset = m.index ?? 0;
    const endOffset = startOffset + m[0].length;
    streamRanges.push([startOffset, endOffset]);
    if (totalStreamsSeen > maxRawStreamsScan) {
      recordSkippedStream("stream_count_limit", {
        streamIndex: totalStreamsSeen,
        maxRawStreamsScan,
      });
      break;
    }
    const dictWindow = sliceStreamDictWindow(raw, startOffset);
    if (!/\/FlateDecode\b/.test(dictWindow)) continue;
    if (/\/Subtype\s*\/Image\b/i.test(dictWindow)) continue;
    processedFlateStreams++;
    if (processedFlateStreams > limits.maxPdfStreams) {
      recordSkippedStream("stream_count_limit", {
        streamIndex: totalStreamsSeen,
        processedFlateStreams,
        maxPdfStreams: limits.maxPdfStreams,
      });
      break;
    }
    const rawStreamStr = m[1];
    const trimmedStreamStr = rawStreamStr.replace(/\r?\n$/, "");
    const remainingTotal = limits.maxPdfTotalInflatedBytes - totalInflatedBytes;
    if (remainingTotal <= 0) {
      recordSkippedStream("total_inflate_limit", {
        streamIndex: totalStreamsSeen,
        compressedBytes: trimmedStreamStr.length,
        totalInflatedBytes,
        maxTotalInflatedBytes: limits.maxPdfTotalInflatedBytes,
      });
      continue;
    }
    const maxOutputLength = Math.min(limits.maxPdfStreamInflatedBytes, remainingTotal);

    let inflatedBuf = null;
    let usedCompressedBytes = trimmedStreamStr.length;
    let hitOutputLimit = false;
    for (const candidateStr of [trimmedStreamStr, rawStreamStr]) {
      try {
        inflatedBuf = zlib.inflateSync(Buffer.from(candidateStr, "latin1"), {
          maxOutputLength,
        });
        usedCompressedBytes = candidateStr.length;
        break;
      } catch (zErr) {
        if (
          zErr?.code === "ERR_BUFFER_TOO_LARGE" ||
          /Cannot create a Buffer larger than/i.test(zErr?.message || "")
        ) {
          hitOutputLimit = true;
          usedCompressedBytes = candidateStr.length;
          break;
        }
      }
    }
    if (hitOutputLimit) {
      const reason =
        remainingTotal < limits.maxPdfStreamInflatedBytes
          ? "total_inflate_limit"
          : "stream_output_limit";
      recordSkippedStream(reason, {
        streamIndex: totalStreamsSeen,
        compressedBytes: usedCompressedBytes,
        maxOutputLength,
      });
      continue;
    }
    if (inflatedBuf === null) {
      recordSkippedStream("zlib_error", {
        streamIndex: totalStreamsSeen,
        compressedBytes: usedCompressedBytes,
      });
      continue;
    }
    const compDenom = Math.max(1, usedCompressedBytes);
    const ratio = inflatedBuf.length / compDenom;
    if (
      inflatedBuf.length > limits.maxPdfCompressionMinCheckBytes &&
      ratio > limits.maxPdfCompressionRatio
    ) {
      recordSkippedStream("compression_ratio_limit", {
        streamIndex: totalStreamsSeen,
        compressedBytes: usedCompressedBytes,
        inflatedBytes: inflatedBuf.length,
        ratio: Number(ratio.toFixed(1)),
        maxCompressionRatio: limits.maxPdfCompressionRatio,
      });
      continue;
    }

    totalInflatedBytes += inflatedBuf.length;
    const inflated = inflatedBuf.toString("latin1");
    const objMatches = [...dictWindow.matchAll(/(\d+)\s+\d+\s+obj\b/g)];
    const objNum = objMatches.length > 0 ? objMatches[objMatches.length - 1][1] : null;
    const cmap = parseToUnicodeCmap(inflated);
    if (cmap) {
      allCmaps.push(cmap);
      if (objNum) cmapByObj.set(objNum, cmap);
    } else if (/\/ObjStm\b/.test(dictWindow)) {
      objStreamBodies.push(inflated);
    } else {
      inflatedStreams.push(inflated);
    }
  }

  for (const m of raw.matchAll(/(\d+)\s+\d+\s+obj\b[\s\S]{0,300}?begincmap[\s\S]*?endcmap/gi)) {
    if (/\/FlateDecode\b/.test(m[0])) continue;
    const cmap = parseToUnicodeCmap(m[0]);
    if (cmap) {
      allCmaps.push(cmap);
      cmapByObj.set(m[1], cmap);
    }
  }

  const cmapCtx = resolveFontCmaps(raw, objStreamBodies, cmapByObj, allCmaps);
  const mediaBox = parsePdfMediaBox(raw);
  const pageSegments = [];

  // 2. Collect uncompressed BT...ET blocks outside streams and inside unfiltered plain streams
  let outsideCursor = 0;
  const outsideChunks = [];
  for (const [sStart, sEnd] of streamRanges) {
    if (sStart > outsideCursor) {
      outsideChunks.push(raw.slice(outsideCursor, sStart));
    }
    outsideCursor = sEnd;
  }
  if (outsideCursor < raw.length) {
    outsideChunks.push(raw.slice(outsideCursor));
  }
  const rawOutsideStreams = outsideChunks.join("\n");
  const directBlocks = extractPositionedTextObjects(rawOutsideStreams);
  let unfilteredScanned = 0;
  for (const m of raw.matchAll(streamRe)) {
    unfilteredScanned++;
    if (unfilteredScanned > limits.maxPdfStreams) break;
    const startOffset = m.index ?? 0;
    const dictWindow = sliceStreamDictWindow(raw, startOffset);
    if (/\/Filter\b/.test(dictWindow)) continue;
    directBlocks.push(...extractPositionedTextObjects(m[1]));
  }
  if (directBlocks.length > 0) {
    const joined = joinTextObjectsByBaseline(directBlocks, cmapCtx, mediaBox);
    if (joined) pageSegments.push(joined);
  }

  // 3. Extract BT...ET blocks from decompressed text streams with CTM stack + per-fragment clipping
  for (const inflated of inflatedStreams) {
    const streamBlocks = extractPositionedTextObjects(inflated);
    if (streamBlocks.length > 0) {
      const joined = joinTextObjectsByBaseline(streamBlocks, cmapCtx, mediaBox);
      if (joined) pageSegments.push(joined);
    }
  }

  const range = parsePageRange(opts.pages);
  const maxPageCount = Math.max(info.estimatedPages || 0, pageSegments.length);
  if (range && maxPageCount > 0 && range.start > maxPageCount) {
    return buildPageOutOfRangePayload(
      info,
      "pure-js-zlib",
      {
        segmentsTotal: pageSegments.length,
        segmentsSelected: 0,
        toUnicodeCmapsFound: allCmaps.length,
        skippedStreams,
        ...(skippedStreams > 0 ? { skippedStreamReasons, skippedStreamDetails } : {}),
      },
      opts,
      maxPageCount
    );
  }
  const pageWarning =
    range && maxPageCount > 0 && range.end > maxPageCount
      ? `Requested page range "${opts.pages}" exceeds document page count (${maxPageCount}); clamped to ${range.start}-${maxPageCount}.`
      : null;
  const selectedSegments = range
    ? pageSegments.slice(range.start - 1, range.end)
    : pageSegments;

  const rawText = selectedSegments
    .join("\n\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const resourceWarning = resourceLimitHit
    ? `Sebagian atau seluruh stream PDF dilewati karena melampaui anggaran sumber daya (${Object.entries(skippedStreamReasons)
        .map(([k, v]) => `${k}=${v}`)
        .join(", ")}). Gunakan --pages/--section atau naikkan env ACHLYSIA_MAX_PDF_STREAM_BYTES / ACHLYSIA_MAX_PDF_INFLATE_BYTES hanya untuk dokumen tepercaya (peringatan: berisiko menaikkan RAM).`
    : null;

  return finalizeExtractedOutput(
    rawText,
    info,
    "pure-js-zlib",
    {
      _resourceLimitHit: resourceLimitHit,
      segmentsTotal: pageSegments.length,
      segmentsSelected: selectedSegments.length,
      toUnicodeCmapsFound: allCmaps.length,
      totalInflatedBytes,
      skippedStreams,
      ...(skippedStreams > 0 ? { skippedStreamReasons, skippedStreamDetails } : {}),
      ...(resourceLimitHit ? { errorCode: "ERR_PDF_RESOURCE_LIMIT", resourceWarning } : {}),
      ...(pageWarning ? { pageWarning } : {}),
    },
    opts
  );
}

export function buildPopplerExecOptions(limits = resolveResourceLimits()) {
  return {
    encoding: "utf8",
    timeout: limits.pdftotextTimeoutMs,
    maxBuffer: limits.maxPdftotextOutputBytes,
    stdio: ["ignore", "pipe", "pipe"],
  };
}

function tryPopplerPdftotext(resolvedPath, opts, limits) {
  const args = ["-layout"];
  const range = parsePageRange(opts.pages);
  if (range) {
    args.push("-f", String(range.start), "-l", String(range.end));
  }
  args.push(resolvedPath, "-");
  const execFn = opts._execFileSyncFn || execFileSync;
  return execFn("pdftotext", args, buildPopplerExecOptions(limits));
}

export function extractPdfText(filePath, opts = {}) {
  const resolved = path.resolve(filePath);
  const fsImpl = opts._fsImpl || fs;
  if (!fsImpl.existsSync(resolved)) {
    throw new Error(`File not found: ${resolved}`);
  }
  const stat = fsImpl.statSync(resolved);
  if (!stat.isFile()) {
    throw new Error(`Path is not a file: ${resolved}`);
  }
  const limits = resolveResourceLimits({
    maxLocalPdfBytes: opts.maxPdfBytes,
    maxPdfStreamInflatedBytes: opts.maxStreamInflatedBytes,
    maxPdfTotalInflatedBytes: opts.maxInflateBytes,
    maxPdfStreams: opts.maxPdfStreams,
    maxPdfCompressionRatio: opts.maxPdfCompressionRatio,
    pdftotextTimeoutMs: opts.pdftotextTimeoutMs,
  });
  if (stat.size > limits.maxLocalPdfBytes) {
    throw createResourceLimitError(
      "ERR_PDF_FILE_TOO_LARGE",
      `Ukuran file PDF terlalu besar (${stat.size} byte melebihi batas ${limits.maxLocalPdfBytes} byte). Gunakan --pages/--section pada dokumen terpecah atau naikkan ACHLYSIA_MAX_PDF_BYTES / --max-pdf-bytes khusus dokumen tepercaya (peringatan: menaikkan batas meningkatkan pemakaian RAM/risiko OOM).`
    );
  }
  const buf = fsImpl.readFileSync(resolved);

  if (!opts.pureJs) {
    try {
      const info = inspectPdfBuffer(buf, resolved, { maxPdfBytes: limits.maxLocalPdfBytes });
      const range = parsePageRange(opts.pages);
      if (range && info.estimatedPages && range.start > info.estimatedPages) {
        return buildPageOutOfRangePayload(info, "pdftotext", {}, opts, info.estimatedPages);
      }
      if (info.isValidPdfHeader && !info.isEncrypted) {
        const popplerText = normalizeLayoutText(tryPopplerPdftotext(resolved, opts, limits));
        const pageWarning =
          range && info.estimatedPages && range.end > info.estimatedPages
            ? `Requested page range "${opts.pages}" exceeds document page count (${info.estimatedPages}); clamped to ${range.start}-${info.estimatedPages}.`
            : null;
        const out = finalizeExtractedOutput(
          popplerText,
          info,
          "pdftotext",
          pageWarning ? { pageWarning } : {},
          opts
        );
        if (out.extractionStatus === "extracted_ok" || out.extractionStatus === "section_not_found") {
          return out;
        }
      }
    } catch {
      // pdftotext not installed, timed out, or failed; fall back to bounded pure-JS extractor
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
          if (result.pageWarning) console.error(result.pageWarning);
          if (result.resourceWarning) console.error(result.resourceWarning);
          console.log(`${UNTRUSTED_CONTENT_TEXT_BANNER}\n\n${result.text}`);
        } else if (result.extractionStatus === "section_not_found") {
          console.error(
            result.sectionWarning || `Requested section "${result.sectionRequested}" was not found.`
          );
          process.exitCode = 2;
        } else if (result.extractionStatus === "page_out_of_range") {
          console.error(
            result.pageWarning || `Requested page range "${result.pagesRequested}" exceeds PDF page count.`
          );
          process.exitCode = 2;
        } else if (result.extractionStatus === "resource_limit_exceeded") {
          console.error(result.resourceWarning || `Extraction exceeded resource limits (${result.errorCode}).`);
          process.exitCode = 2;
        } else {
          console.error(`Extraction status: ${result.extractionStatus} (${result.recommendedAction})`);
          process.exitCode = 2;
        }
      } else {
        console.log(JSON.stringify(result, null, 2));
        if (result.extractionStatus === "invalid_pdf") {
          process.exitCode = 2;
        } else if (result.extractionStatus === "resource_limit_exceeded") {
          console.error(result.resourceWarning || `Extraction exceeded resource limits (${result.errorCode}).`);
          process.exitCode = 2;
        } else if (result.extractionStatus === "section_not_found") {
          console.error(
            result.sectionWarning || `Requested section "${result.sectionRequested}" was not found.`
          );
          process.exitCode = 2;
        } else if (result.extractionStatus === "page_out_of_range") {
          console.error(
            result.pageWarning || `Requested page range "${result.pagesRequested}" exceeds PDF page count.`
          );
          process.exitCode = 2;
        } else if (result.pageWarning) {
          console.error(result.pageWarning);
        }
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
