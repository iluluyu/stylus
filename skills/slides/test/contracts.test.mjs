import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const TEST_DIR = path.dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = path.resolve(TEST_DIR, '..');
const SLIDES_CLI = path.join(SKILL_DIR, 'scripts', 'slides.mjs');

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

test('SKILL.md frontmatter, length, neutrality, honesty rule, and legacy removal', () => {
  const skillPath = path.join(SKILL_DIR, 'SKILL.md');
  const text = fs.readFileSync(skillPath, 'utf8');
  const lines = text.trimEnd().split(/\r?\n/);
  assert.ok(
    lines.length >= 100 && lines.length <= 165,
    `SKILL.md should be 100-165 lines, got ${lines.length}`,
  );

  const fm = parseFrontmatter(text);
  assert.match(fm, /^name:\s*slides\s*$/m);
  const descMatch = fm.match(/^description:\s*"(.+)"\s*$/m);
  assert.ok(descMatch, 'SKILL.md must have a single-line quoted description');
  assert.ok(
    descMatch[1].length < 1024,
    `description must be < 1024 chars, got ${descMatch[1].length}`,
  );
  assert.match(fm, /^license:\s*MIT\s*$/m);
  assert.match(fm, /^compatibility:\s*".*@openartifactsai\/cli.*"\s*$/m);
  assert.match(fm, /^metadata:\s*$/m);
  assert.match(fm, /^\s+author:\s*iluluyu\s*$/m);
  assert.match(fm, /^\s+version:\s*"0\.3\.0"\s*$/m);

  // Model-neutral wording & non-fabrication guardrail
  assert.doesNotMatch(text, /\b(Claude|ChatGPT|GPT-4|OpenAI|Anthropic|Gemini)\b/i);
  assert.match(text, /never fabricate/i);

  // Legacy path references must not appear in SKILL.md
  const forbiddenMentions = [
    'agents/',
    'starter-components',
    'built-in-skills',
    'scripts/serve.mjs',
    'scripts/standalone.mjs',
    'scripts/export-pdf.mjs',
    'deck-stage.js',
    'gen-pptx',
  ];
  for (const token of forbiddenMentions) {
    assert.equal(
      text.includes(token),
      false,
      `SKILL.md must not reference legacy token: ${token}`,
    );
  }

  // Legacy files/directories must be completely removed from skills/slides/
  const forbiddenPaths = [
    'agents',
    'starter-components',
    'artifacts',
    'built-in-skills',
    'scripts/serve.mjs',
    'scripts/standalone.mjs',
    'scripts/export-pdf.mjs',
    'references/export.md',
    'references/html-format.md',
    'references/notes-and-animations.md',
    'references/stage-contract.md',
    'references/testing.md',
    'examples/research-deck/index.html',
    'examples/research-deck/pptx.json',
    'examples/research-deck/pptx-screenshots.json',
    'test/browser-smoke.mjs',
    'test/install-smoke.mjs',
  ];
  for (const rel of forbiddenPaths) {
    assert.equal(
      fs.existsSync(path.join(SKILL_DIR, rel)),
      false,
      `Legacy path must be removed: ${rel}`,
    );
  }
});

test('all internal markdown links resolve inside skills/slides/', () => {
  const mdFiles = collectMarkdownFiles(SKILL_DIR);
  assert.ok(mdFiles.length >= 6, 'Expected SKILL.md, 3 references, PROVENANCE, and 2 example READMEs');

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
        `Link "${rawTarget}" in ${path.relative(SKILL_DIR, file)} escapes skills/slides/`,
      );
      assert.ok(
        fs.existsSync(resolved),
        `Broken link "${rawTarget}" in ${path.relative(SKILL_DIR, file)}`,
      );
    }
  }
});

test('both examples satisfy deck.json v5, deck.css, slides/<id>.html contracts, and slides.mjs check', () => {
  const examples = ['research-deck', 'product-brief'];

  for (const name of examples) {
    const exDir = path.join(SKILL_DIR, 'examples', name);
    const projectDir = path.join(exDir, 'project');
    const deckPath = path.join(projectDir, 'deck.json');
    const cssPath = path.join(projectDir, 'deck.css');
    assert.ok(fs.existsSync(deckPath), `Missing ${name}/project/deck.json`);
    assert.ok(fs.existsSync(cssPath), `Missing ${name}/project/deck.css`);

    const deck = JSON.parse(fs.readFileSync(deckPath, 'utf8'));
    assert.equal(deck.v, 5, `${name}: deck.json v must be 5`);
    assert.equal(deck.lists, 'css', `${name}: deck.json lists must be "css"`);
    assert.deepEqual(
      deck.format,
      { v: 1, shared: ['project/deck.css'] },
      `${name}: deck.json format must reference project/deck.css`,
    );
    assert.ok(
      deck.createdOnFiles && deck.createdOnFiles.v === 1 && typeof deck.createdOnFiles.at === 'string',
      `${name}: deck.json must carry createdOnFiles`,
    );
    assert.ok(typeof deck.title === 'string' && deck.title.trim().length > 0, `${name}: title required`);
    assert.ok(Array.isArray(deck.order) && deck.order.length >= 3, `${name}: order must have >= 3 slides`);
    assert.ok(deck.order.includes(deck.cover), `${name}: cover must be in order`);

    for (const slideId of deck.order) {
      const slideFile = path.join(projectDir, 'slides', `${slideId}.html`);
      assert.ok(fs.existsSync(slideFile), `${name}: missing slide file slides/${slideId}.html`);
      const html = fs.readFileSync(slideFile, 'utf8');
      assert.ok(
        html.includes(`<section id="${slideId}"`),
        `${name}/slides/${slideId}.html: must start with <section id="${slideId}"`,
      );
      assert.doesNotMatch(
        html,
        /<(!doctype|html|head|body|script)\b/i,
        `${name}/slides/${slideId}.html: must not contain outer document or script tags`,
      );
    }

    const raw = execFileSync(process.execPath, [SLIDES_CLI, 'check', exDir, '--json'], {
      encoding: 'utf8',
    });
    const result = JSON.parse(raw);
    assert.equal(result.type, 'slides', `${name}: check type must be "slides"`);
    assert.deepEqual(result.findings, [], `${name}: check findings must be empty`);
  }
});
