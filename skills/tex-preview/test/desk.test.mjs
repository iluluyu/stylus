import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { startDesk } from '../scripts/desk.mjs';

const select = (url, i, origin = url) => fetch(`${url}/open/${i}`, { method: 'POST', headers: { origin }, redirect: 'manual' });

test('workspace URL is the first paper; switching reuses isolated paper servers in the same tab', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'preview-papers-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const papers = await Promise.all(['paper $& one', 'paper two'].map(async (dir) => {
    await mkdir(join(root, dir));
    const entry = join(root, dir, 'main.tex');
    await writeFile(entry, '\\documentclass{article}\\begin{document}ok\\end{document}');
    return entry;
  }));
  const workspace = await startDesk([...papers, papers[0]]);
  const first = workspace.url;
  let second;
  try {
    const list = () => fetch(first + '/api/papers').then((r) => r.json());
    assert.deepEqual(await list(), papers.map((entry, i) => ({ entry, kind: 'tex', url: i === 0 ? first : null })));
    const html = await fetch(first).then((r) => r.text());
    assert.match(html, /id="source-pane"/);
    assert.match(html, /id="island-left"[^]*?切换论文：paper \$&amp; one/);
    assert.match(html, /formaction="\/open\/1"/);
    assert.doesNotMatch(html, /论文审阅台|target="_blank"/);
    assert.equal((await select(first, 1, 'https://example.invalid')).status, 403);
    assert.equal((await fetch(first + '/open/1')).status, 405);
    assert.equal((await select(first, 99)).status, 404);
    assert.equal((await list())[1].url, null);
    const pair = await Promise.all([select(first, 1), select(first, 1)]);
    assert.deepEqual(pair.map((r) => r.status), [303, 303]);
    second = pair[0].headers.get('location');
    assert.equal(second, pair[1].headers.get('location'));
    assert.notEqual(first, second);
    assert.match(await fetch(second).then((r) => r.text()), /切换论文：paper two/);
    assert.equal((await select(second, 0)).headers.get('location'), first);
    for (const url of [first, second]) assert.equal((await fetch(url + '/api/state').then((r) => r.json())).title, 'main.tex');
  } finally {
    await workspace.close();
  }
  for (const url of [first, second]) await assert.rejects(fetch(url));
});

test('Markdown-first and nested Markdown pages keep the same picker alongside the document selector', {
  skip: !existsSync(new URL('../../markdown-preview/node_modules/markdown-it', import.meta.url)),
}, async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'preview-mixed-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const notes = join(root, 'notes'), main = join(root, 'attention.tex');
  await mkdir(notes);
  await Promise.all([writeFile(join(notes, 'a.md'), '# A'), writeFile(join(notes, 'b.md'), '# B'),
    writeFile(main, '\\documentclass{article}\\begin{document}attention\\end{document}')]);
  const workspace = await startDesk([notes, main]);
  t.after(() => workspace.close());
  const { url } = workspace;
  for (const path of ['/', '/?p=1']) {
    const html = await fetch(url + path).then((r) => r.text());
    assert.match(html, /class="preview-island preview-island-left"[^]*?切换论文：notes/);
    assert.match(html, /id="doc-picker-trigger"/);
  }
  const second = (await select(url, 1)).headers.get('location');
  assert.notEqual(second, url);
  assert.equal((await select(second, 0)).headers.get('location'), url);
});
