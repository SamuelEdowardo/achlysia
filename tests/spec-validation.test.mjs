import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { TOOLS } from "../scripts/mcp_server.mjs";
import { packMcpb, validateMcpbManifest } from "../scripts/pack_mcpb.mjs";
import { DEFAULT_RESOURCE_LIMITS } from "../scripts/resource_limits.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function parseFrontmatter(markdown) {
  const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  assert.ok(match, "SKILL.md must begin with YAML frontmatter");
  const block = match[1];

  const nameMatch = block.match(/^name:\s*(.+)$/m);
  const licenseMatch = block.match(/^license:\s*(.+)$/m);

  const extractFoldedOrScalar = (key) => {
    const folded = block.match(new RegExp(`^${key}:\\s*>-\\s*\\r?\\n((?:[ \\t]+.*\\r?\\n?)+)`, "m"));
    if (folded) {
      return folded[1].replace(/\r?\n[ \t]+/g, " ").replace(/\s+/g, " ").trim();
    }
    const inline = block.match(new RegExp(`^${key}:\\s*(.+)$`, "m"));
    return inline ? inline[1].replace(/^["']|["']$/g, "").trim() : "";
  };

  return {
    name: nameMatch ? nameMatch[1].trim() : "",
    license: licenseMatch ? licenseMatch[1].trim() : "",
    description: extractFoldedOrScalar("description"),
    compatibility: extractFoldedOrScalar("compatibility"),
  };
}

test("SKILL.md complies with agentskills.io frontmatter limits", () => {
  const skillText = fs.readFileSync(path.join(ROOT, "SKILL.md"), "utf8");
  const fm = parseFrontmatter(skillText);

  assert.equal(fm.name, "achlysia");
  assert.match(fm.name, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  assert.ok(fm.name.length <= 64);

  assert.ok(fm.description.length > 0, "description must be non-empty");
  assert.ok(
    fm.description.length <= 1024,
    `description length ${fm.description.length} exceeds 1024-char agentskills.io cap`
  );

  assert.ok(fm.compatibility.length > 0, "compatibility field should be present");
  assert.ok(
    fm.compatibility.length <= 500,
    `compatibility length ${fm.compatibility.length} exceeds 500-char agentskills.io cap`
  );
  assert.equal(fm.license, "MIT");
});

test("v1.0 token-budget guardrails keep SKILL.md and modules lean", () => {
  const skillLen = fs.readFileSync(path.join(ROOT, "SKILL.md"), "utf8").length;
  assert.ok(skillLen <= 5000, `SKILL.md (${skillLen} chars) exceeds 5,000-char v1.0 token cap`);

  for (const modFile of fs.readdirSync(path.join(ROOT, "references", "modules"))) {
    const modLen = fs.readFileSync(path.join(ROOT, "references", "modules", modFile), "utf8").length;
    assert.ok(modLen <= 4500, `${modFile} (${modLen} chars) exceeds 4,500-char module cap`);
  }
});

test("All relative markdown links in SKILL.md and references resolve on disk", () => {
  const files = [
    path.join(ROOT, "SKILL.md"),
    ...fs.readdirSync(path.join(ROOT, "references"), { withFileTypes: true }).flatMap((ent) => {
      const full = path.join(ROOT, "references", ent.name);
      if (ent.isDirectory()) {
        return fs.readdirSync(full).map((f) => path.join(full, f));
      }
      return ent.name.endsWith(".md") ? [full] : [];
    }),
  ];

  const linkRe = /\[[^\]]+\]\((\.\.?\/[^)#\s]+)\)/g;
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    for (const m of content.matchAll(linkRe)) {
      const target = path.resolve(path.dirname(file), m[1]);
      assert.ok(
        fs.existsSync(target),
        `Broken relative link ${m[1]} in ${path.relative(ROOT, file)}`
      );
    }
  }
});

test("Core skill and modules remain tool-agnostic without Antigravity-only tool names", () => {
  const files = [
    path.join(ROOT, "SKILL.md"),
    ...fs
      .readdirSync(path.join(ROOT, "references", "modules"))
      .map((f) => path.join(ROOT, "references", "modules", f)),
  ];

  const forbidden = /\b(invoke_subagent|run_workflow|Antigravity read_file|search_web)\b/;
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(
      content,
      forbidden,
      `Host-specific tool coupling found in ${path.relative(ROOT, file)}`
    );
  }
});

test("evals/trigger-and-integrity-evals.json is valid and complete", () => {
  const raw = fs.readFileSync(path.join(ROOT, "evals", "trigger-and-integrity-evals.json"), "utf8");
  const parsed = JSON.parse(raw);
  assert.equal(parsed.skill, "achlysia");
  assert.ok(Array.isArray(parsed.cases) && parsed.cases.length >= 11);
  for (const c of parsed.cases) {
    assert.ok(c.id && c.category && c.prompt);
    assert.ok(Array.isArray(c.assertions) && c.assertions.length > 0);
  }
});

test("Claude plugin, marketplace, and MCPB manifest schemas match package.json version and pack cleanly", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  const plugin = JSON.parse(fs.readFileSync(path.join(ROOT, ".claude-plugin", "plugin.json"), "utf8"));
  const marketplace = JSON.parse(fs.readFileSync(path.join(ROOT, ".claude-plugin", "marketplace.json"), "utf8"));
  const mcpb = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));

  // Version parity across all packaging surfaces
  assert.equal(plugin.version, pkg.version, "plugin.json version must match package.json");
  assert.equal(marketplace.version, pkg.version, "marketplace.json version must match package.json");
  assert.equal(mcpb.version, pkg.version, "manifest.json (.mcpb) version must match package.json");

  // Claude plugin manifest checks (single skill at root SKILL.md, no skills/ conflict)
  assert.equal(plugin.name, "achlysia");
  assert.match(plugin.name, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  assert.doesNotMatch(plugin.name, /^(?:claude|anthropic|anthropics|cc-plugin)-/);
  assert.equal(plugin.license, "MIT");
  assert.equal(fs.existsSync(path.join(ROOT, "skills")), false, "Keep root SKILL.md without duplicate skills/ folder");
  assert.equal("skills" in plugin, false, "Do not override single-skill root layout with plugin.json skills key");
  assert.equal(plugin.mcpServers?.achlysia?.command, "node");
  assert.deepEqual(plugin.mcpServers?.achlysia?.args, ["${CLAUDE_PLUGIN_ROOT}/scripts/mcp_server.mjs"]);

  // Marketplace manifest checks
  assert.match(marketplace.name, /^[A-Za-z0-9][A-Za-z0-9._-]*$/);
  assert.ok(marketplace.owner?.name);
  assert.equal(marketplace.plugins?.length, 1);
  assert.equal(marketplace.plugins[0].name, "achlysia");
  assert.equal(marketplace.plugins[0].source, "./");
  assert.equal("version" in marketplace.plugins[0], false, "Avoid duplicating plugin version in marketplace entry");

  // MCPB manifest + reproducible pack roundtrip
  const check = validateMcpbManifest(ROOT);
  assert.equal(check.valid, true, check.errors.join("; "));
  assert.equal(mcpb.manifest_version, "0.3");
  assert.equal(mcpb.server?.type, "node");
  assert.equal(mcpb.server?.entry_point, "scripts/mcp_server.mjs");
  assert.deepEqual(mcpb.tools.map((t) => t.name), TOOLS.map((t) => t.name));

  const tmpOutDir = fs.mkdtempSync(path.join(os.tmpdir(), "achlysia-mcpb-test-"));
  try {
    const outFile = path.join(tmpOutDir, `achlysia-v${pkg.version}.mcpb`);
    const packed = packMcpb({ rootDir: ROOT, outPath: outFile });
    assert.ok(fs.existsSync(outFile));
    assert.ok(packed.files.includes("manifest.json"));
    assert.ok(packed.files.includes("scripts/mcp_server.mjs"));
    assert.ok(packed.files.includes("SKILL.md"));
    const zipBytes = fs.readFileSync(outFile);
    assert.equal(zipBytes.subarray(0, 4).toString("hex"), "504b0304", "Output .mcpb must have PKZIP signature");
    assert.ok(zipBytes.includes(Buffer.from("scripts/mcp_server.mjs")), "ZIP must contain scripts/mcp_server.mjs");

    // Version drift detection in isolated copy
    fs.cpSync(path.join(ROOT, ".claude-plugin"), path.join(tmpOutDir, ".claude-plugin"), { recursive: true });
    for (const dir of ["scripts", "references", "adapters", "examples"]) {
      fs.cpSync(path.join(ROOT, dir), path.join(tmpOutDir, dir), { recursive: true });
    }
    for (const f of ["package.json", "manifest.json", "SKILL.md", "LICENSE", "README.md"]) {
      fs.copyFileSync(path.join(ROOT, f), path.join(tmpOutDir, f));
    }
    const driftedManifest = { ...mcpb, version: "9.9.9" };
    fs.writeFileSync(path.join(tmpOutDir, "manifest.json"), JSON.stringify(driftedManifest, null, 2));
    const driftCheck = validateMcpbManifest(tmpOutDir);
    assert.equal(driftCheck.valid, false);
    assert.ok(driftCheck.errors.some((e) => e.includes("9.9.9")));
  } finally {
    fs.rmSync(tmpOutDir, { recursive: true, force: true });
  }
});

test("Single bilingual README replaces README.id.md with parallel EN/ID coverage and zero broken links", () => {
  assert.equal(fs.existsSync(path.join(ROOT, "README.id.md")), false, "README.id.md must be removed");
  const readme = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
  assert.doesNotMatch(readme, /README\.id\.md/, "README.md must not link to deleted README.id.md");

  // Both EN and ID blocks must cover key sections and all 7 modules
  assert.match(readme, /\*\*EN:\*\*/);
  assert.match(readme, /\*\*ID:\*\*/);
  for (const mod of ["Forge", "Scholar", "Lens", "Argus", "Enchant", "Paraphrasing", "Scout"]) {
    assert.ok(readme.includes(mod), `README.md missing module ${mod}`);
  }
  assert.match(readme, /When to use:/);
  assert.match(readme, /Kapan dipakai:/);
  assert.match(readme, /Example prompt:/);
  assert.match(readme, /Contoh prompt:/);
  assert.match(readme, /Expected output:/);
  assert.match(readme, /Keluaran yang diharapkan:/);
  assert.match(readme, /npx skills add SamuelEdowardo\/achlysia/);
  assert.match(readme, /marketplace add SamuelEdowardo\/achlysia/);
  assert.match(readme, /\.mcpb/);
  assert.match(readme, /MIT License/);

  // Relative markdown links inside README.md (except CHANGELOG.md added in Butir 6 or skip? Wait: check existing targets!)
  const linkRe = /\[[^\]]+\]\((\.\/[^)#\s]+)\)/g;
  for (const m of readme.matchAll(linkRe)) {
    if (m[1] === "./CHANGELOG.md") continue; // CHANGELOG.md created in release step (Butir 6)
    const target = path.resolve(ROOT, m[1]);
    assert.ok(fs.existsSync(target), `Broken relative link in README.md: ${m[1]}`);
  }
});

test("PRIVACY.md limits match skill_router.mjs frontmatter and scholarly_search.mjs OA PDF constants", () => {
  const privacy = fs.readFileSync(path.join(ROOT, "PRIVACY.md"), "utf8");
  const routerCode = fs.readFileSync(path.join(ROOT, "scripts/skill_router.mjs"), "utf8");
  const scholarCode = fs.readFileSync(path.join(ROOT, "scripts/scholarly_search.mjs"), "utf8");

  const chunkMatch = routerCode.match(/FRONTMATTER_CHUNK_BYTES\s*=\s*(\d+)/);
  const maxMatch = routerCode.match(/FRONTMATTER_MAX_BYTES\s*=\s*(\d+)/);
  assert.ok(chunkMatch && maxMatch, "skill_router.mjs must define FRONTMATTER_CHUNK_BYTES and FRONTMATTER_MAX_BYTES");
  const chunkBytes = Number(chunkMatch[1]);
  const maxBytes = Number(maxMatch[1]);
  assert.equal(chunkBytes, 4096);
  assert.equal(maxBytes, 65536);

  assert.doesNotMatch(privacy, /up to [`']?4,096[`']?\s*bytes|maksimal [`']?4\.096[`']?\s*byte/i);
  assert.match(privacy, /4,096[`']?-byte chunks/i);
  assert.match(privacy, /65,536[`']?\s*bytes/i);
  assert.match(privacy, /chunk [`']?4\.096[`']?\s*byte/i);
  assert.match(privacy, /65\.536[`']?\s*byte/i);

  assert.match(scholarCode, /MAX_OA_PDF_BYTES\s*=\s*15\s*\*\s*1024\s*\*\s*1024/);
  assert.match(privacy, /15 MiB/);
});

test("CI workflow removes third-party Windows Poppler downloads (W012), and resource-limits.md matches DEFAULT_RESOURCE_LIMITS", () => {
  const ciYml = fs.readFileSync(path.join(ROOT, ".github", "workflows", "ci.yml"), "utf8");
  assert.doesNotMatch(ciYml, /oschwartz10612|poppler-windows|Release-26\.09\.0-0\.zip|Invoke-WebRequest/i);
  assert.doesNotMatch(ciYml, /https?:\/\//i, "ci.yml must contain zero external download URLs");
  assert.match(ciYml, /poppler-utils/);
  assert.match(ciYml, /pure-js-zlib/);

  const limitsMd = fs.readFileSync(path.join(ROOT, "references", "resource-limits.md"), "utf8");
  const expectedNums = [
    DEFAULT_RESOURCE_LIMITS.maxLocalPdfBytes.toLocaleString("en-US"),
    DEFAULT_RESOURCE_LIMITS.maxPdfStreamInflatedBytes.toLocaleString("en-US"),
    DEFAULT_RESOURCE_LIMITS.maxPdfTotalInflatedBytes.toLocaleString("en-US"),
    DEFAULT_RESOURCE_LIMITS.maxPdfStreams.toLocaleString("en-US"),
    String(DEFAULT_RESOURCE_LIMITS.maxPdfCompressionRatio),
    DEFAULT_RESOURCE_LIMITS.pdftotextTimeoutMs.toLocaleString("en-US"),
    DEFAULT_RESOURCE_LIMITS.maxApiJsonBytes.toLocaleString("en-US"),
    DEFAULT_RESOURCE_LIMITS.maxApiTextBytes.toLocaleString("en-US"),
    DEFAULT_RESOURCE_LIMITS.maxOaPdfBytes.toLocaleString("en-US"),
    DEFAULT_RESOURCE_LIMITS.maxMcpMessageBytes.toLocaleString("en-US"),
  ];
  for (const numStr of expectedNums) {
    assert.ok(limitsMd.includes(numStr), `references/resource-limits.md missing documented default constant value ${numStr}`);
  }

  const skillText = fs.readFileSync(path.join(ROOT, "SKILL.md"), "utf8");
  assert.match(skillText, /UNTRUSTED DATA/);
  assert.match(skillText, /Any idea\/plan/);
  assert.match(skillText, /Critique any argument, idea, plan, proposal, or decision/);
});
