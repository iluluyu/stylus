import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { cp, mkdir, mkdtemp, readFile, readdir, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { compile, forward, getBuild, inverse, latestBuild, openProject, readReviewIndex } from '../scripts/project.mjs';
import { anchorFor, createReview, relocate } from '../scripts/review.mjs';

test('a saved equation review survives edits, repagination and a failed build', async (t) => {
  const scratch = await mkdtemp(join(tmpdir(), 'tex-preview-test-'));
  t.after(() => rm(scratch, { recursive: true, force: true }));
  const paper = join(scratch, 'paper');
  await cp(new URL('../examples/paper/', import.meta.url), paper, { recursive: true });
  const state = join(scratch, 'state');
  const project = await openProject(join(paper, 'main.tex'), { state });
  const review = createReview(project);
  const file = 'sections/results.tex';
  const path = join(paper, file);
  const original = await readFile(path, 'utf8');

  const before = await compile(project);
  const point = await forward(project, before, file, 5);
  assert.equal(point.page, 1);
  const submission = {
    build: before.id, pdf: { ...point, rects: [] }, body: 'Check the fourth-order correction.',
    submissionId: randomUUID(),
  };
  const [note, retry] = await Promise.all([review.add(before, submission), review.add(before, submission)]);
  assert.deepEqual(retry, note);
  assert.equal((await review.list(before)).length, 1);
  await assert.rejects(review.add(before, { ...submission, body: 'A different draft.' }), { status: 409 });
  assert.equal(note.source.label, 'eq:scaling');
  assert.deepEqual([note.source.from, note.source.to], [4, 7]);

  await writeFile(path, '\\clearpage\n' + original.replace('a}{L^2}', 'a}{L^2} + \\frac{b}{L^4}'));
  const after = await compile(project);
  await review.event(note.id, { body: 'Checked the fourth-order term.' }, 'agent');
  const [mapped] = await review.list(after);
  assert.equal(mapped.pdf.page, 1);
  assert.equal(mapped.current.file, file);
  assert.deepEqual([mapped.current.from, mapped.current.to], [5, 8]);
  assert.equal((await forward(project, after, file, mapped.current.line)).page, 2);
  assert.match(mapped.diff.find((line) => line.added).value, /L\^4/);
  assert.equal(mapped.replies[0].author, 'agent');

  await writeFile(path, original + '\n\\unknownReviewTestCommand\n');
  await assert.rejects(compile(project), /Undefined control sequence/);
  assert.equal((await latestBuild(project)).id, after.id);
  await review.event(note.id, { status: 'resolved' }, 'user');
  assert.equal((await review.list(after))[0].status, 'resolved');
});

test('a comment with two possible new source locations needs confirmation', () => {
  const file = 'section.tex';
  const build = (lines) => ({ sources: { [file]: { lines } } });
  const paragraph = 'The estimate converges under this assumption.';
  const anchor = anchorFor(build([paragraph]), file, 1);
  assert.equal(relocate(build(['First case', paragraph, 'Second case', paragraph]), anchor, false), null);
});

test('a moved project retains designs/rev/tex state, SyncTeX, auto-gitignore, and prunes old builds', async (t) => {
  const scratch = await mkdtemp(join(tmpdir(), 'tex-project-review-'));
  t.after(() => rm(scratch, { recursive: true, force: true }));
  const original = join(scratch, 'original');
  await mkdir(join(original, '.git'), { recursive: true });
  const sub = join(original, 'paper-a');
  await mkdir(join(sub, 'designs'), { recursive: true });
  await cp(new URL('../examples/paper/', import.meta.url), sub, { recursive: true });
  const initial = await openProject(join(sub, 'main.tex'), {});
  assert.ok(initial.dir.startsWith(join(sub, 'designs', 'rev', 'tex') + '/'));
  assert.match(basename(initial.dir), /^main-[a-f0-9]{8}$/);
  const build1 = await compile(initial);
  assert.match(build1.id, /^[a-f0-9]{10}$/);
  assert.match(await readFile(join(sub, 'designs', 'rev', '.gitignore'), 'utf8'), /^\*$/m);
  const build2 = await compile(initial);
  const build3 = await compile(initial);
  const kept = new Set(await readdir(join(initial.dir, 'builds')));
  assert.equal(kept.has(build1.id), false);
  assert.equal(kept.has(build2.id), true);
  assert.equal(kept.has(build3.id), true);

  const file = 'sections/results.tex';
  const target = await forward(initial, build3, file, 5);
  const relocated = join(scratch, 'relocated');
  await rename(original, relocated);
  const project = await openProject(join(relocated, 'paper-a', 'main.tex'), {});
  assert.equal(project.dir, initial.dir.replace(original, relocated));
  const archived = await latestBuild(project);
  assert.equal(archived.id, build3.id);
  assert.deepEqual(await forward(project, archived, file, 5), target);
  assert.equal((await inverse(project, archived, target.page, target.x, target.y)).file, file);

  const review = createReview(project);
  const note = await review.add(archived, { build: archived.id, source: { file, from: 5, to: 5 }, body: 'Async note.' });
  const indexed = await readReviewIndex(join(relocated, 'paper-a'));
  assert.equal(indexed.entries.length, 1);
  assert.equal(indexed.entries[0].kind, 'tex');
  assert.equal(indexed.entries[0].stateDir, 'tex/' + project.projectKey);
  assert.equal(indexed.entries[0].historyRef, 'refs/heads/tex/' + project.projectKey);
  assert.equal(indexed.entries[0].openCount, 1);
  await review.event(note.id, { status: 'resolved' }, 'user');
  const afterResolve = await readReviewIndex(join(relocated, 'paper-a'));
  assert.equal(afterResolve.entries[0].openCount, 0);

  const build4 = await compile(project);
  const build5 = await compile(project);
  // A resolved (but not deleted) note still needs the original PDF bundle.
  assert.deepEqual((await readdir(join(project.dir, 'builds'))).sort(), [archived.id, build4.id, build5.id].sort());
  assert.match((await readFile((await getBuild(project, note.build)).pdf)).subarray(0, 5).toString(), /^%PDF-/);
  await review.remove(note.id);
  const build6 = await compile(project);
  assert.deepEqual((await readdir(join(project.dir, 'builds'))).sort(), [build5.id, build6.id].sort());

  // A successful compile must not garbage-collect anything if review storage is unreadable.
  const ref = join(project.revDir, 'history.git', 'refs', 'heads', 'tex', project.projectKey);
  const hash = (await readFile(ref, 'utf8')).trim();
  await writeFile(ref, '1'.repeat(hash.length) + '\n');
  await assert.rejects(review.list(build6));
  const build7 = await compile(project);
  assert.deepEqual((await readdir(join(project.dir, 'builds'))).sort(), [build5.id, build6.id, build7.id].sort());
});

test('legacy review migration preserves events, tombstones and unknown files in an explicit state root', async (t) => {
  const scratch = await mkdtemp(join(tmpdir(), 'tex-legacy-review-'));
  t.after(() => rm(scratch, { recursive: true, force: true }));
  const main = join(scratch, 'paper.tex');
  await writeFile(main, '% Fixture: no build needed');
  const state = join(scratch, 'custom-store');
  const project = await openProject(main, { state });
  const notes = join(project.dir, 'notes');
  const build = { id: '1000000000', sources: {} };
  const pdf = { page: 1, x: 5, y: 6, rects: [], quote: '' };
  const note = { id: '1000000001', build: build.id, created: '2026-01-01T00:00:00Z', source: null, body: 'Legacy note', pdf };
  const reply = { id: '1000000002', created: '2026-01-02T00:00:00Z', body: 'Existing reply', author: 'agent' };
  const resolved = { id: '1000000003', created: '2026-01-04T00:00:00Z', status: 'resolved' };
  const opened = { id: '1000000004', created: '2026-01-03T00:00:00Z', status: 'open' };
  const deleted = ['1000000005', '1000000006'];
  const directory = join(notes, note.id);
  const marker = (id) => join(notes, '.deleted-' + id);
  const retiredAttachment = join(marker(deleted[1]), 'attachment.txt');
  const unknown = join(directory, '1000000007.json');
  const link = join(directory, 'custom-link');
  const unrelated = join(scratch, 'unrelated.txt');
  await Promise.all([directory, ...deleted.map(marker)].map((path) => mkdir(path, { recursive: true })));
  await Promise.all([
    writeFile(join(directory, 'note.json'), JSON.stringify(note)),
    ...[reply, resolved, opened].map((event) => writeFile(join(directory, event.id + '.json'), JSON.stringify(event))),
    writeFile(unknown, '{"unrecognized":true}'),
    writeFile(retiredAttachment, 'Keep tombstone contents.'),
    writeFile(unrelated, 'Not part of the review.'),
    symlink(unrelated, link),
  ]);

  const review = createReview(project);
  const [thread] = await review.list(build);
  assert.deepEqual(thread, { ...note, status: 'resolved', replies: [reply], current: null, diff: null });
  assert.deepEqual((await readdir(directory)).sort(), [basename(unknown), basename(link)].sort());
  assert.equal(await readFile(link, 'utf8'), 'Not part of the review.');
  assert.equal(await readFile(retiredAttachment, 'utf8'), 'Keep tombstone contents.');
  await assert.rejects(readdir(marker(deleted[0])), { code: 'ENOENT' });
  await assert.rejects(readdir(project.revDir), { code: 'ENOENT' });

  const git = async (...args) => (await promisify(execFile)('git', ['--git-dir=' + join(state, 'history.git'), ...args])).stdout.trim();
  const ref = 'refs/heads/tex/' + project.projectKey;
  assert.equal(await git('ls-tree', '--name-only', ref), 'annotations.json');
  assert.deepEqual(JSON.parse(await git('show', ref + ':annotations.json')), {
    version: 1, notes: [{ ...note, status: 'resolved', replies: [reply], statusEvents: [opened, resolved] }], deleted,
  });
  const initialRevision = await git('rev-parse', ref);
  await assert.rejects(review.add(build, { build: build.id, body: 'Old draft', submissionId: deleted[0], pdf }), { status: 409 });
  assert.deepEqual(await review.remove(deleted[0]), { deleted: deleted[0] });
  assert.equal(await git('rev-parse', ref), initialRevision);

  // A legacy writer that did not upgrade yet must not overwrite the Git ref
  // or lose its unimported files when a new installation reads the project.
  const late = { ...note, id: '1000000008', body: 'Later legacy write' };
  const lateDir = join(notes, late.id);
  await mkdir(lateDir);
  await writeFile(join(lateDir, 'note.json'), JSON.stringify(late));
  assert.deepEqual((await createReview(project).list(build)).map(({ id }) => id), [note.id]);
  assert.deepEqual(JSON.parse(await readFile(join(lateDir, 'note.json'), 'utf8')), late);
  assert.equal(await git('rev-parse', ref), initialRevision);
});
