import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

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

test("v3.0.0 token-budget guardrails keep SKILL.md and modules lean", () => {
  const skillLen = fs.readFileSync(path.join(ROOT, "SKILL.md"), "utf8").length;
  assert.ok(skillLen <= 5000, `SKILL.md (${skillLen} chars) exceeds 5,000-char v3.0.0 token cap`);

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
