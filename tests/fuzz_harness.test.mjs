import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import {
  drainStdioMessages,
  handleJsonRpcPayload,
} from "../scripts/mcp_server.mjs";
import {
  extractPdfTextFromBuffer,
  parseToUnicodeCmap,
} from "../scripts/pdf_extract.mjs";
import { inspectPdfBuffer } from "../scripts/pdf_inspect.mjs";
import {
  extractTextFromEuropePmcXml,
  extractTextFromHtml,
  mapCrossrefItem,
  mapDoajArticle,
  mapOpenAlexWork,
  mapSemanticScholarPaper,
  parseArxivEntries,
  parseGarudaHtml,
  parsePubMedArticlesXml,
  toApa,
  toBibtex,
  toRis,
} from "../scripts/scholarly_search.mjs";
import {
  detectPromptInjectionInMetadata,
  matchPromptToSkills,
  parseSkillFrontmatter,
} from "../scripts/skill_router.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_FUZZ_SEED = Number.parseInt(process.env.ACHLYSIA_FUZZ_SEED || "", 10) || 0x4143484c;
const PER_INPUT_BUDGET_MS = 250;
// Wall-clock hang guard covers observed Windows Azure VM multi-second preemption stalls
// (CI run #31 job 153601360080 observed 2.9s-7.3s wall pauses on <15ms CPU tests #5, #7, #64).
const PER_INPUT_MAX_WALL_MS = 15000;

function createSeededRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mutateBytes(rng, seedBuf, maxOutBytes = 65536) {
  const buf = Buffer.from(seedBuf);
  if (buf.length === 0) return Buffer.from([0x25, 0x50, 0x44, 0x46]);
  const mode = Math.floor(rng() * 5);
  if (mode === 0) {
    // Flip random bytes
    const flips = 1 + Math.floor(rng() * Math.min(16, buf.length));
    for (let i = 0; i < flips; i++) {
      buf[Math.floor(rng() * buf.length)] = Math.floor(rng() * 256);
    }
    return buf;
  }
  if (mode === 1) {
    // Truncate cleanly at random boundary
    return buf.subarray(0, Math.floor(rng() * buf.length));
  }
  if (mode === 2) {
    // Duplicate middle slice
    const start = Math.floor(rng() * buf.length);
    const len = Math.min(256, buf.length - start);
    const repeat = 1 + Math.floor(rng() * 8);
    const pieces = [buf];
    for (let i = 0; i < repeat; i++) pieces.push(buf.subarray(start, start + len));
    return Buffer.concat(pieces).subarray(0, maxOutBytes);
  }
  if (mode === 3) {
    // Inject NUL / control / token delimiters
    const tokens = ["\x00", "---\n", "endstream", "</entry>", "Content-Length: 999999999\r\n\r\n", "<", "///"];
    const tok = Buffer.from(tokens[Math.floor(rng() * tokens.length)], "latin1");
    const pos = Math.floor(rng() * buf.length);
    return Buffer.concat([buf.subarray(0, pos), tok, buf.subarray(pos)]).subarray(0, maxOutBytes);
  }
  // High-entropy random bytes
  const randLen = Math.min(maxOutBytes, 16 + Math.floor(rng() * 512));
  const out = Buffer.alloc(randLen);
  for (let i = 0; i < randLen; i++) out[i] = Math.floor(rng() * 256);
  return out;
}

function mutateString(rng, seedStr, maxLen = 16384) {
  return mutateBytes(rng, Buffer.from(seedStr, "utf8"), maxLen).toString("utf8");
}

function startBudgetTimer() {
  return {
    cpu: process.cpuUsage(),
    wallMs: Date.now(),
  };
}

function assertWithinBudget(label, start) {
  const cpu = process.cpuUsage(start.cpu);
  const cpuMs = (cpu.user + cpu.system) / 1000;
  const wallMs = Date.now() - start.wallMs;
  assert.ok(
    cpuMs <= PER_INPUT_BUDGET_MS,
    `Fuzz target ${label} exceeded ${PER_INPUT_BUDGET_MS}ms per-input CPU budget (cpu=${cpuMs.toFixed(1)}ms, wall=${wallMs}ms)`
  );
  assert.ok(
    wallMs <= PER_INPUT_MAX_WALL_MS,
    `Fuzz target ${label} exceeded ${PER_INPUT_MAX_WALL_MS}ms wall-clock hang guard (wall=${wallMs}ms, cpu=${cpuMs.toFixed(1)}ms)`
  );
}

test("Deterministic zero-dependency fuzz harness enforces bounded invariants across PDF, frontmatter, stdio JSON-RPC, XML/Atom, and BibTeX surfaces", async () => {
  const rng = createSeededRng(DEFAULT_FUZZ_SEED);
  const rssStart = process.memoryUsage().rss;

  // 1. PDF fuzzing (from tracked 10-page fixture + compressed stream variants + hostile / repetition)
  const fixturePdf = fs.readFileSync(path.join(ROOT, "tests", "fixtures", "sample-10page-paper.pdf"));
  const compressedJunk = zlib.deflateSync(Buffer.from("BT /F1 12 Tf " + "/".repeat(8000) + " (ok) Tj ET", "latin1"));
  const hostileSlashPdf = Buffer.concat([
    Buffer.from("%PDF-1.4\n1 0 obj << /Filter /FlateDecode >>\nstream\n", "latin1"),
    compressedJunk,
    Buffer.from("\nendstream endobj\n%%EOF", "latin1"),
  ]);
  const pdfSeeds = [fixturePdf, hostileSlashPdf, Buffer.from("%PDF-1.7\n1 0 obj << /Encrypt 2 0 R >>\n%%EOF", "latin1")];
  for (let i = 0; i < 40; i++) {
    const base = i < pdfSeeds.length ? pdfSeeds[i] : mutateBytes(rng, pdfSeeds[i % pdfSeeds.length], 32768);
    const t0 = startBudgetTimer();
    const inspected = inspectPdfBuffer(base, `fuzz-${i}.pdf`);
    assert.equal(typeof inspected.isValidPdfHeader, "boolean");
    const extracted = extractPdfTextFromBuffer(base, { filePath: `fuzz-${i}.pdf`, maxInflateBytes: 1024 * 1024 });
    assert.ok(typeof extracted.extractionStatus === "string" && extracted.extractionStatus.length > 0);
    assert.equal(extracted.untrustedContent, true);
    parseToUnicodeCmap(base.subarray(0, 4096).toString("latin1"));
    assertWithinBudget(`pdf#${i}`, t0);
  }

  // 2. SKILL.md frontmatter + Scout router fuzzing
  const fmSeed = `---\nname: sample-skill\ndescription: >-\n  Analyze PDF documents safely.\nmetadata:\n  version: "1.1.0"\n---\n# Body\n`;
  const tmpFuzzRoot = fs.mkdtempSync(path.join(os.tmpdir(), "achlysia-fuzz-fm-"));
  try {
    for (let i = 0; i < 30; i++) {
      const mutatedFm = i === 0 ? fmSeed : mutateString(rng, fmSeed, 8192);
      const dir = path.join(tmpFuzzRoot, `s-${i}`);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, "SKILL.md"), mutatedFm, "utf8");
      const t0 = startBudgetTimer();
      const parsed = parseSkillFrontmatter(mutatedFm);
      assert.ok(parsed === null || typeof parsed === "object");
      const inj = detectPromptInjectionInMetadata(mutatedFm, { allowAcademicFraming: true });
      assert.equal(typeof inj, "boolean");
      assertWithinBudget(`frontmatter#${i}`, t0);
    }
    const scoutRun = matchPromptToSkills({
      prompt: "sample skill analyze pdf",
      paths: [tmpFuzzRoot],
      includeGlobal: false,
    });
    assert.equal(typeof scoutRun.shouldActivateAchlysia, "boolean");
  } finally {
    fs.rmSync(tmpFuzzRoot, { recursive: true, force: true });
  }

  // 3. Stdio JSON-RPC framing & message handling fuzzing
  const rpcSeeds = [
    '{"jsonrpc":"2.0","id":1,"method":"ping"}\n',
    'Content-Length: 42\r\n\r\n{"jsonrpc":"2.0","id":2,"method":"tools/list"}',
    '[{"jsonrpc":"2.0","id":"x","method":"tools/call","params":{"name":"achlysia_inspect_pdf","arguments":123}}]\n',
    'Content-Length: 999999999\r\n\r\n{"jsonrpc":"2.0"}',
  ];
  for (let i = 0; i < 40; i++) {
    const frameStr = i < rpcSeeds.length ? rpcSeeds[i] : mutateString(rng, rpcSeeds[i % rpcSeeds.length], 4096);
    const t0 = startBudgetTimer();
    const drained = drainStdioMessages(Buffer.from(frameStr, "utf8"), { maxMessageBytes: 2048 });
    assert.ok(Array.isArray(drained.messages));
    assert.ok(Buffer.isBuffer(drained.remainder));
    for (const m of drained.messages) {
      let parsedMsg;
      try {
        parsedMsg = JSON.parse(m.body);
      } catch {
        continue;
      }
      const reply = await handleJsonRpcPayload(parsedMsg, null);
      assert.ok(reply === null || typeof reply === "object");
    }
    assertWithinBudget(`stdio#${i}`, t0);
  }

  // 4. Scholar XML/Atom/HTML/GARUDA fuzzing (including pathological unclosed '<' regression input)
  const arxivSeed = `<feed><entry><id>http://arxiv.org/abs/2501.0001v1</id><title>Test</title><summary>Abs</summary><author><name>A. Author</name></author></entry></feed>`;
  const pubmedSeed = `<PubmedArticleSet><PubmedArticle><MedlineCitation><PMID>123</PMID><Article><ArticleTitle>Study</ArticleTitle><Abstract><AbstractText>OK</AbstractText></Abstract></Article></MedlineCitation></PubmedArticle></PubmedArticleSet>`;
  const garudaSeed = `<div class="article-item"><a href="/documents/detail/1">Title</a><xmp class="subtitle-article">Jurnal (2025)</xmp><xmp class="abstract-article">Abstrak.</xmp></div>`;
  const unclosedAngleSoup = "<".repeat(20000) + " title";
  for (let i = 0; i < 35; i++) {
    const t0 = startBudgetTimer();
    const x = i === 0 ? unclosedAngleSoup : mutateString(rng, i % 2 === 0 ? arxivSeed : pubmedSeed, 8192);
    assert.ok(Array.isArray(parseArxivEntries(x)));
    assert.ok(Array.isArray(parsePubMedArticlesXml(x)));
    assert.equal(typeof extractTextFromEuropePmcXml(x), "string");
    assert.equal(typeof extractTextFromHtml(x), "string");
    try {
      const g = parseGarudaHtml(mutateString(rng, garudaSeed, 4096), { query: "fuzz" });
      assert.ok(Array.isArray(g));
    } catch (err) {
      assert.match(err.message, /GARUDA HTML layout drift detected/);
    }
    assertWithinBudget(`xml#${i}`, t0);
  }

  // 5. BibTeX / RIS / APA + JSON mapper regression & fuzz inputs
  const weirdItems = [
    null,
    {},
    { title: 123, authors: [null, "", 42, "Dewan Riset", "J. R. Van Der Berg"], year: "n/a", venue: { nested: true }, doi: "10.1/x" },
    { title: "}{Braces}{ Attack", authors: ["Ada, Lovelace"], year: 2026, verificationStatus: "VERIFIED_API" },
  ];
  for (let i = 0; i < 30; i++) {
    const t0 = startBudgetTimer();
    const mutatedItem =
      i < weirdItems.length
        ? weirdItems[i]
        : {
            title: mutateString(rng, "Sample Journal Paper on Security", 256),
            authors: [mutateString(rng, "Siti Aminah", 64), null, i],
            year: i % 3 === 0 ? null : 2020 + (i % 7),
            venue: i % 4 === 0 ? 999 : mutateString(rng, "IEEE Access", 64),
            type: i % 2 === 0 ? "journal-article" : "preprint",
            doi: `10.1000/${i}`,
            verificationStatus: i % 2 === 0 ? "VERIFIED_API" : "VERIFIED_PREPRINT",
          };
    assert.equal(typeof toBibtex([mutatedItem]), "string");
    assert.equal(typeof toRis([mutatedItem]), "string");
    assert.equal(typeof toApa([mutatedItem]), "string");
    assert.equal(typeof mapOpenAlexWork(mutatedItem), "object");
    assert.equal(typeof mapCrossrefItem({ author: mutatedItem?.authors, title: mutatedItem?.title }), "object");
    assert.equal(typeof mapDoajArticle({ bibjson: mutatedItem }), "object");
    assert.equal(typeof mapSemanticScholarPaper(mutatedItem), "object");
    assertWithinBudget(`bibtex-mapper#${i}`, t0);
  }

  const rssGrowth = process.memoryUsage().rss - rssStart;
  assert.ok(
    rssGrowth < 96 * 1024 * 1024,
    `Fuzz suite RSS growth exceeded 96 MiB budget (${rssGrowth} bytes)`
  );
});
