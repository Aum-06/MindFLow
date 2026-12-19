#!/usr/bin/env node
// MindFlow AI — documentation consistency check.
//
// Automates the checks that were previously run by hand. Runs in CI via `pnpm docs:check`.
//
// What it verifies:
//   1. Relative Markdown links resolve to a file/directory that exists.
//   2. The ADR index (docs/architecture/README.md) and docs/architecture/adr/ agree.
//   3. No active doc links to a superseded/archived path outside docs/_archive/.
//   4. Requirement IDs (e.g. AUTH-001) are unique within each PRD.
//
// Dependency-free on purpose: Node builtins only, so it needs no install step.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// Directories whose Markdown is "active" (checked). docs/_archive is intentionally excluded.
const SCAN_DIRS = ["docs", "context", ".opencode", ".codex"];
const SCAN_ROOT_FILES = ["AGENTS.md", "WORKFLOW.md", "README.md"];

// Superseded paths that must only be referenced via their docs/_archive/ home.
const ARCHIVED_PATHS = [
  "docs/product/PROJECT_OVERVIEW.md",
  "docs/product/PRODUCT_VISION.md",
  "docs/product/PRODUCT_SCOPE.md",
  "docs/product/PRODUCT_ROADMAP.md",
  "docs/product/FEATURE_CATALOG.md",
  "docs/product/USER_PERSONAS.md",
  "docs/product/USER_JOURNEYS.md",
  "docs/planning/REQUIREMENTS_TRACEABILITY.md",
  "docs/planning/PRODUCT_DELIVERY_ROADMAP.md",
];

const problems = [];
const fail = (message) => problems.push(message);

function walkMarkdown(dir) {
  const absolute = join(ROOT, dir);
  const entries = readdirSync(absolute, { throwIfNoEntry: true, withFileTypes: true }) ?? [];
  const files = [];
  for (const entry of entries) {
    const rel = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "_archive" || entry.name === "node_modules") continue;
      files.push(...walkMarkdown(rel));
    } else if (entry.name.endsWith(".md")) {
      files.push(rel);
    }
  }
  return files;
}

function listMarkdownFiles() {
  const files = [];
  for (const dir of SCAN_DIRS) {
    if (!statSync(join(ROOT, dir), { throwIfNoEntry: false })) continue;
    files.push(...walkMarkdown(dir));
  }
  for (const file of SCAN_ROOT_FILES) {
    if (statSync(join(ROOT, file), { throwIfNoEntry: false })) files.push(file);
  }
  return files;
}

// Remove fenced code blocks so example links/text inside them are ignored.
function stripCodeFences(content) {
  return content.replace(/```[sS]*?```/g, "");
}

// Markdown inline link: [label](target). Matched per line to avoid spanning prose.
const LINK_RE = /\[[^\]]*\]\(([^)\s]+)(?:\s+[^)]*)?\)/g;

function checkLinks(file, content) {
  const baseDir = dirname(join(ROOT, file));
  for (const line of content.split("\n")) {
    for (const match of line.matchAll(LINK_RE)) {
      let target = match[1].trim();
      if (target.startsWith("<") && target.endsWith(">")) target = target.slice(1, -1);
      // Skip external URLs, anchors, and mail links.
      if (/^[a-z]+:/i.test(target) || target.startsWith("#")) continue;
      const withoutAnchor = target.split("#")[0];
      if (!withoutAnchor) continue;
      const resolved = resolve(baseDir, withoutAnchor);
      if (!statSync(resolved, { throwIfNoEntry: false })) {
        fail(`broken link: ${file} -> ${target}`);
      }
    }
  }
}

function checkAdrIndex() {
  const adrDir = join(ROOT, "docs/architecture/adr");
  const adrIndex = join(ROOT, "docs/architecture/README.md");
  if (
    !statSync(adrIndex, { throwIfNoEntry: false }) ||
    !statSync(adrDir, { throwIfNoEntry: false })
  ) {
    fail("ADR index or directory missing");
    return;
  }
  const indexText = readFileSync(adrIndex, "utf8");
  const onDisk = readdirSync(adrDir).filter(
    (name) => /^ADR-\d+.*\.md$/.test(name) && !name.includes("000-template"),
  );
  for (const adr of onDisk) {
    const id = adr.split("-").slice(0, 2).join("-"); // ADR-001
    if (!indexText.includes(id)) {
      fail(`ADR index missing entry for ${adr} (docs/architecture/README.md)`);
    }
  }
}

function checkStalePaths(file, content) {
  for (const path of ARCHIVED_PATHS) {
    const escaped = path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // Stale unless it is the docs/_archive/... equivalent.
    const staleRe = new RegExp(`(^|[^_a-zA-Z0-9/])${escaped}`);
    if (staleRe.test(content)) {
      fail(`stale archived-path reference in ${file}: ${path} (use docs/_archive/...)`);
    }
  }
}

function checkRequirementIds(file, content) {
  if (!/prd/i.test(file)) return;
  const seen = new Set();
  for (const match of content.matchAll(/^\|\s*([A-Z]{2,6})-(\d{3})\s*\|/gm)) {
    const id = `${match[1]}-${match[2]}`;
    if (seen.has(id)) fail(`duplicate requirement ID ${id} in ${file}`);
    seen.add(id);
  }
}

const files = listMarkdownFiles();
for (const file of files) {
  const content = stripCodeFences(readFileSync(join(ROOT, file), "utf8"));
  checkLinks(file, content);
  checkStalePaths(file, content);
  checkRequirementIds(file, content);
}
checkAdrIndex();

if (problems.length > 0) {
  console.error(`docs:check found ${problems.length} problem(s):`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}

console.log(`docs:check passed (${files.length} markdown files checked)`);
