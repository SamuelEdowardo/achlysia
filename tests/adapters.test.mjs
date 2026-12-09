import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { syncOrCheckAdapters } from "../scripts/build_adapters.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("Generated multi-agent adapters are up-to-date with SKILL.md and references", () => {
  const { stale } = syncOrCheckAdapters({ rootDir: ROOT, check: true });
  assert.deepEqual(stale, [], `Run 'node scripts/build_adapters.mjs' to refresh: ${stale.join(", ")}`);
});

test("Relative markdown links inside generated adapters resolve to real files", () => {
  const adapterFiles = [
    path.join(ROOT, "adapters", "AGENTS.md"),
    path.join(ROOT, "adapters", "CLAUDE.md"),
    path.join(ROOT, "adapters", ".cursor", "rules", "achlysia.mdc"),
  ];
  const linkRe = /\[[^\]]+\]\((\.\.?\/[^)#\s]+)\)/g;

  for (const file of adapterFiles) {
    const content = fs.readFileSync(file, "utf8");
    for (const m of content.matchAll(linkRe)) {
      const resolved = path.resolve(path.dirname(file), m[1]);
      assert.ok(fs.existsSync(resolved), `Broken link ${m[1]} in ${path.relative(ROOT, file)}`);
    }
  }
});

test("adapters/SYSTEM_PROMPT.md bundles all 6 modules and mcp_config.example.json is valid", () => {
  const sysPrompt = fs.readFileSync(path.join(ROOT, "adapters", "SYSTEM_PROMPT.md"), "utf8");
  for (const mod of ["Forge", "Scholar", "Lens", "Argus", "Enchant", "Paraphrasing"]) {
    assert.ok(sysPrompt.includes(mod), `SYSTEM_PROMPT.md missing module ${mod}`);
  }

  const mcpCfg = JSON.parse(
    fs.readFileSync(path.join(ROOT, "examples", "mcp_config.example.json"), "utf8")
  );
  assert.ok(mcpCfg.mcpServers?.achlysia?.command === "node");
});
