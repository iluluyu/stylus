import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = path.resolve(TEST_DIR, '..');
const DESIGN_CLI = path.join(SKILL_DIR, 'scripts', 'design.mjs');

function parseFrontmatter(markdown) {
  const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  assert.ok(match, 'SKILL.md must begin with YAML frontmatter');
  return match[1];
}

function collectMarkdownFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectMarkdownFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      out.push(full);
    }
  }
  return out;
}

test('SKILL.md frontmatter, length, and legacy runtime removal', () => {
  const skillPath = path.join(SKILL_DIR, 'SKILL.md');
  const text = fs.readFileSync(skillPath, 'utf8');
  const lines = text.trimEnd().split(/\r?\n/);
  assert.ok(
    lines.length >= 100 && lines.length <= 170,
    `SKILL.md should be 100-170 lines, got ${lines.length}`,
  );

  const fm = parseFrontmatter(text);
  assert.match(fm, /^name:\s*design\s*$/m);
  assert.match(fm, /^license:\s*MIT\s*$/m);
  assert.match(fm, /^compatibility:\s*".*@openartifactsai\/cli.*"\s*$/m);
  assert.match(fm, /^metadata:\s*$/m);
  assert.match(fm, /^\s+author:\s*iluluyu\s*$/m);
  assert.match(fm, /^\s+version:\s*"0\.3\.0"\s*$/m);

  const forbiddenPaths = [
    'scripts/editor',
    'scripts/server.mjs',
    'scripts/artifact.mjs',
    'artifact-type',
    'built-in-skills',
    'LICENSE.upstream',
    'NOTICE.md',
    'upstream-manifest.json',
    'package-lock.json',
  ];
  for (const rel of forbiddenPaths) {
    assert.equal(
      fs.existsSync(path.join(SKILL_DIR, rel)),
      false,
      `Legacy path must be removed: ${rel}`,
    );
  }
});

test('all internal markdown links resolve inside skills/design/', () => {
  const mdFiles = collectMarkdownFiles(SKILL_DIR);
  assert.ok(mdFiles.length >= 5, 'Expected SKILL.md, references, PROVENANCE, and example READMEs');

  const linkRe = /\[[^\]]+\]\(([^)]+)\)/g;
  for (const file of mdFiles) {
    const content = fs.readFileSync(file, 'utf8');
    let match;
    while ((match = linkRe.exec(content)) !== null) {
      const rawTarget = match[1].trim();
      if (
        rawTarget.startsWith('http://') ||
        rawTarget.startsWith('https://') ||
        rawTarget.startsWith('#') ||
        rawTarget.startsWith('mailto:')
      ) {
        continue;
      }
      const cleanTarget = rawTarget.split('#')[0];
      const resolved = path.resolve(path.dirname(file), cleanTarget);
      assert.ok(
        resolved === SKILL_DIR || resolved.startsWith(SKILL_DIR + path.sep),
        `Link "${rawTarget}" in ${path.relative(SKILL_DIR, file)} escapes skills/design/`,
      );
      assert.ok(
        fs.existsSync(resolved),
        `Broken link "${rawTarget}" in ${path.relative(SKILL_DIR, file)}`,
      );
    }
  }
});

test('all 3 examples satisfy canvas.json v3, .dc.html contracts, and design.mjs check', () => {
  const examples = ['product-cards', 'method-overview', 'research-canvas'];

  for (const name of examples) {
    const exDir = path.join(SKILL_DIR, 'examples', name);
    const projectDir = path.join(exDir, 'project');
    const canvasPath = path.join(projectDir, 'canvas.json');
    assert.ok(fs.existsSync(canvasPath), `Missing ${name}/project/canvas.json`);

    const canvas = JSON.parse(fs.readFileSync(canvasPath, 'utf8'));
    assert.equal(canvas.v, 3, `${name}: canvas.json v must be 3`);
    assert.ok(Array.isArray(canvas.order) && canvas.order.length > 0, `${name}: order must be non-empty`);
    assert.deepEqual(
      [...Object.keys(canvas.boards)].sort(),
      [...canvas.order].sort(),
      `${name}: boards keys must match order`,
    );

    for (const relBoard of canvas.order) {
      const boardSpec = canvas.boards[relBoard];
      const boardFile = path.join(projectDir, relBoard);
      assert.ok(fs.existsSync(boardFile), `${name}: missing artboard ${relBoard}`);

      const html = fs.readFileSync(boardFile, 'utf8');
      assert.ok(
        html.includes('<script src="./support.js"></script>'),
        `${name}/${relBoard}: must include <script src="./support.js"></script>`,
      );

      const propsMatch = html.match(/data-props='([^']+)'/);
      assert.ok(propsMatch, `${name}/${relBoard}: must include single-quoted data-props`);
      const props = JSON.parse(
        propsMatch[1].replace(/&amp;/g, '&').replace(/&#39;/g, "'"),
      );
      assert.deepEqual(
        props.$preview,
        { width: boardSpec.w, height: boardSpec.h },
        `${name}/${relBoard}: $preview must match boards frame w/h`,
      );
    }

    const raw = execFileSync(process.execPath, [DESIGN_CLI, 'check', exDir, '--json'], {
      encoding: 'utf8',
    });
    const result = JSON.parse(raw);
    assert.equal(result.type, 'design', `${name}: check type must be "design"`);
    assert.deepEqual(result.findings, [], `${name}: check findings must be empty`);
  }
});
