import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  BUILTIN_MODULES,
  formatRouterMarkdown,
  listSkillCatalog,
  matchPromptToSkills,
  parseRouterArgs,
  parseSkillFrontmatter,
} from "../scripts/skill_router.mjs";

test("parseRouterArgs parses match and list options cleanly", () => {
  const m = parseRouterArgs([
    "node",
    "skill_router.mjs",
    "match",
    "--prompt",
    "carikan jurnal sinta tentang nlp",
    "--no-global",
    "--include-playbook",
    "--limit",
    "2",
    "--format",
    "markdown",
  ]);
  assert.equal(m.command, "match");
  assert.equal(m.opts.prompt, "carikan jurnal sinta tentang nlp");
  assert.equal(m.opts.includeGlobal, false);
  assert.equal(m.opts.includePlaybook, true);
  assert.equal(m.opts.limit, 2);
  assert.equal(m.opts.format, "markdown");
});

test("matchPromptToSkills routes EN/ID prompts to minimal module, declines routine debug, and attaches playbook", () => {
  const scholarMatch = matchPromptToSkills({
    prompt: "Carikan 5 jurnal SINTA dan DOAJ tentang deteksi hoaks dalam format APA",
    includeGlobal: false,
    includePlaybook: true,
    limit: 2,
  });
  assert.equal(scholarMatch.shouldActivateAchlysia, true);
  assert.equal(scholarMatch.matches[0].id, "scholar");
  assert.ok(scholarMatch.attachedPlaybook?.content.includes("Module 02: Achlysia Scholar"));

  const scoutMatch = matchPromptToSkills({
    prompt: "Tolong cari skill apa yang cocok dengan prompt saya agar irit token",
    includeGlobal: false,
  });
  assert.equal(scoutMatch.matches[0].id, "scout");

  const debugSkip = matchPromptToSkills({
    prompt: "Tolong perbaiki TypeError: Cannot read properties of undefined baris 42",
    includeGlobal: false,
  });
  assert.equal(debugSkip.shouldActivateAchlysia, false);
  assert.equal(debugSkip.inScope, false);
});

test("scanHostSkills reads only YAML frontmatter of external SKILL.md files and matches them safely", () => {
  const tmpSkillsRoot = fs.mkdtempSync(path.join(os.tmpdir(), "achlysia-scout-"));
  const customDir = path.join(tmpSkillsRoot, "bigquery-optimizer");
  fs.mkdirSync(customDir, { recursive: true });
  fs.writeFileSync(
    path.join(customDir, "SKILL.md"),
    `---
name: bigquery-optimizer
description: Optimize BigQuery SQL partitions, slots, and clustering costs cleanly.
metadata:
  version: "1.0.0"
---
# Large Body Ignored
SECRET_MARKER_SHOULD_NOT_BE_LOADED
${"X".repeat(4000)}
`,
    "utf8"
  );

  try {
    const res = matchPromptToSkills({
      prompt: "Optimize BigQuery SQL partitions and clustering costs",
      paths: [tmpSkillsRoot],
      includeGlobal: false,
      limit: 3,
    });
    assert.equal(res.hostSkillsScanned, 1);
    const hit = res.matches.find((m) => m.id === "bigquery-optimizer");
    assert.ok(hit);
    assert.equal(hit.source, "host-skill");
    assert.doesNotMatch(JSON.stringify(res), /SECRET_MARKER_SHOULD_NOT_BE_LOADED/);

    const catalog = listSkillCatalog({ paths: [tmpSkillsRoot], includeGlobal: false });
    assert.equal(catalog.builtinModules.length, BUILTIN_MODULES.length);
    assert.equal(catalog.hostSkills.length, 1);
    assert.match(formatRouterMarkdown(catalog), /bigquery-optimizer/);
    assert.ok(parseSkillFrontmatter("---\nname: demo\ndescription: |\n  Multi line\n  desc\n---\n").description.includes("Multi line"));
  } finally {
    fs.rmSync(tmpSkillsRoot, { recursive: true, force: true });
  }
});
