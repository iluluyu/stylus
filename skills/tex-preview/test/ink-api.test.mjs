import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { appendFile, cp, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { startTexServer } from '../scripts/preview.mjs';
import { forward, getBuild, openProject, readReviewIndex } from '../scripts/project.mjs';
import { createHistory } from '../scripts/review-history.mjs';
import { createReview } from '../scripts/review.mjs';
import { inkAnchor, MAX_INK_POINTS, translatePdfAnchor } from '../web/ink.js';

test('ink bounds and relocation use PDF coordinates and reject malformed paths', () => {
  assert.equal(inkAnchor(0, [[0, 0], [1, 1]]), null);
  assert.equal(inkAnchor(1, [[2, 1], [2, 1]]), null);
  assert.equal(inkAnchor(1, [[2, 1], [2, -1]]), null);
  assert.equal(inkAnchor(1, [[2, 1], [2, Infinity]]), null);
  assert.equal(inkAnchor(1, Array(MAX_INK_POINTS + 1).fill([0, 0])), null);
  const original = inkAnchor(1, [[8, 12], [5, 6], [12, 10]]);
  assert.deepEqual(original, { page: 1, x: 8.5, y: 9, rects: [[5, 6, 12, 12]], quote: '', ink: [[8, 12], [5, 6], [12, 10]] });
  assert.deepEqual(translatePdfAnchor(original, 2, 5, 10), inkAnchor(2, [[13, 22], [10, 16], [17, 20]]));
});

test('PDF byte ranges, persisted ink, external replies, and deletion share the standalone API', { timeout: 25000 }, async (t) => {
  const scratch = await mkdtemp(join(tmpdir(), 'tex-ink-api-'));
  const main = join(scratch, 'main.tex');
  await cp(new URL('../examples/paper/', import.meta.url), scratch, { recursive: true });
  const server = await startTexServer(main);
  t.after(async () => { await server.close(); await rm(scratch, { recursive: true, force: true }); });
  const { url } = server;
  const request = (path, options) => fetch(url + path, options);
  const send = (path, input) => request(path, { method: 'POST', headers: { Origin: url, 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
  let state;
  for (let i = 0; i < 100; i++) {
    state = await (await request('/api/state')).json();
    if (!state.building && (state.id || state.error)) break;
    await setTimeout(100);
  }
  assert.ok(state.id && !state.error, state.error);
  const pdfPath = '/api/pdf?id=' + state.id;
  const head = await request(pdfPath, { method: 'HEAD' });
  assert.equal(head.headers.get('accept-ranges'), 'bytes');
  assert.equal(head.headers.get('content-type'), 'application/pdf');
  const size = Number(head.headers.get('content-length'));
  const range = await request(pdfPath, { headers: { Range: 'bytes=0-4' } });
  assert.equal(range.status, 206);
  assert.equal(range.headers.get('content-range'), `bytes 0-4/${size}`);
  assert.equal(await range.text(), '%PDF-');
  const suffix = await request(pdfPath, { headers: { Range: 'bytes=-6' } });
  assert.equal(suffix.status, 206);
  assert.match(await suffix.text(), /%%EOF/);
  const invalid = await request(pdfPath, { headers: { Range: `bytes=${size}-` } });
  assert.equal(invalid.status, 416);
  assert.equal(invalid.headers.get('content-range'), `bytes */${size}`);

  const project = await openProject(main, {});
  const build = await getBuild(project, state.id);
  const sync = await forward(project, build, 'sections/results.tex', 5);
  const ink = [[sync.x - 3, sync.y - 1], [sync.x, sync.y + 1], [sync.x + 3, sync.y - 1]];
  const input = { build: state.id, body: 'Drawn correction', pdf: { page: sync.page, ink }, submissionId: '012345abcdef' };
  assert.equal((await send('/api/review', { ...input, pdf: { ...input.pdf, ink: [[0, 0]] } })).status, 400);
  const created = await send('/api/review', input);
  assert.equal(created.status, 201);
  const note = await created.json();
  assert.deepEqual(note.pdf, inkAnchor(sync.page, ink));
  assert.equal(note.source.label, 'eq:scaling');
  const cli = async (...args) => {
    const script = fileURLToPath(new URL('../scripts/preview.mjs', import.meta.url));
    const { stdout } = await promisify(execFile)(process.execPath, [script, main, ...args]);
    return JSON.parse(stdout);
  };
  const compact = { kind: 'ink', page: sync.page, bounds: note.pdf.rects[0] };
  const summary = (await cli('--annotations', '--brief')).annotations[0];
  assert.deepEqual(summary.original, { file: 'sections/results.tex', from: 4, to: 7 });
  assert.deepEqual(summary.pdf, compact);
  const detail = (await cli('--annotation', note.id)).annotation;
  assert.ok(detail.current);
  assert.deepEqual(detail.pdf, compact);
  assert.equal((await cli('--annotations')).annotations[0].pdf.ink, undefined);
  assert.deepEqual((await cli('--annotation', note.id, '--full')).annotation.pdf.ink, ink);
  const before = await request('/api/review');
  assert.equal((await before.json())[0].body, input.body);
  const getSince = (response) => request('/api/review', { headers: { 'If-None-Match': response.headers.get('etag') } });
  assert.equal((await getSince(before)).status, 304);

  const cliReview = createReview(project);
  const replies = await Promise.all(['Agent verified.', 'Independent follow-up.'].map((text) => cli('--reply', note.id, text)));
  const after = await getSince(before);
  assert.deepEqual((await after.json())[0].replies.map((reply) => reply.id).sort(), replies.map((reply) => reply.id).sort());
  assert.ok(replies.every((reply) => reply.author === 'agent'));
  const deletePath = '/api/review/' + note.id;
  assert.equal((await request(deletePath, { method: 'DELETE' })).status, 403);
  const remove = () => request(deletePath, { method: 'DELETE', headers: { Origin: url } });
  const history = createHistory(project.revDir, 'tex/' + project.projectKey);
  assert.deepEqual(await (await remove()).json(), { deleted: note.id });
  const deleted = await history.read();
  assert.deepEqual(deleted.state, { version: 1, notes: [], deleted: [note.id] });
  assert.deepEqual(await (await remove()).json(), { deleted: note.id });
  assert.equal((await history.read()).revision, deleted.revision, 'retry does not write a new commit');
  assert.deepEqual(await (await getSince(after)).json(), []);
  assert.equal((await send('/api/review', input)).status, 409);
  assert.equal((await send('/api/thread', { id: note.id, body: 'stale reply' })).status, 404);
  await assert.rejects(cliReview.get(build, note.id), { status: 404 });
  assert.ok(!(await readdir(project.dir)).includes('notes'));
  const index = (await readReviewIndex(scratch)).entries[0];
  assert.deepEqual([index.openCount, index.totalCount], [0, 0]);
});

test('ink-only notes preserve provenance, and sweep deletion checks type, consent and revision', { timeout: 25000 }, async (t) => {
  const scratch = await mkdtemp(join(tmpdir(), 'tex-drawing-api-'));
  t.after(() => rm(scratch, { recursive: true, force: true }));
  const main = join(scratch, 'main.tex');
  await cp(new URL('../examples/paper/', import.meta.url), scratch, { recursive: true });
  const server = await startTexServer(main);
  t.after(() => server.close());
  const request = (path, options) => fetch(server.url + path, options);
  const send = (path, input) => request(path, { method: 'POST', headers: {
    Origin: server.url, 'Content-Type': 'application/json',
  }, body: JSON.stringify(input) });
  async function waitBuild(previous) {
    for (let i = 0; i < 150; i++) {
      const state = await (await request('/api/state')).json();
      if (!state.building && state.error) assert.fail(state.error);
      if (!state.building && state.id && state.id !== previous) return state.id;
      await setTimeout(75);
    }
    assert.fail('No new successful build.');
  }
  const build = await waitBuild();
  const menu = await request('/drawing-tools.js');
  assert.equal(menu.status, 200);
  assert.match(menu.headers.get('content-type'), /^text\/javascript/);
  const eraser = await request('/ink-eraser.js');
  assert.equal(eraser.status, 200);
  assert.equal(await eraser.text(), await readFile(new URL('../../design/scripts/editor/assets/ink-eraser.js', import.meta.url), 'utf8'));

  const page = 1;
  const ink = [[120, 110], [142, 119], [168, 110]];
  const add = (pdf, body) => send('/api/review', { build, pdf, body });
  const line = { page, ink };
  const region = { page, x: 135, y: 112, rects: [[120, 110, 168, 119]], quote: '' };
  assert.equal((await add(region, ' ')).status, 400);
  assert.equal((await add({ ...region, quote: 'Review this text' }, '')).status, 400);
  assert.equal((await send('/api/review', { build, source: { file: 'main.tex', from: 1 }, body: '' })).status, 400);
  assert.equal((await add({ ...line, inkTool: 'eraser' }, '')).status, 400);
  assert.equal((await add({ ...line, ink: [[120, 110]] }, '')).status, 400);
  async function saved(pdf, body) {
    const response = await add(pdf, body);
    assert.equal(response.status, 201);
    return response.json();
  }
  const pencil = await saved({ ...line, inkTool: 'pencil' }, ' ');
  const pen = await saved({ ...line, inkTool: 'pen' }, '');
  const legacy = await saved(line, 'Existing freehand note');
  const replyOnly = await saved({ ...line, inkTool: 'pencil' }, '');
  const box = await saved(region, 'Ordinary PDF annotation');
  assert.equal(pencil.body, '');
  assert.equal(pencil.pdf.inkTool, 'pencil');
  assert.equal(pen.pdf.inkTool, 'pen');
  assert.equal(legacy.pdf.inkTool, undefined);
  const snapshot = async () => {
    const response = await request('/api/review');
    return { tag: response.headers.get('etag'), notes: await response.json() };
  };
  const erase = (tag, ids, options) => send('/api/review/erase', { build, page, ids, tag, ...options });
  const before = await snapshot();
  assert.deepEqual(before.notes.find((note) => note.id === pen.id).pdf, inkAnchor(page, ink, 'pen'));
  assert.deepEqual(translatePdfAnchor(pen.pdf, 2, 1, 2), inkAnchor(2, [[121, 112], [143, 121], [169, 112]], 'pen'));
  for (const protectedNote of [pen, box]) {
    assert.equal((await erase(before.tag, [pencil.id, protectedNote.id], { confirmThreads: true })).status, 409);
  }
  assert.equal((await erase(before.tag, [pencil.id], { page: 2 })).status, 409);
  assert.equal((await erase(before.tag, [pencil.id, legacy.id])).status, 409);
  assert.equal((await send('/api/thread', { id: replyOnly.id, body: ' ' })).status, 400);
  assert.equal((await send('/api/thread', { id: replyOnly.id, body: 'Keep this reply' })).status, 201);
  assert.equal((await erase(before.tag, [pencil.id], { confirmThreads: true })).status, 409, 'stale review tag protects a sweep');
  const fresh = await snapshot();
  assert.equal((await erase(fresh.tag, [replyOnly.id])).status, 409, 'an unlabeled stroke with replies needs consent too');
  assert.equal(fresh.notes.length, 5);
  const silent = await erase(fresh.tag, [pencil.id]);
  assert.equal(silent.status, 200);
  assert.deepEqual(await silent.json(), { deleted: [pencil.id] });
  const confirmed = await erase((await snapshot()).tag, [legacy.id, replyOnly.id], { confirmThreads: true });
  assert.equal(confirmed.status, 200);
  assert.deepEqual(await confirmed.json(), { deleted: [legacy.id, replyOnly.id] });
  assert.deepEqual((await snapshot()).notes.map((note) => note.id).sort(), [pen.id, box.id].sort());

  const historical = await saved(line, 'Old-build note');
  const obsolete = await snapshot();
  await appendFile(main, '\n% New revision after gesture start\n');
  const newest = await waitBuild(build);
  assert.equal((await erase(obsolete.tag, [historical.id], { confirmThreads: true })).status, 409);
  const updated = await snapshot();
  assert.equal((await erase(updated.tag, [historical.id], { build: newest, confirmThreads: true })).status, 409);
  assert.ok((await snapshot()).notes.some((note) => note.id === historical.id));
});
