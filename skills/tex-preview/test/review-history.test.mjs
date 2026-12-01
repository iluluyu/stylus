import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { createHistory } from '../scripts/review-history.mjs';

const scripts = {
  tex: new URL('../scripts/review-history.mjs', import.meta.url),
  md: new URL('../../markdown-preview/scripts/review-history.mjs', import.meta.url),
};
const both = { skip: !existsSync(scripts.md) && 'requires both preview skills in the checkout' };
const run = promisify(execFile);
const cleanEnv = () => Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^GIT_/i.test(name)));
const fixture = async (t) => {
  const scratch = await mkdtemp(join(tmpdir(), 'preview-history-'));
  const root = join(scratch, 'isolated-review');
  const repo = join(root, 'history.git');
  const workers = [];
  t.after(async () => {
    for (const { subprocess } of workers) subprocess.kill('SIGKILL');
    await Promise.allSettled(workers.map(({ closed }) => closed));
    await rm(scratch, { recursive: true, force: true });
  });
  const git = async (...args) => (await run('git', [`--git-dir=${repo}`, ...args], { env: cleanEnv() })).stdout.trim();
  return { scratch, root, repo, workers, git };
};
const empty = { version: 1, notes: [], deleted: [] };

const child = `
  import assert from 'node:assert/strict';
  import { existsSync, writeFileSync } from 'node:fs';
  import { join } from 'node:path';
  import { once } from 'node:events';
  import { setTimeout as delay } from 'node:timers/promises';
  const [script, root, scratch, key, id, mode] = process.argv.slice(1);
  const { createHistory } = await import(script);
  const pause = new Int32Array(new SharedArrayBuffer(4));
  const start = once(process, 'message');
  process.send('ready');
  await start;
  const history = createHistory(root, key, mode === 'migrate' ? {
    async loadLegacy() {
      writeFileSync(join(scratch, 'loaded-' + id), '');
      while (!existsSync(join(scratch, 'release'))) await delay(5);
      return { version: 1, notes: [{ id: 'legacy-' + id }], deleted: ['old'] };
    },
    async cleanupLegacy(state) {
      assert.deepEqual(state.notes, [{ id: 'legacy-' + id }]);
      writeFileSync(join(scratch, 'cleaned-' + id), JSON.stringify(state));
    },
  } : undefined);
  let attempts = 0;
  const value = await history.update('Append ' + id, (state, prior) => {
    if (++attempts === 1 && mode === 'first') {
      assert.equal(prior, '');
      writeFileSync(join(scratch, 'loaded-' + id), '');
      const deadline = Date.now() + 10000;
      while (!existsSync(join(scratch, 'release'))) {
        assert(Date.now() < deadline, 'barrier not released');
        Atomics.wait(pause, 0, 0, 5);
      }
    }
    const index = state.notes.length;
    state.notes.push({ id, index, prior });
    return { id, index, prior, attempts };
  });
  assert.deepEqual((await history.read()).state.notes.find((note) => note.id === id),
    { id: value.id, index: value.index, prior: value.prior });
  process.disconnect();
`;

async function children(context, key, count, mode) {
  const { root, scratch, workers } = context;
  const copies = await Promise.all(Object.entries(scripts).map(async ([kind, source]) => {
    const destination = join(scratch, kind, 'review-history.mjs');
    await mkdir(join(scratch, kind));
    await writeFile(destination, await readFile(source));
    return pathToFileURL(destination).href;
  }));
  for (let i = 0; i < count; i++) {
    const subprocess = spawn(process.execPath, ['--input-type=module', '--eval', child,
      copies[i % 2], root, scratch, key, String(i), mode], { stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
    const closed = once(subprocess, 'close');
    const ready = Promise.race([once(subprocess, 'message').then(([msg]) => msg), closed.then(() => 'closed')]);
    workers.push({ subprocess, closed, ready });
  }
  assert.deepEqual(await Promise.all(workers.map(({ ready }) => ready)), workers.map(() => 'ready'));
  for (const { subprocess } of workers) subprocess.send('start');
  const deadline = Date.now() + 10_000;
  while ((await readdir(scratch)).filter((file) => file.startsWith('loaded-')).length !== count) {
    assert(Date.now() < deadline, 'workers did not reach barrier');
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  await writeFile(join(scratch, 'release'), '');
  for (const { closed } of workers) assert.deepEqual(await closed, [0, null]);
}

test('copies are byte-identical', both, async () => {
  assert.deepEqual(await readFile(scripts.tex), await readFile(scripts.md));
});

test('unborn history is read-only, with strict branch names and synchronous updates', async (t) => {
  const { root, repo } = await fixture(t);
  for (const key of ['', 'tex', 'json/valid', 'tex/UPPER', 'tex/..', 'tex/x/y', 'tex/x.lock', 'tex/x~1', 'md/*',
    'md/one\n', 'md/-foo', 'md/foo-', 'md/' + 'x'.repeat(251), null]) {
    assert.throws(() => createHistory(root, key), /Invalid review history key/);
  }
  const h = createHistory(root, 'tex/paper-123');
  assert.deepEqual(await h.read(), { state: empty, revision: '' });
  assert.equal(await h.update('no-op', (_, revision) => revision), '');
  await assert.rejects(h.update('failed', (state) => { state.notes.push({}); throw new Error('invalid mutation'); }), /invalid mutation/);
  await assert.rejects(h.update('bad callback', async (state) => { state.notes.push({}); }), /synchronous callback/);
  await assert.rejects(h.update('bad state', (state) => { state.version++; }), /Invalid review history state/);
  assert(!existsSync(root));
  assert(!existsSync(repo));
});

test('native snapshots, idempotent updates, independent branches, and ordinary git log/show', async (t) => {
  const { root, git } = await fixture(t);
  const tex = createHistory(root, 'tex/paper');
  const md = createHistory(root, 'md/paper');
  const notes = [{ id: 'a', status: 'resolved', source: { file: 'main.tex' },
    pdf: { ink: { points: [[1, 2], [3, 4]] } }, replies: [{ body: '中文' }] }];
  assert.equal(await tex.update('Add note', (state, prior) => {
    assert.equal(prior, '');
    state.notes = notes;
    return 'a';
  }), 'a');
  const first = await tex.read();
  assert.match(first.revision, /^[a-f0-9]{40}$/);
  first.state.notes[0].replies[0].body = 'not in history';
  assert.deepEqual((await tex.read()).state.notes, notes);
  await tex.update('Unchanged', (state) => { state.notes[0] = { ...state.notes[0], id: 'a' }; });
  await tex.update('Unchanged ordering', (state) => {
    const { id, ...fields } = state.notes[0];
    state.notes[0] = { ...fields, id };
  });
  assert.equal((await tex.read()).revision, first.revision);
  assert.deepEqual(await md.read(), { state: empty, revision: '' });
  await md.update('Markdown note', (s) => { s.notes.push({ id: 'm', kind: 'quote' }); });
  await tex.update('Delete note', (s) => { s.deleted.push(s.notes.pop().id); });
  assert.equal(await git('rev-parse', '--is-bare-repository'), 'true');
  assert.equal(await git('log', '--format=%s', 'tex/paper'), 'Delete note\nAdd note');
  assert.equal(await git('log', '--format=%an <%ae>', '-1', 'tex/paper'), 'Stylus <stylus@localhost>');
  assert.equal(await git('ls-tree', '--name-only', 'tex/paper'), 'annotations.json');
  assert.equal(await git('ls-tree', '--name-only', 'md/paper'), 'annotations.json');
  assert.deepEqual(JSON.parse(await git('show', 'tex/paper^:annotations.json')), { ...empty, notes });
  assert.deepEqual(JSON.parse(await git('show', 'tex/paper:annotations.json')), { ...empty, deleted: ['a'] });
  assert.deepEqual(JSON.parse(await git('show', 'md/paper:annotations.json')).notes, [{ id: 'm', kind: 'quote' }]);
});

test('idle polls do not spawn Git; packed and loose ref changes invalidate the cache', async (t) => {
  const { root, git } = await fixture(t);
  const reader = createHistory(root, 'md/paper');
  const writer = createHistory(root, 'md/paper');
  await writer.update('One', (s) => s.notes.push({ id: 'a' }));
  const initial = await reader.read();
  await git('pack-refs', '--all');
  const path = process.env.PATH;
  // An explicit nonexistent PATH rather than undefined (which invokes /bin lookup).
  process.env.PATH = join(root, 'no-commands');
  try {
    for (let i = 0; i < 5; i++) assert.deepEqual(await reader.read(), initial);
    assert.deepEqual(await createHistory(root, 'md/absent').read(), { state: empty, revision: '' });
  } finally {
    if (path === undefined) delete process.env.PATH;
    else process.env.PATH = path;
  }
  await writer.update('Two', (s) => s.notes.push({ id: 'b' }));
  await git('pack-refs', '--all');
  assert.equal((await reader.read()).state.notes.length, 2);
  await writer.update('Three', (s) => s.notes.push({ id: 'c' }));
  assert.equal((await reader.read()).state.notes.length, 3);
});

test('standalone helpers contend on initial publication without losing writes', { ...both, timeout: 25_000 }, async (t) => {
  const context = await fixture(t);
  await children(context, 'tex/concurrent', 8, 'first');
  const { git, root } = context;
  const { state, revision } = await createHistory(root, 'tex/concurrent').read();
  assert.deepEqual(state.notes.map((n) => n.id).sort(), Array.from({ length: 8 }, (_, i) => String(i)));
  const commits = (await git('rev-list', '--reverse', revision)).split('\n');
  assert.equal(commits.length, 8);
  assert.deepEqual(state.notes.map((n) => n.index), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(state.notes.map((n) => n.prior), ['', ...commits.slice(0, -1)]);
  assert.deepEqual(await readdir(root), ['history.git']);
  await git('fsck', '--no-dangling');
});

test('one concurrent migration wins; cleanup sees only its committed records', { ...both, timeout: 25_000 }, async (t) => {
  const context = await fixture(t);
  const { git, root, scratch } = context;
  await writeFile(join(scratch, 'unrelated'), 'retained');
  await children(context, 'md/migrate', 6, 'migrate');
  const cleaned = (await readdir(scratch)).filter((file) => file.startsWith('cleaned-'));
  assert.equal(cleaned.length, 1);
  const committed = JSON.parse(await readFile(join(scratch, cleaned[0]), 'utf8'));
  const first = (await git('rev-list', '--max-parents=0', 'md/migrate'));
  assert.deepEqual(JSON.parse(await git('show', `${first}:annotations.json`)), committed);
  const h = createHistory(root, 'md/migrate', {
    loadLegacy() { assert.fail('existing refs never reload legacy records'); },
    cleanupLegacy() { assert.fail('existing refs never delete mixed-install records'); },
  });
  const { state } = await h.read();
  assert.deepEqual(state.notes.slice(0, 1), committed.notes);
  assert.deepEqual(state.notes.slice(1).map(({ id }) => id).sort(), ['0', '1', '2', '3', '4', '5']);
  assert.deepEqual(state.deleted, ['old']);
  assert.equal(await readFile(join(scratch, 'unrelated'), 'utf8'), 'retained');
  assert.equal((await git('log', '--format=%s', 'md/migrate')).split('\n').filter((s) => s === 'Import legacy annotations').length, 1);
});

test('no legacy cleanup after failed publication; newly discovered legacy can migrate on read', async (t) => {
  const { root, repo, git } = await fixture(t);
  let legacy, cleaned;
  const h = createHistory(root, 'md/paper', {
    loadLegacy: () => legacy ?? null,
    cleanupLegacy: async (state) => {
      assert.deepEqual(JSON.parse(await git('show', 'md/paper:annotations.json')), state);
      cleaned = state;
    },
  });
  assert.deepEqual(await h.read(), { state: empty, revision: '' });
  legacy = { ...empty, deleted: ['a'] };
  await mkdir(repo, { recursive: true });
  await assert.rejects(h.read(), /Not a standalone bare review history/);
  assert.equal(cleaned, undefined);
  await rm(repo, { recursive: true });
  assert.deepEqual((await h.read()).state, legacy);
  assert.deepEqual(cleaned, legacy);
});

test('host repo, index, config, hooks, templates and Git environment are isolated', async (t) => {
  const { scratch, root, repo, git } = await fixture(t);
  const host = join(scratch, 'host');
  const template = join(scratch, 'template');
  const config = join(scratch, 'config');
  await mkdir(host);
  await mkdir(join(template, 'hooks'), { recursive: true });
  const env = cleanEnv();
  const hostGit = (...args) => run('git', args, { cwd: host, env });
  await hostGit('init', '--template=');
  await writeFile(join(host, 'project.tex'), 'source');
  await hostGit('add', 'project.tex');
  const index = join(host, '.git', 'index');
  const indexBytes = await readFile(index);
  const configBytes = await readFile(join(host, '.git', 'config'));
  await writeFile(config, `[commit]\n\tgpgSign = true\n[core]\n\thooksPath = ${join(template, 'hooks')}\n`);
  await writeFile(join(template, 'hooks', 'reference-transaction'), '#!/bin/sh\nexit 97\n', { mode: 0o700 });
  const code = `
    const { createHistory } = await import(process.argv[1]);
    const history = createHistory(process.argv[2], 'tex/paper');
    await history.update('Isolated', (s) => s.notes.push({ id: 'a' }));
  `;
  await run(process.execPath, ['--input-type=module', '--eval', code, scripts.tex.href, root], {
    cwd: host,
    env: { ...env, GIT_DIR: join(host, '.git'), GIT_COMMON_DIR: join(host, '.git'), GIT_INDEX_FILE: index,
      GIT_WORK_TREE: host, GIT_OBJECT_DIRECTORY: join(host, '.git', 'objects'), GIT_TEMPLATE_DIR: template,
      GIT_CONFIG_GLOBAL: config, GIT_CONFIG_SYSTEM: config, GIT_CONFIG_COUNT: '1',
      GIT_CONFIG_KEY_0: 'commit.gpgSign', GIT_CONFIG_VALUE_0: 'true',
      GIT_AUTHOR_NAME: 'Host', GIT_AUTHOR_EMAIL: 'host@somewhere', GIT_AUTHOR_DATE: 'invalid',
      GIT_DEFAULT_HASH: 'sha256', GIT_DEFAULT_REF_FORMAT: 'reftable' },
  });
  assert.deepEqual(await readFile(index), indexBytes);
  assert.deepEqual(await readFile(join(host, '.git', 'config')), configBytes);
  assert.equal((await hostGit('for-each-ref')).stdout, '');
  assert(!existsSync(join(repo, 'hooks')));
  assert.match(await git('rev-parse', 'tex/paper'), /^[a-f0-9]{40}$/);
  assert.equal(await git('log', '--format=%an', '-1', 'tex/paper'), 'Stylus');
  await mkdir(join(repo, 'hooks'));
  await writeFile(join(repo, 'hooks', 'reference-transaction'), '#!/bin/sh\nexit 97\n', { mode: 0o700 });
  await createHistory(root, 'tex/paper').update('Ignore local hook', (s) => s.deleted.push('b'));
  assert.equal(await git('log', '--format=%s', '-1', 'tex/paper'), 'Ignore local hook');
});

test('automatic packing bounds loose objects across short-lived history handles', { timeout: 25_000 }, async (t) => {
  const { root, git, repo } = await fixture(t);
  for (let i = 0; i < 115; i++) {
    await createHistory(root, 'md/paper').update(`Edit ${i}`, (s) => {
      s.notes = [{ id: 'a', body: 'edit ' + i }];
    });
  }
  assert((await readdir(join(repo, 'objects', 'pack'))).some((file) => file.endsWith('.pack')));
  assert(Number((await git('count-objects')).split(' ')[0]) <= 140);
  assert.equal(await git('rev-list', '--count', 'md/paper'), '115');
  await git('fsck', '--no-dangling');
});
