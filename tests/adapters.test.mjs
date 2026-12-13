import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { syncOrCheckAdapters } from "../scripts/build_adapters.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("Generated multi-agent adapters are up-to-date with SKILL.md and references", () => {
  const { stale } = syncOrCheckAdapters({ rootDir: ROOT, check: true });
  assert.deepEqual(stale, [], `Run 'node scripts/build_adapters.mjs' to refresh: ${stale.join(", ")}`);
});

test("Portable adapters contain zero broken relative links and stay within size budgets", () => {
  const adapterFiles = [
    "adapters/AGENTS.md",
    "adapters/CLAUDE.md",
    "adapters/.cursor/rules/achlysia.mdc",
    "adapters/SYSTEM_PROMPT_COMPACT.md",
    "adapters/SYSTEM_PROMPT.md",
  ];
  const relLinkRe = /\[[^\]]+\]\(\.\.?\/[^)]+\)/;
  const relPathRe = /\.\.?\/references\//;
  const orphanModuleRefRe =
    /(?:\((?:forge|scholar|lens|argus|enchant|paraphrasing|scout)\.md\)|`\.\/references\/modules\/\*\.md`|containing this `SKILL\.md`)/;

  for (const rel of adapterFiles) {
    const abs = path.join(ROOT, rel);
    const content = fs.readFileSync(abs, "utf8");
    assert.doesNotMatch(
      content,
      relLinkRe,
      `Portable adapter ${rel} must be self-contained without relative links`
    );
    assert.doesNotMatch(
      content,
      relPathRe,
      `Portable adapter ${rel} must not contain raw relative reference paths`
    );
    assert.doesNotMatch(
      content,
      orphanModuleRefRe,
      `Portable adapter ${rel} must not instruct agents to look up external module files`
    );
  }

  for (const ruleRel of ["adapters/AGENTS.md", "adapters/CLAUDE.md"]) {
    const bytes = Buffer.byteLength(fs.readFileSync(path.join(ROOT, ruleRel), "utf8"), "utf8");
    assert.ok(bytes <= 10000, `${ruleRel} (${bytes} bytes) exceeds 10KB v1.0 token-budget cap`);
  }

  const compactChars = fs.readFileSync(path.join(ROOT, "adapters", "SYSTEM_PROMPT_COMPACT.md"), "utf8").length;
  assert.ok(
    compactChars <= 3500,
    `SYSTEM_PROMPT_COMPACT.md (${compactChars} chars) exceeds 3,500-char v1.0 limit`
  );

  const sysBytes = Buffer.byteLength(
    fs.readFileSync(path.join(ROOT, "adapters", "SYSTEM_PROMPT.md"), "utf8"),
    "utf8"
  );
  assert.ok(
    sysBytes <= 25000,
    `SYSTEM_PROMPT.md (${sysBytes} bytes) exceeds 25KB cap (embeds all 7 modules and disables lazy-load)`
  );
});

test("All adapters include all 7 modules and mcp_config.example.json is valid", () => {
  for (const rel of ["adapters/AGENTS.md", "adapters/SYSTEM_PROMPT_COMPACT.md", "adapters/SYSTEM_PROMPT.md"]) {
    const txt = fs.readFileSync(path.join(ROOT, rel), "utf8");
    for (const mod of ["Forge", "Scholar", "Lens", "Argus", "Enchant", "Paraphrasing", "Scout"]) {
      assert.ok(txt.includes(mod), `${rel} missing module ${mod}`);
    }
  }

  const mcpCfg = JSON.parse(
    fs.readFileSync(path.join(ROOT, "examples", "mcp_config.example.json"), "utf8")
  );
  assert.ok(mcpCfg.mcpServers?.achlysia?.command === "node");
});

test("build_adapters.mjs --version, --help, and unknown flags do not write adapter files", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "achlysia-build-adapters-"));
  try {
    fs.cpSync(path.join(ROOT, "scripts"), path.join(tmpDir, "scripts"), { recursive: true });
    fs.cpSync(path.join(ROOT, "references"), path.join(tmpDir, "references"), { recursive: true });
    fs.copyFileSync(path.join(ROOT, "SKILL.md"), path.join(tmpDir, "SKILL.md"));
    fs.copyFileSync(path.join(ROOT, "package.json"), path.join(tmpDir, "package.json"));

    const script = path.join(tmpDir, "scripts/build_adapters.mjs");
    const adaptersDir = path.join(tmpDir, "adapters");

    const ver = spawnSync(process.execPath, [script, "--version"], { encoding: "utf8" });
    assert.equal(ver.status, 0);
    assert.match(ver.stdout, /achlysia-adapters v\d+\.\d+\.\d+/);
    assert.equal(fs.existsSync(adaptersDir), false, "--version must not write adapters/");

    const help = spawnSync(process.execPath, [script, "--help"], { encoding: "utf8" });
    assert.equal(help.status, 0);
    assert.match(help.stdout, /--check/);
    assert.match(help.stdout, /--version/);
    assert.equal(fs.existsSync(adaptersDir), false, "--help must not write adapters/");

    const unknown = spawnSync(process.execPath, [script, "--bogus-flag"], { encoding: "utf8" });
    assert.equal(unknown.status, 1);
    assert.match(unknown.stderr, /Unknown argument\(s\): --bogus-flag/);
    assert.equal(fs.existsSync(adaptersDir), false, "unknown flag must not write adapters/");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
