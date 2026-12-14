#!/usr/bin/env node
/**
 * Achlysia MCPB Bundle Validator & Reproducible Packager (Zero-Dependency).
 * Validates manifest.json + cross-manifest version parity and packs a clean
 * .mcpb (ZIP) bundle containing only the Node.js runtime files needed by
 * Claude Desktop without adding npm dependencies or committing binary artifacts.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const RUNTIME_FILES = [
  "manifest.json",
  "package.json",
  "SKILL.md",
  "LICENSE",
  "PRIVACY.md",
  "README.md",
];

const RUNTIME_DIRS = [
  "scripts",
  "references",
  "adapters",
  "examples",
];

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function walkFiles(baseDir, relDir) {
  const fullDir = path.join(baseDir, relDir);
  if (!fs.existsSync(fullDir)) return [];
  const entries = fs.readdirSync(fullDir, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    const relPath = path.posix.join(relDir.replace(/\\/g, "/"), entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(baseDir, relPath));
    } else if (entry.isFile()) {
      results.push(relPath);
    }
  }
  return results.sort();
}

export function collectMcpbFiles(rootDir = DEFAULT_ROOT) {
  const files = [];
  for (const rel of RUNTIME_FILES) {
    if (fs.existsSync(path.join(rootDir, rel))) {
      files.push(rel);
    }
  }
  for (const dir of RUNTIME_DIRS) {
    files.push(...walkFiles(rootDir, dir));
  }
  return [...new Set(files)].sort();
}

export function validateMcpbManifest(rootDir = DEFAULT_ROOT) {
  const errors = [];
  const pkgPath = path.join(rootDir, "package.json");
  const manifestPath = path.join(rootDir, "manifest.json");
  const pluginPath = path.join(rootDir, ".claude-plugin", "plugin.json");
  const marketplacePath = path.join(rootDir, ".claude-plugin", "marketplace.json");

  if (!fs.existsSync(pkgPath)) errors.push("Missing package.json");
  if (!fs.existsSync(manifestPath)) errors.push("Missing manifest.json");
  if (errors.length > 0) return { valid: false, errors, manifest: null };

  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

  if (manifest.manifest_version !== "0.3") {
    errors.push(`manifest_version must be "0.3", got ${JSON.stringify(manifest.manifest_version)}`);
  }
  if (!manifest.name || typeof manifest.name !== "string") {
    errors.push("manifest.name must be a non-empty string");
  }
  if (!manifest.version || manifest.version !== pkg.version) {
    errors.push(`manifest.version (${manifest.version}) must match package.json (${pkg.version})`);
  }
  if (!manifest.description || typeof manifest.description !== "string") {
    errors.push("manifest.description must be a non-empty string");
  }
  if (!manifest.author?.name) {
    errors.push("manifest.author.name is required");
  }
  if (manifest.license !== "MIT") {
    errors.push(`manifest.license must be "MIT", got ${JSON.stringify(manifest.license)}`);
  }
  if (manifest.server?.type !== "node") {
    errors.push(`manifest.server.type must be "node", got ${JSON.stringify(manifest.server?.type)}`);
  }
  const entry = manifest.server?.entry_point;
  if (!entry || !fs.existsSync(path.join(rootDir, entry))) {
    errors.push(`manifest.server.entry_point does not exist: ${entry}`);
  }
  if (manifest.server?.mcp_config?.command !== "node") {
    errors.push("manifest.server.mcp_config.command must be \"node\"");
  }
  const args = manifest.server?.mcp_config?.args;
  if (!Array.isArray(args) || !args.some((a) => String(a).includes("${__dirname}/"))) {
    errors.push("manifest.server.mcp_config.args must reference ${__dirname}/<entry_point>");
  }

  if (fs.existsSync(pluginPath)) {
    const plugin = JSON.parse(fs.readFileSync(pluginPath, "utf8"));
    if (plugin.version !== pkg.version) {
      errors.push(`.claude-plugin/plugin.json version (${plugin.version}) != package.json (${pkg.version})`);
    }
  }
  if (fs.existsSync(marketplacePath)) {
    const mp = JSON.parse(fs.readFileSync(marketplacePath, "utf8"));
    if (mp.version !== pkg.version) {
      errors.push(`.claude-plugin/marketplace.json version (${mp.version}) != package.json (${pkg.version})`);
    }
  }

  return { valid: errors.length === 0, errors, manifest, version: pkg.version };
}

/**
 * Create a deterministic standard ZIP buffer using Node built-in zlib (Deflate).
 * Fixed DOS timestamp keeps builds byte-reproducible across identical trees.
 */
export function buildZipBuffer(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  // Deterministic DOS date/time (2026-01-01 00:00:00)
  const dosTime = 0;
  const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1;

  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name.replace(/\\/g, "/"), "utf8");
    const uncompressed = Buffer.isBuffer(data) ? data : Buffer.from(data);
    const compressed = zlib.deflateRawSync(uncompressed, { level: 9 });
    const useStore = compressed.length >= uncompressed.length;
    const method = useStore ? 0 : 8;
    const payload = useStore ? uncompressed : compressed;
    const checksum = crc32(uncompressed);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed 2.0
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, payload);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(uncompressed.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralSize = centralParts.reduce((acc, b) => acc + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

export function packMcpb({ rootDir = DEFAULT_ROOT, outPath = null } = {}) {
  const check = validateMcpbManifest(rootDir);
  if (!check.valid) {
    throw new Error(`MCPB manifest validation failed:\n- ${check.errors.join("\n- ")}`);
  }
  const files = collectMcpbFiles(rootDir);
  const entries = files.map((rel) => ({
    name: rel,
    data: fs.readFileSync(path.join(rootDir, rel)),
  }));
  const zipBuf = buildZipBuffer(entries);
  const targetOut = outPath
    ? path.resolve(rootDir, outPath)
    : path.join(rootDir, "dist", `achlysia-v${check.version}.mcpb`);
  fs.mkdirSync(path.dirname(targetOut), { recursive: true });
  fs.writeFileSync(targetOut, zipBuf);
  return {
    outPath: targetOut,
    version: check.version,
    fileCount: files.length,
    files,
    bytes: zipBuf.length,
  };
}

export function parsePackArgs(argv = []) {
  const args = argv.slice(2);
  let validateOnly = false;
  let outPath = null;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--help" || arg === "-h") return { mode: "help" };
    if (arg === "--version" || arg === "-v") return { mode: "version" };
    if (arg === "--validate") {
      validateOnly = true;
    } else if (arg === "--out") {
      const next = args[i + 1];
      if (!next) throw new Error("--out requires a file path");
      outPath = next;
      i++;
    } else {
      throw new Error(`Unknown argument(s): ${arg}`);
    }
  }
  return { mode: validateOnly ? "validate" : "pack", outPath };
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  try {
    const parsed = parsePackArgs(process.argv);
    if (parsed.mode === "help") {
      console.log(
        "Usage: node scripts/pack_mcpb.mjs [--validate | --out <path> | --version | --help]\n" +
          "  (default)    Validate manifest.json and write dist/achlysia-v<version>.mcpb\n" +
          "  --validate   Validate manifest.json and version parity without writing .mcpb\n" +
          "  --out <path> Write packed .mcpb bundle to custom path"
      );
    } else if (parsed.mode === "version") {
      const pkg = JSON.parse(fs.readFileSync(path.join(DEFAULT_ROOT, "package.json"), "utf8"));
      console.log(`achlysia-pack-mcpb v${pkg.version}`);
    } else if (parsed.mode === "validate") {
      const res = validateMcpbManifest(DEFAULT_ROOT);
      if (!res.valid) {
        console.error("MCPB validation failed:\n" + res.errors.map((e) => `- ${e}`).join("\n"));
        process.exitCode = 1;
      } else {
        const files = collectMcpbFiles(DEFAULT_ROOT);
        console.log(`MCPB manifest valid (v${res.version}, ${files.length} runtime files staged).`);
      }
    } else {
      const res = packMcpb({ rootDir: DEFAULT_ROOT, outPath: parsed.outPath });
      console.log(`Packed ${res.outPath} (${res.fileCount} files, ${res.bytes} bytes).`);
    }
  } catch (err) {
    console.error(err?.message || String(err));
    process.exitCode = 1;
  }
}
