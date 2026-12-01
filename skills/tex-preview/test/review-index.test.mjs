import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { cp, mkdir, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

const scripts = {
  md: new URL('../../markdown-preview/scripts/annotation-store.mjs', import.meta.url),
  tex: new URL('../scripts/project.mjs', import.meta.url),
};
const options = { timeout: 20_000, skip: !existsSync(scripts.md) && 'requires both preview skills in the checkout' };

const childCode = `
  import { once } from 'node:events';
  import fs from 'node:fs/promises';
  import { syncBuiltinESMExports } from 'node:module';
  import { join } from 'node:path';
  const [script, revDir, kind, first, count, interrupt] = process.argv.slice(1);
  if (interrupt === 'true') {
    const rename = fs.rename;
    fs.rename = async (from, to) => {
      if (to === join(revDir, 'index.json')) {
        const resume = once(process, 'message');
        process.send('before-publish');
        await resume;
      }
      return rename(from, to);
    };
    syncBuiltinESMExports();
  }
  const { updateReviewIndex } = await import(script);
  const start = once(process, 'message');
  process.send('ready');
  await start;
  for (let n = Number(first); n < Number(first) + Number(count); n++) {
    const key = 'paper-' + n;
    await updateReviewIndex(revDir, kind + ':' + key, { kind, key, openCount: n });
  }
  process.disconnect();
`;

async function fixture(t) {
  const scratch = await mkdtemp(join(tmpdir(), 'preview-index-'));
  const revDir = join(scratch, 'designs', 'rev');
  const file = join(revDir, 'index.json');
  const workers = [];
  t.after(async () => {
    for (const { child } of workers) child.kill('SIGKILL');
    await Promise.allSettled(workers.map(({ closed }) => closed));
    await rm(scratch, { recursive: true, force: true });
  });
  const copies = Object.fromEntries(await Promise.all(Object.entries(scripts).map(async ([kind, script]) => {
    // Import from independent copies with no sibling skill or runtime dependencies.
    const folder = join(scratch, 'install-' + kind);
    const copy = join(folder, 'writer.mjs');
    await mkdir(folder);
    await cp(script, copy);
    for (const helper of ['review-index.mjs', 'review-history.mjs']) {
      await cp(new URL(helper, script), join(folder, helper));
    }
    return [kind, pathToFileURL(copy).href];
  })));
  const writer = (kind, start, count = 1, interrupt = false) => {
    const child = spawn(process.execPath, ['--input-type=module', '--eval', childCode,
      copies[kind], revDir, kind, String(start), String(count), String(interrupt)],
    { stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
    const closed = once(child, 'close');
    workers.push({ child, closed });
    const message = () => Promise.race([
      once(child, 'message').then(([value]) => value),
      closed.then(([code, signal]) => { throw new Error(`Writer exited before sending a message (${code}, ${signal})`); }),
    ]);
    return {
      child, closed, message, ready: message(),
      start: () => child.send('start'),
      finish: async () => assert.deepEqual(await closed, [0, null]),
    };
  };
  async function startAll(writers) {
    assert.deepEqual(await Promise.all(writers.map(({ ready }) => ready)), writers.map(() => 'ready'));
    writers.forEach((worker) => worker.start());
  }
  return { file, revDir, writer, startAll };
}

test('simultaneous Markdown and TeX writers keep all review index entries', options, async (t) => {
  const { file, revDir, writer, startAll } = await fixture(t);
  const count = 8;
  const kinds = ['md', 'tex', 'md', 'tex', 'md', 'tex', 'md', 'tex'];
  const writers = kinds.map((kind, i) => writer(kind, i * count, count));
  await startAll(writers);
  await Promise.all(writers.map((worker) => worker.finish()));

  const index = JSON.parse(await readFile(file, 'utf8'));
  assert.deepEqual(Object.keys(index).sort(), ['entries', 'updatedAt', 'version']);
  assert.equal(index.version, 1);
  assert.equal(index.updatedAt, new Date(index.updatedAt).toISOString());
  assert.equal(Object.keys(index.entries).length, kinds.length * count);
  for (let n = 0; n < kinds.length * count; n++) {
    const kind = kinds[Math.floor(n / count)];
    const key = 'paper-' + n;
    const { updatedAt, ...record } = index.entries[kind + ':' + key];
    assert.deepEqual(record, { kind, key, openCount: n });
    assert.equal(updatedAt, new Date(updatedAt).toISOString());
  }
  assert.deepEqual((await readdir(revDir)).sort(), ['.gitignore', 'index.json']);
});

test('concurrent writers recover an index lock left by a killed writer', options, async (t) => {
  const { file, revDir, writer, startAll } = await fixture(t);
  const seed = writer('tex', 0);
  await startAll([seed]);
  await seed.finish();
  const before = await readFile(file, 'utf8');

  const interrupted = writer('md', 1, 1, true);
  assert.equal(await interrupted.ready, 'ready');
  const beforePublish = interrupted.message();
  interrupted.start();
  assert.equal(await beforePublish, 'before-publish');
  assert.equal(interrupted.child.kill('SIGKILL'), true);
  assert.deepEqual(await interrupted.closed, [null, 'SIGKILL']);
  assert.equal(await readFile(file, 'utf8'), before);

  const next = [writer('tex', 2), writer('md', 3), writer('tex', 4), writer('md', 5)];
  await startAll(next);
  await Promise.all(next.map((worker) => worker.finish()));
  const { entries } = JSON.parse(await readFile(file, 'utf8'));
  assert.deepEqual(Object.keys(entries).sort(), ['md:paper-3', 'md:paper-5', 'tex:paper-0', 'tex:paper-2', 'tex:paper-4']);
  assert.deepEqual(entries['tex:paper-0'], JSON.parse(before).entries['tex:paper-0']);
  assert.deepEqual((await readdir(revDir)).sort(), ['.gitignore', 'index.json']);
});
