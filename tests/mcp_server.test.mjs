import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  RESOURCES,
  TOOLS,
  drainStdioMessages,
  handleJsonRpcMessage,
  handleJsonRpcPayload,
  serializeStdioMessage,
} from "../scripts/mcp_server.mjs";

test("MCP initialize, notifications, batch payload, and ping follow JSON-RPC 2.0", async () => {
  const init = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: { protocolVersion: "2025-03-26" },
  });
  assert.equal(init.id, 1);
  assert.equal(init.result.serverInfo.name, "achlysia-mcp");
  assert.equal(init.result.serverInfo.version, "1.0.5");
  assert.equal(init.result.protocolVersion, "2025-03-26");
  assert.ok(init.result.capabilities.resources);

  const legacyInit = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 100,
    method: "initialize",
    params: { protocolVersion: "1999-01-01" },
  });
  assert.equal(legacyInit.result.protocolVersion, "2025-03-26");

  const notif = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    method: "notifications/initialized",
  });
  assert.equal(notif, null);

  assert.equal(await handleJsonRpcMessage({ jsonrpc: "2.0", method: "ping" }), null);
  assert.equal(await handleJsonRpcMessage({ jsonrpc: "2.0", method: "tools/list" }), null);
  assert.equal(await handleJsonRpcMessage({ jsonrpc: "2.0", method: "initialize" }), null);

  const batch = await handleJsonRpcPayload([
    { jsonrpc: "2.0", method: "notifications/initialized" },
    { jsonrpc: "2.0", id: 2, method: "ping" },
  ]);
  assert.equal(batch.length, 1);
  assert.deepEqual(batch[0].result, {});
});

test("MCP tools/list, prompts/list, and resources/list expose all capabilities", async () => {
  const toolsRes = await handleJsonRpcMessage({ jsonrpc: "2.0", id: 3, method: "tools/list" });
  assert.equal(toolsRes.result.tools.length, TOOLS.length);
  for (const tool of toolsRes.result.tools) {
    assert.equal(tool.annotations?.readOnlyHint, true, `${tool.name} must carry readOnlyHint: true`);
    assert.equal(tool.annotations?.destructiveHint, false);
  }
  const searchTool = toolsRes.result.tools.find((t) => t.name === "achlysia_search_papers");
  assert.ok(searchTool.inputSchema.properties.country);
  assert.ok(searchTool.inputSchema.properties.brief);
  assert.ok(searchTool.inputSchema.properties.sources.items.enum.includes("doaj"));
  assert.ok(searchTool.inputSchema.properties.sources.items.enum.includes("garuda"));
  assert.ok(searchTool.inputSchema.properties.format.enum.includes("apa"));
  const extractTool = toolsRes.result.tools.find((t) => t.name === "achlysia_extract_pdf");
  assert.ok(extractTool.inputSchema.properties.section);
  const toolNames = toolsRes.result.tools.map((t) => t.name);
  assert.deepEqual(toolNames, [
    "achlysia_search_papers",
    "achlysia_verify_doi",
    "achlysia_citation_chain",
    "achlysia_fetch_oa_text",
    "achlysia_inspect_pdf",
    "achlysia_extract_pdf",
    "achlysia_match_skill",
    "achlysia_doctor",
  ]);

  const docCall = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 31,
    method: "tools/call",
    params: {
      name: "achlysia_doctor",
      arguments: { offline: true, format: "json" },
    },
  });
  assert.equal(docCall.result.isError, false);
  const parsedDoc = JSON.parse(docCall.result.content[0].text);
  assert.equal(parsedDoc.offline, true);
  assert.equal(
    parsedDoc.localOk,
    parsedDoc.checks.node && parsedDoc.checks.skillMd && parsedDoc.checks.mcpConfig && parsedDoc.checks.pdftotext
  );
  assert.equal(parsedDoc.ok, parsedDoc.localOk);
  assert.equal(parsedDoc.pdftotextOk, parsedDoc.checks.pdftotext);

  const badArgsCall = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 32,
    method: "tools/call",
    params: {
      name: "achlysia_doctor",
      arguments: ["invalid-array"],
    },
  });
  assert.equal(badArgsCall.error.code, -32602);

  const missingReqCall = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 33,
    method: "tools/call",
    params: {
      name: "achlysia_search_papers",
      arguments: { limit: 3 },
    },
  });
  assert.equal(missingReqCall.error.code, -32602);
  assert.match(missingReqCall.error.message, /missing required argument 'query'/);

  const outOfRangeMaxChars = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 34,
    method: "tools/call",
    params: {
      name: "achlysia_extract_pdf",
      arguments: { filePath: "paper.pdf", maxChars: 10 },
    },
  });
  assert.equal(outOfRangeMaxChars.error.code, -32602);
  assert.match(outOfRangeMaxChars.error.message, /maxChars/);

  const wrongTypeCall = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 35,
    method: "tools/call",
    params: {
      name: "achlysia_doctor",
      arguments: { offline: "yes" },
    },
  });
  assert.equal(wrongTypeCall.error.code, -32602);

  // Empty/no-argument achlysia_doctor defaults to offline: true without hitting network
  const defaultDoctor = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 36,
    method: "tools/call",
    params: { name: "achlysia_doctor" },
  });
  assert.equal(defaultDoctor.result.isError, false);
  const parsedDefaultDoc = JSON.parse(defaultDoctor.result.content[0].text);
  assert.equal(parsedDefaultDoc.offline, true);
  assert.equal(parsedDefaultDoc.networkProbes.length, 0);
  assert.equal(
    parsedDefaultDoc.localOk,
    parsedDefaultDoc.checks.node &&
      parsedDefaultDoc.checks.skillMd &&
      parsedDefaultDoc.checks.mcpConfig &&
      parsedDefaultDoc.checks.pdftotext
  );
  assert.equal(parsedDefaultDoc.ok, parsedDefaultDoc.localOk);

  const unknownKeyCall = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 37,
    method: "tools/call",
    params: { name: "achlysia_search_papers", arguments: { query: "rag", limt: 3 } },
  });
  assert.equal(unknownKeyCall.error.code, -32602);
  assert.match(unknownKeyCall.error.message, /unknown argument 'limt'/);

  const missingArgsCall = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 38,
    method: "tools/call",
    params: { name: "achlysia_search_papers" },
  });
  assert.equal(missingArgsCall.error.code, -32602);

  const badYearRange = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 39,
    method: "tools/call",
    params: { name: "achlysia_search_papers", arguments: { query: "rag", yearFrom: 2026, yearTo: 2022 } },
  });
  assert.equal(badYearRange.error.code, -32602);

  const blankDoi = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 40,
    method: "tools/call",
    params: { name: "achlysia_fetch_oa_text", arguments: { doi: "   " } },
  });
  assert.equal(blankDoi.error.code, -32602);

  const badPages = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 41,
    method: "tools/call",
    params: { name: "achlysia_extract_pdf", arguments: { filePath: "paper.pdf", pages: "5-2" } },
  });
  assert.equal(badPages.error.code, -32602);

  const matchCall = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 30,
    method: "tools/call",
    params: {
      name: "achlysia_match_skill",
      arguments: { prompt: "cari jurnal sinta dan doi", includeGlobal: false, format: "json" },
    },
  });
  assert.equal(matchCall.result.isError, false);
  const parsedMatch = JSON.parse(matchCall.result.content[0].text);
  assert.equal(parsedMatch.matches[0].id, "scholar");

  const promptsRes = await handleJsonRpcMessage({ jsonrpc: "2.0", id: 4, method: "prompts/list" });
  assert.equal(promptsRes.result.prompts.length, 8);

  const oaTool = toolsRes.result.tools.find((t) => t.name === "achlysia_fetch_oa_text");
  assert.ok(oaTool?.inputSchema?.properties?.withPdf);

  const forgePrompt = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 5,
    method: "prompts/get",
    params: { name: "achlysia_forge" },
  });
  assert.match(forgePrompt.result.messages[0].content.text, /Module 01: Achlysia Forge/);

  const resList = await handleJsonRpcMessage({ jsonrpc: "2.0", id: 10, method: "resources/list" });
  assert.equal(resList.result.resources.length, RESOURCES.length);
  assert.equal(RESOURCES.length, 16);
  assert.ok(resList.result.resources.some((r) => r.uri === "achlysia://references/modules/scout.md"));
  assert.ok(resList.result.resources.some((r) => r.uri === "achlysia://examples/argus-critique-example.md"));

  const readRef = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 11,
    method: "resources/read",
    params: { uri: "achlysia://references/budget-and-scoring.md" },
  });
  assert.match(readRef.result.contents[0].text, /Dynamic Weighting Matrix/);

  const badRes = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 12,
    method: "resources/read",
    params: { uri: "achlysia://missing" },
  });
  assert.equal(badRes.error.code, -32602);
});

test("MCP tools/call executes PDF inspection/extraction and handles errors cleanly", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "achlysia-mcp-"));
  const samplePdf = path.join(tmpDir, "test.pdf");
  fs.writeFileSync(
    samplePdf,
    "%PDF-1.4\n1 0 obj << /Type /Page >> endobj\nBT /F1 12 Tf (MCP test paper content verified.) Tj ET\n%%EOF",
    "latin1"
  );

  try {
    const inspectRes = await handleJsonRpcMessage({
      jsonrpc: "2.0",
      id: 6,
      method: "tools/call",
      params: { name: "achlysia_inspect_pdf", arguments: { filePath: samplePdf } },
    });
    assert.equal(inspectRes.result.isError, false);
    const parsedInspect = JSON.parse(inspectRes.result.content[0].text);
    assert.equal(parsedInspect.isValidPdfHeader, true);

    const extractRes = await handleJsonRpcMessage({
      jsonrpc: "2.0",
      id: 7,
      method: "tools/call",
      params: { name: "achlysia_extract_pdf", arguments: { filePath: samplePdf, format: "text" } },
    });
    assert.equal(extractRes.result.isError, false);
    assert.match(extractRes.result.content[0].text, /MCP test paper content verified\./);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const missingFileRes = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 8,
    method: "tools/call",
    params: { name: "achlysia_inspect_pdf", arguments: { filePath: "nonexistent-12345.pdf" } },
  });
  assert.equal(missingFileRes.result.isError, true);

  const badMethod = await handleJsonRpcMessage({ jsonrpc: "2.0", id: 9, method: "unknown/method" });
  assert.equal(badMethod.error.code, -32601);

  const clMsg = serializeStdioMessage({ jsonrpc: "2.0", id: 20, method: "ping", meta: "café — OK" }, "content-length");
  const clBuf = Buffer.from(clMsg, "utf8");
  const half1 = drainStdioMessages(clBuf.subarray(0, 20));
  assert.equal(half1.messages.length, 0);
  const fullCl = drainStdioMessages(Buffer.concat([half1.remainder, clBuf.subarray(20)]));
  assert.equal(fullCl.messages.length, 1);
  assert.equal(fullCl.messages[0].framing, "content-length");
  assert.equal(JSON.parse(fullCl.messages[0].body).meta, "café — OK");

  // Content-Type header before Content-Length (>128 bytes total headers) must frame cleanly
  const ctPayload = JSON.stringify({ jsonrpc: "2.0", id: 22, method: "ping", tag: "header-order" });
  const ctFrame = Buffer.from(
    `Content-Type: application/vscode-jsonrpc; charset=utf-8\r\nX-Padding-Header: ${"x".repeat(90)}\r\nContent-Length: ${Buffer.byteLength(ctPayload, "utf8")}\r\n\r\n${ctPayload}`,
    "utf8"
  );
  const ctDrained = drainStdioMessages(ctFrame);
  assert.equal(ctDrained.messages.length, 1);
  assert.equal(ctDrained.messages[0].framing, "content-length");
  assert.equal(JSON.parse(ctDrained.messages[0].body).id, 22);

  const ndRes = drainStdioMessages(Buffer.from('{"jsonrpc":"2.0","id":21,"method":"ping"}\n', "utf8"));
  assert.equal(ndRes.messages.length, 1);
  assert.equal(ndRes.messages[0].framing, "ndjson");

  const extractPureJs = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 42,
    method: "tools/call",
    params: {
      name: "achlysia_extract_pdf",
      arguments: {
        filePath: path.resolve("tests/fixtures/sample-10page-paper.pdf"),
        section: "methods",
        pureJs: true,
      },
    },
  });
  assert.equal(extractPureJs.result.isError, false);
  const parsedPureJs = JSON.parse(extractPureJs.result.content[0].text);
  assert.equal(parsedPureJs.backend, "pure-js-zlib");
  assert.equal(parsedPureJs.sectionMatched, "2. METODOLOGI PENELITIAN");

  // P1-4: Blank optional section must be ignored, not rejected with -32602
  const blankOptSection = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 43,
    method: "tools/call",
    params: {
      name: "achlysia_extract_pdf",
      arguments: {
        filePath: path.resolve("tests/fixtures/sample-10page-paper.pdf"),
        section: " ",
        pages: "1-2",
        pureJs: true,
      },
    },
  });
  assert.equal(blankOptSection.result.isError, false);
  const parsedBlankSec = JSON.parse(blankOptSection.result.content[0].text);
  assert.equal(parsedBlankSec.sectionRequested, null);
  assert.match(parsedBlankSec.text, /Clinically Isolated Syndrome/);

  // P1-4: Blank optional doi with valid pmcid must execute handler instead of -32602
  const prevFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    if (String(url).includes("PMC8247123")) {
      return new Response(
        `<article><body><sec><title>Methods</title><p>${"Verified clinical trial text ".repeat(5)}</p></sec></body></article>`,
        { status: 200 }
      );
    }
    return new Response("Not found", { status: 404 });
  };
  try {
    const blankOptDoi = await handleJsonRpcMessage({
      jsonrpc: "2.0",
      id: 44,
      method: "tools/call",
      params: {
        name: "achlysia_fetch_oa_text",
        arguments: { doi: " ", pmcid: "PMC8247123" },
      },
    });
    assert.equal(blankOptDoi.result.isError, false);
    assert.match(blankOptDoi.result.content[0].text, /PMC8247123/);
  } finally {
    globalThis.fetch = prevFetch;
  }

  // P2d: notifications/* WITH an id is a Request per JSON-RPC 2.0 and must receive a response
  const notifWithId = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 45,
    method: "notifications/initialized",
  });
  assert.equal(notifWithId.id, 45);
  assert.equal(notifWithId.error.code, -32601);

  // P2e: Partial Content-Length frame followed by EOF must emit -32700 Parse error
  const eofChild = spawnSync(
    process.execPath,
    [path.resolve("scripts/mcp_server.mjs")],
    {
      input: 'Content-Length: 50\r\n\r\n{"jsonrpc":"2.0","id":1,',
      encoding: "utf8",
    }
  );
  assert.match(eofChild.stdout, /-32700/);
  assert.match(eofChild.stdout, /incomplete Content-Length frame at EOF/);

  // P2-4: Malformed notifications without id must return null (0 bytes)
  assert.equal(await handleJsonRpcMessage({ jsonrpc: "2.0", method: 123 }), null);
  assert.equal(await handleJsonRpcMessage({ jsonrpc: "1.0", method: "notifications/initialized" }), null);
  const badReqWithId = await handleJsonRpcMessage({ jsonrpc: "2.0", id: 46, method: 123 });
  assert.equal(badReqWithId.error.code, -32600);
});

test("MCP stdio child exits cleanly on stdin EOF without hanging", async () => {
  const child = spawn(process.execPath, [path.resolve("scripts/mcp_server.mjs")], {
    stdio: ["pipe", "pipe", "pipe"],
  });
  let stdout = "";
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    stdout += chunk;
  });

  const payload = [
    JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } }),
    JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }),
    "{malformed json",
  ].join("\n") + "\n";
  child.stdin.end(payload);

  const exitCode = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill("SIGTERM");
      reject(new Error("MCP server hung on stdin EOF (>3000ms)"));
    }, 3000);
    child.on("exit", (code) => {
      clearTimeout(timer);
      resolve(code);
    });
  });

  assert.equal(exitCode, 0);
  const lines = stdout.trim().split(/\r?\n/).filter(Boolean).map((l) => JSON.parse(l));
  assert.equal(lines.length, 2);
  assert.equal(lines[0].id, 1);
  assert.equal(lines[0].result.serverInfo.version, "1.0.5");
  assert.equal(lines[1].error.code, -32700);
});
