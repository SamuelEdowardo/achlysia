#!/usr/bin/env node
/**
 * Achlysia Lens v1.0.3 — Cross-Agent PDF Text Extractor (Zero-Dependency).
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

export function printHelp() {
  console.log(`Achlysia Lens PDF Text Extractor v1.0.3

Usage:
  node scripts/pdf_extract.mjs <file.pdf> [options]

Options:
  --pages <start-end>   Page/stream range (e.g. 1-5 or 2)
  --section <name>      Extract a matching section (e.g. abstract, methods, results, conclusion)
  --max-chars <n>       Maximum characters to return (default: 60000)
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
    section: null,
    maxChars: 60000,
    format: "json",
    pureJs: false,
  };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--pages") {
      opts.pages = args[++i];
    } else if (a === "--section") {
      opts.section = args[++i];
    } else if (a === "--max-chars") {
      opts.maxChars = Math.max(500, Math.min(200000, Number.parseInt(args[++i], 10) || 60000));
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

function extractLiteralsFromTextObject(block, cmapCtx = null) {
  const chunks = [];
  let i = 0;
  let activeFont = null;
  let activeTfSize = 10;
  let activeTmScale = 1;
  let lastTmX = null;
  let lastTmY = null;
  let textSinceTm = "";

  let inTjArray = false;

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
      chunks.push(decoded);
      textSinceTm += decoded;
    } else if (block[i] === "<" && block[i + 1] !== "<") {
      const closeIdx = block.indexOf(">", i + 1);
      if (closeIdx === -1) break;
      const rawHex = block.slice(i + 1, closeIdx);
      const specificCmap = activeFont ? cmapCtx?.fontNameToCmap?.get(activeFont) : null;
      const candidateCmap = specificCmap || cmapCtx?.fallbackCmap;
      const cmapDecoded = candidateCmap ? decodeHexWithCmap(rawHex, candidateCmap) : null;
      const decoded = cmapDecoded !== null ? cmapDecoded : decodePdfHexString(rawHex);
      chunks.push(decoded);
      textSinceTm += decoded;
      i = closeIdx + 1;
    } else if (block[i] === "<" && block[i + 1] === "<") {
      const dictClose = block.indexOf(">>", i + 2);
      i = dictClose === -1 ? i + 2 : dictClose + 2;
    } else if (block[i] === "/") {
      const tfMatch = block.slice(i).match(/^\/([A-Za-z0-9_+.-]+)\s+(\d+(?:\.\d+)?)\s+Tf\b/);
      if (tfMatch) {
        activeFont = tfMatch[1];
        activeTfSize = Number.parseFloat(tfMatch[2]) || 10;
        i += tfMatch[0].length;
      } else {
        i++;
      }
    } else if (inTjArray && block[i] === "-") {
      const kernMatch = block.slice(i).match(/^-(\d+(?:\.\d+)?)/);
      if (kernMatch) {
        if (Number.parseFloat(kernMatch[1]) >= 120) {
          chunks.push(" ");
          textSinceTm += " ";
        }
        i += kernMatch[0].length;
      } else {
        i++;
      }
    } else if (block.slice(i, i + 2) === "T*") {
      chunks.push("\n");
      lastTmX = null;
      textSinceTm = "";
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
        const currX = Number.parseFloat(coords[5]);
        const currY = Number.parseFloat(coords[6]);
        const effFontSize = activeTfSize * activeTmScale;
        if (lastTmY !== null && Math.abs(currY - lastTmY) > 3 && chunks.length > 0) {
          chunks.push("\n");
        } else if (
          lastTmX !== null &&
          chunks.length > 0 &&
          currX > lastTmX + estimatePdfTextWidth(textSinceTm, effFontSize) + effFontSize * 0.6
        ) {
          chunks.push(" ");
        }
        activeTmScale = currScale;
        lastTmX = currX;
        lastTmY = currY;
        textSinceTm = "";
      }
      i += 2;
    } else if (
      (block.slice(i, i + 2) === "TD" || block.slice(i, i + 2) === "Td") &&
      (i + 2 >= block.length || /[\s/<([\])]/.test(block[i + 2]))
    ) {
      const coords = block.slice(Math.max(0, i - 32), i).match(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s*$/);
      const dy = coords ? Math.abs(Number.parseFloat(coords[2])) : 0;
      const dx = coords ? Math.abs(Number.parseFloat(coords[1])) : 0;
      if (dy >= 5) {
        chunks.push("\n");
        lastTmX = null;
        textSinceTm = "";
      } else if (dx > 0) {
        chunks.push(" ");
        textSinceTm += " ";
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
    return {
      sectionsDetected: headings,
      sectionRequested: null,
      sectionMatched: null,
      totalChars: src.length,
      truncated: src.length > maxChars,
      text: src.slice(0, maxChars),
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
      truncated: false,
      text: "",
    };
  }

  const target = sections[matchIdx];
  const sliced = src.slice(target.startChar, target.endChar).trim();
  return {
    sectionsDetected: headings,
    sectionRequested: sectionQuery,
    sectionMatched: target.heading,
    totalChars: sliced.length,
    truncated: sliced.length > maxChars,
    text: sliced.slice(0, maxChars),
  };
}

function buildPageOutOfRangePayload(info, backend, extraMeta, opts, maxCount) {
  return {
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
  };
}

function finalizeExtractedOutput(rawText, info, backend, extraMeta, opts) {
  const maxChars = opts.maxChars ?? 60000;
  const readability = scoreTextReadability(rawText);
  const readable =
    (readability.meaningfulChars >= 20 && readability.ratio >= 0.7) ||
    (readability.meaningfulChars >= 5 && readability.ratio >= 0.85);
  const sliced = readable
    ? sliceTextBySection(rawText, opts.section, maxChars)
    : {
        sectionsDetected: [],
        sectionRequested: opts.section || null,
        sectionMatched: null,
        totalChars: 0,
        truncated: false,
        text: "",
      };
  const extractionStatus = !readable
    ? "needs_host_pdf_reader_or_ocr"
    : opts.section && !sliced.sectionMatched
      ? "section_not_found"
      : "extracted_ok";

  return {
    ...info,
    backend,
    ...extraMeta,
    pagesRequested: opts.pages || null,
    sectionsDetected: sliced.sectionsDetected,
    sectionRequested: sliced.sectionRequested,
    sectionMatched: sliced.sectionMatched,
    ...(sliced.sectionWarning ? { sectionWarning: sliced.sectionWarning } : {}),
    extractionStatus,
    readability,
    totalChars: sliced.totalChars,
    truncated: sliced.truncated,
    text: sliced.text,
  };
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

function hasNonIdentityCm(body) {
  for (const m of String(body || "").matchAll(
    /(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+cm\b/g
  )) {
    const [a, b, c, d, e, f] = [1, 2, 3, 4, 5, 6].map((idx) => Number.parseFloat(m[idx]));
    if (
      Math.abs(a - 1) > 0.01 ||
      Math.abs(b) > 0.01 ||
      Math.abs(c) > 0.01 ||
      Math.abs(d - 1) > 0.01 ||
      Math.abs(e) > 5 ||
      Math.abs(f) > 5
    ) {
      return true;
    }
  }
  return false;
}

function isBlockInsideMediaBox(block, mediaBox) {
  if (!mediaBox) return true;
  const tms = [
    ...String(block || "").matchAll(
      /(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+Tm\b/g
    ),
  ];
  if (tms.length === 0) return true;
  return tms.some((tm) => {
    const x = Number.parseFloat(tm[5]);
    const y = Number.parseFloat(tm[6]);
    return (
      x >= mediaBox.x0 - 20 &&
      x <= mediaBox.x1 + 20 &&
      y >= mediaBox.y0 - 20 &&
      y <= mediaBox.y1 + 20
    );
  });
}

function joinTextObjectsByBaseline(blocks, cmapCtx) {
  let out = "";
  let prevLastY = null;
  let prevEndX = null;
  let prevFontSize = 10;
  for (const block of blocks) {
    const text = extractLiteralsFromTextObject(block, cmapCtx);
    const tfMatch = block.match(/\/[A-Za-z0-9_+.-]+\s+(\d+(?:\.\d+)?)\s+Tf\b/);
    const tfSize = tfMatch ? Number.parseFloat(tfMatch[1]) || 10 : 10;
    const tmMatches = [
      ...block.matchAll(
        /(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+Tm\b/g
      ),
    ];
    const tmScale = tmMatches.length > 0 ? Math.abs(Number.parseFloat(tmMatches[tmMatches.length - 1][1])) || 1 : 1;
    const fontSize = tfSize * tmScale;
    const firstX = tmMatches.length > 0 ? Number.parseFloat(tmMatches[0][5]) : null;
    const firstY = tmMatches.length > 0 ? Number.parseFloat(tmMatches[0][6]) : null;
    const lastX = tmMatches.length > 0 ? Number.parseFloat(tmMatches[tmMatches.length - 1][5]) : null;
    const lastY = tmMatches.length > 0 ? Number.parseFloat(tmMatches[tmMatches.length - 1][6]) : null;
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
  const inflatedStreams = [];
  const objStreamBodies = [];
  const cmapByObj = new Map();
  const allCmaps = [];

  // 1. Decompress FlateDecode streams first so /ToUnicode CMaps and /ObjStm dicts are indexed
  const streamRe = /stream\r?\n([\s\S]*?)endstream/g;
  for (const m of raw.matchAll(streamRe)) {
    const startOffset = m.index ?? 0;
    const dictWindow = sliceStreamDictWindow(raw, startOffset);
    if (!/\/FlateDecode\b/.test(dictWindow)) continue;
    if (/\/Subtype\s*\/Image\b/i.test(dictWindow)) continue;
    const rawStreamStr = m[1];
    const trimmedStreamStr = rawStreamStr.replace(/\r?\n$/, "");
    let inflated = null;
    for (const candidateStr of [trimmedStreamStr, rawStreamStr]) {
      try {
        inflated = zlib.inflateSync(Buffer.from(candidateStr, "latin1")).toString("latin1");
        break;
      } catch {
        // Retry without trimming trailing newline if needed
      }
    }
    if (inflated === null) continue;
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
  const rawOutsideStreams = raw.replace(/stream\r?\n[\s\S]*?endstream/g, "\n");
  const clipOutside = mediaBox && !hasNonIdentityCm(rawOutsideStreams);
  const directBlocks = [];
  for (const m of rawOutsideStreams.matchAll(/\bBT\b([\s\S]{1,200000}?)\bET\b/g)) {
    if (!clipOutside || isBlockInsideMediaBox(m[1], mediaBox)) directBlocks.push(m[1]);
  }
  for (const m of raw.matchAll(streamRe)) {
    const startOffset = m.index ?? 0;
    const dictWindow = sliceStreamDictWindow(raw, startOffset);
    if (/\/Filter\b/.test(dictWindow)) continue;
    const clipPlain = mediaBox && !hasNonIdentityCm(m[1]);
    for (const bt of m[1].matchAll(/\bBT\b([\s\S]{1,200000}?)\bET\b/g)) {
      if (!clipPlain || isBlockInsideMediaBox(bt[1], mediaBox)) directBlocks.push(bt[1]);
    }
  }
  if (directBlocks.length > 0) {
    pageSegments.push(joinTextObjectsByBaseline(directBlocks, cmapCtx));
  }

  // 3. Extract BT...ET blocks from decompressed text streams
  for (const inflated of inflatedStreams) {
    const clipStream = mediaBox && !hasNonIdentityCm(inflated);
    const streamBlocks = [];
    for (const bt of inflated.matchAll(/\bBT\b([\s\S]{1,200000}?)\bET\b/g)) {
      if (!clipStream || isBlockInsideMediaBox(bt[1], mediaBox)) streamBlocks.push(bt[1]);
    }
    if (streamBlocks.length > 0) {
      pageSegments.push(joinTextObjectsByBaseline(streamBlocks, cmapCtx));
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
      },
      opts,
      maxPageCount
    );
  }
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

  return finalizeExtractedOutput(
    rawText,
    info,
    "pure-js-zlib",
    {
      segmentsTotal: pageSegments.length,
      segmentsSelected: selectedSegments.length,
      toUnicodeCmapsFound: allCmaps.length,
    },
    opts
  );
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

  if (!opts.pureJs) {
    try {
      const info = inspectPdfBuffer(buf, resolved);
      const range = parsePageRange(opts.pages);
      if (range && info.estimatedPages && range.start > info.estimatedPages) {
        return buildPageOutOfRangePayload(info, "pdftotext", {}, opts, info.estimatedPages);
      }
      if (info.isValidPdfHeader && !info.isEncrypted) {
        const popplerText = normalizeLayoutText(tryPopplerPdftotext(resolved, opts));
        const out = finalizeExtractedOutput(popplerText, info, "pdftotext", {}, opts);
        if (out.extractionStatus === "extracted_ok" || out.extractionStatus === "section_not_found") {
          return out;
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
        } else {
          console.error(`Extraction status: ${result.extractionStatus} (${result.recommendedAction})`);
          process.exitCode = 2;
        }
      } else {
        console.log(JSON.stringify(result, null, 2));
        if (result.extractionStatus === "invalid_pdf") {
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
        }
      }
    }
  } catch (err) {
    console.error(JSON.stringify({ error: err?.message || String(err) }));
    process.exitCode = 1;
  }
}
