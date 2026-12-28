#!/usr/bin/env node
// Zero-dependency repository verification suite for stylus.
// Checks:
//   1. All 9 skills/<name>/SKILL.md frontmatters (agentskills.io spec + line budget <= 190)
//   2. Markdown links and HTML <img src> / <source srcset> across README and skill docs
//   3. Structural parity between README.md (zh-CN) and README.en-US.md (en-US)
//   4. Pure-vector CSP safety for assets/*.svg (no raster <image>, <script>, or remote URLs)
//   5. evals/*.json schema and 9-skill coverage
//   6. Node contract tests (design, slides) and Python unit tests (scifig)
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdir, readFile, stat } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const EXPECTED_SKILLS = [
  "clear-writing",
  "design",
  "markdown-preview",
  "math-writing",
  "qpaper",
  "scientific-paper-writing",
  "scifig",
  "slides",
  "tex-preview",
];

async function walkMarkdown(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if ([".git", ".agents", ".pi", "node_modules", "dist", "artifacts", "__pycache__"].includes(entry.name)) {
      continue;
    }
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walkMarkdown(full)));
    else if (entry.name.endsWith(".md")) out.push(full);
  }
  return out;
}

async function checkSkillFrontmatters() {
  const entries = (await readdir(resolve(ROOT, "skills"), { withFileTypes: true }))
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  assert.deepEqual(entries, EXPECTED_SKILLS, `Unexpected skill directories: ${entries.join(", ")}`);

  for (const skill of entries) {
    const p = resolve(ROOT, "skills", skill, "SKILL.md");
    const text = await readFile(p, "utf8");
    const lines = text.trimEnd().split("\n").length;
    assert.ok(lines <= 190, `skills/${skill}/SKILL.md exceeds 190-line KISS budget (${lines} lines)`);

    const fmMatch = text.match(/^---\n([\s\S]*?)\n---\n/);
    assert.ok(fmMatch, `skills/${skill}/SKILL.md missing YAML frontmatter`);
    const fm = fmMatch[1];
    const nameMatch = fm.match(/^name:\s*(.+)$/m);
    assert.ok(nameMatch && nameMatch[1].trim() === skill, `skills/${skill}/SKILL.md frontmatter name mismatch`);

    const descMatch = fm.match(/^description:\s*(.+)$/m);
    assert.ok(descMatch, `skills/${skill}/SKILL.md missing single-line description`);
    const rawDesc = descMatch[1].trim().replace(/^"(.*)"$/, "$1");
    assert.ok(
      rawDesc.length >= 40 && rawDesc.length <= 1024,
      `skills/${skill}/SKILL.md description length ${rawDesc.length} out of [40, 1024]`
    );
    assert.match(fm, /^license:\s*.+$/m, `skills/${skill}/SKILL.md missing license`);
    assert.match(fm, /^metadata:\n(?:  [a-z0-9_-]+:\s*.+\n?)+/m, `skills/${skill}/SKILL.md missing metadata`);
  }
  console.log(`[OK] 9/9 SKILL.md frontmatters & line budgets verified`);
}

function stripCode(md) {
  return md.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]+`/g, "");
}

async function checkMarkdownAndPictureLinks() {
  const mdFiles = await walkMarkdown(ROOT);
  let checked = 0;
  for (const file of mdFiles) {
    const clean = stripCode(await readFile(file, "utf8"));
    const refs = [];
    for (const m of clean.matchAll(/!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
      refs.push(m[1]);
    }
    for (const m of clean.matchAll(/\b(?:src|srcset)="([^"]+)"/g)) {
      for (const part of m[1].split(",")) {
        const u = part.trim().split(/\s+/)[0];
        if (u) refs.push(u);
      }
    }
    for (const raw of refs) {
      const href = raw.split("#")[0].split("?")[0];
      if (!href || /^(?:https?:|mailto:|data:)/.test(href)) continue;
      const target = resolve(dirname(file), href);
      try {
        await stat(target);
        checked++;
      } catch {
        throw new Error(`Broken link in ${relative(ROOT, file)} -> ${raw}`);
      }
    }
  }
  console.log(`[OK] ${checked} local Markdown & <picture> links verified across ${mdFiles.length} .md files`);
}

async function checkReadmeParityAndSvgs() {
  const zh = await readFile(resolve(ROOT, "README.md"), "utf8");
  const en = await readFile(resolve(ROOT, "README.en-US.md"), "utf8");
  const headings = (s) => [...stripCode(s).matchAll(/^(#{1,3})\s+/gm)].map((m) => m[1]);
  assert.deepEqual(
    headings(zh),
    headings(en),
    "Heading hierarchy mismatch between README.md and README.en-US.md"
  );
  const pictures = (s) => [...s.matchAll(/<picture>/g)].length;
  assert.equal(pictures(zh), 2, "Expected 2 <picture> diagrams in README.md");
  assert.equal(pictures(en), 2, "Expected 2 <picture> diagrams in README.en-US.md");

  const svgFiles = (await readdir(resolve(ROOT, "assets"))).filter((f) => f.endsWith(".svg")).sort();
  assert.equal(svgFiles.length, 8, `Expected 8 README SVGs in assets/, found ${svgFiles.length}`);
  for (const f of svgFiles) {
    const svg = await readFile(resolve(ROOT, "assets", f), "utf8");
    assert.match(svg, /^<svg\b[\s\S]*<\/svg>\s*$/, `Invalid SVG root in assets/${f}`);
    assert.doesNotMatch(svg, /<image\b/i, `Raster <image> forbidden in assets/${f}`);
    assert.doesNotMatch(svg, /<script\b/i, `<script> forbidden in assets/${f}`);
    assert.doesNotMatch(svg, /https?:\/\/(?!www\.w3\.org\/2000\/svg)/i, `External URL forbidden in assets/${f}`);
  }
  console.log(`[OK] README zh-CN/en-US structural parity & ${svgFiles.length} pure-vector SVGs verified`);
}

async function checkEvals() {
  const evalDir = resolve(ROOT, "evals");
  const files = (await readdir(evalDir)).filter((f) => f.endsWith(".json")).sort();
  const covered = new Set();
  let total = 0;
  for (const f of files) {
    const data = JSON.parse(await readFile(resolve(evalDir, f), "utf8"));
    assert.ok(Array.isArray(data.evals) && data.evals.length > 0, `evals/${f} has no eval cases`);
    for (const c of data.evals) {
      assert.ok(EXPECTED_SKILLS.includes(c.skill), `evals/${f} case ${c.id} references unknown skill ${c.skill}`);
      assert.ok(c.prompt && c.expected_output && Array.isArray(c.expectations) && c.expectations.length >= 2);
      covered.add(c.skill);
      total++;
    }
  }
  assert.deepEqual([...covered].sort(), EXPECTED_SKILLS, "Evals do not cover all 9 skills");
  console.log(`[OK] ${total} eval cases across ${files.length} suites cover all 9/9 skills`);
}

function runSubTests() {
  execFileSync(
    process.execPath,
    ["--test", "skills/design/test/contracts.test.mjs", "skills/slides/test/contracts.test.mjs"],
    { cwd: ROOT, stdio: "inherit" }
  );
  execFileSync("python3", ["-m", "unittest", "discover", "-s", "skills/scifig/test", "-v"], {
    cwd: ROOT,
    stdio: "inherit",
  });
}

await checkSkillFrontmatters();
await checkMarkdownAndPictureLinks();
await checkReadmeParityAndSvgs();
await checkEvals();
runSubTests();
console.log("\nAll stylus repository checks passed.");
