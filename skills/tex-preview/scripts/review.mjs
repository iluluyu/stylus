import { createHash } from 'node:crypto';
import { lstat, readdir, rmdir, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { diffLines } from 'diff';
import { hasInkThreadContent, inkAnchor, isPencilInk } from '../web/ink.js';
import { ensureGitignore, forward, inverse, isId, newId, readJson, updateReviewIndex } from './project.mjs';
import { createHistory } from './review-history.mjs';

const numberedEnvironment = /\\(begin|end)\{(equation|align|alignat|gather|multline|flalign|displaymath|figure|table)\*?\}/g;
const uncomment = (line) => line.replace(/(?<!\\)(?:\\\\)*%.*$/, '');
const trimmedLines = (lines) => lines.map((line) => line.trim());
const matches = (haystack, needle) => {
  const positions = [];
  for (let i = 0; i + needle.length <= haystack.length; i++) {
    if (needle.every((line, j) => line === haystack[i + j])) positions.push(i);
  }
  return positions;
};

function environmentAt(lines, line) {
  const stack = [];
  for (const [index, source] of lines.entries()) {
    for (const [, edge, kind] of uncomment(source).matchAll(numberedEnvironment)) {
      if (edge === 'begin') stack.push({ from: index + 1, kind });
      else if (stack.at(-1)?.kind === kind) {
        const { from } = stack.pop();
        if (from <= line && line <= index + 1) return { from, to: index + 1, kind };
      }
    }
  }
  return null;
}

function selectionFor(lines, { from, to, startColumn, endColumn }) {
  if (!Number.isSafeInteger(startColumn) || !Number.isSafeInteger(endColumn) ||
      startColumn < 1 || endColumn < 1 || startColumn > lines[from - 1].length + 1 ||
      endColumn > lines[to - 1].length + 1 || (from === to && startColumn >= endColumn)) return null;
  const rows = lines.slice(from - 1, to);
  // Column offsets count UTF-16 code units, but a selector must contain complete characters.
  if (/^[\uDC00-\uDFFF]/.test(rows[0].slice(startColumn - 1)) ||
      /^[\uDC00-\uDFFF]/.test(rows.at(-1).slice(endColumn - 1))) return null;
  rows[rows.length - 1] = rows.at(-1).slice(0, endColumn - 1);
  rows[0] = rows[0].slice(startColumn - 1);
  const quote = rows.join('\n');
  return quote.trim() ? { from, to, startColumn, endColumn, quote } : null;
}

function quoteMatches(haystack, quote, accepts) {
  const positions = [];
  for (let start = haystack.indexOf(quote); start !== -1; start = haystack.indexOf(quote, start + 1)) {
    if (accepts(start, start + quote.length)) positions.push(start);
  }
  return positions;
}

function selectionAtOffset(rows, from, start, quote) {
  const excerpt = rows.join('\n');
  const position = (offset) => {
    const prefix = excerpt.slice(0, offset).split('\n');
    return { line: from + prefix.length - 1, column: prefix.at(-1).length + 1 };
  };
  const first = position(start);
  const last = position(start + quote.length);
  return { from: first.line, to: last.line, startColumn: first.column, endColumn: last.column, quote };
}

const wordStart = /^[\p{L}\p{M}\p{N}_]/u;
const wordEnd = /[\p{L}\p{M}\p{N}_]$/u;
const neighbors = (text, start, end) => [wordEnd.test(text.slice(Math.max(0, start - 2), start)),
  wordStart.test(text.slice(end, end + 2))];

export function withPdfSelection(build, anchor, quote, from = anchor?.line, to = from) {
  if (!anchor || typeof quote !== 'string') return anchor;
  quote = quote.trim();
  if (!quote || quote.length > 2000 || /[\\{}%$&#_^~\u0000]/.test(quote)) return anchor;
  const lines = build.sources[anchor.file].lines;
  const rows = lines.slice(from - 1, to);
  const searchable = rows.map((line) => {
    const content = uncomment(line);
    return content.replace(/\\(?:[\p{L}@]+|.)/gu, (token) => '\0'.repeat(token.length)) +
      '\0'.repeat(line.length - content.length);
  }).join('\n');
  const positions = quoteMatches(searchable, quote, (start, end) => {
    const [left, right] = neighbors(searchable, start, end);
    return !(left && wordStart.test(quote)) && !(right && wordEnd.test(quote));
  });
  if (positions.length !== 1) return anchor;
  const selection = selectionAtOffset(rows, from, positions[0], quote);
  return { ...anchor, line: selection.from, selection };
}

export function anchorFor(build, file, from, to = from, columns) {
  const lines = Object.hasOwn(build.sources, file) && build.sources[file].lines;
  if (!lines || !Number.isSafeInteger(from) || !Number.isSafeInteger(to) ||
      from < 1 || to < from || to > lines.length || to - from > 200) return null;
  const environment = environmentAt(lines, from);
  const target = { file, line: from, from, to, ...(environment && to <= environment.to && environment) };
  const excerpt = lines.slice(target.from - 1, target.to);
  const labels = [...excerpt.map(uncomment).join('\n').matchAll(/\\label\{([^{}]+)\}/g)];
  const selection = columns && selectionFor(lines, { ...columns, from, to });
  return {
    ...target, excerpt, ...(selection && { selection }), ...(labels.length === 1 && { label: labels[0][1] }),
    exactUnique: matches(trimmedLines(lines), trimmedLines(excerpt)).length === 1,
    before: lines.slice(Math.max(0, target.from - 4), target.from - 1),
    after: lines.slice(target.to, target.to + 3),
  };
}

function relocateSelection(anchor, mapped) {
  const { selection } = anchor;
  if (!selection) return mapped;
  const oldText = anchor.excerpt.join('\n');
  const newText = mapped.excerpt.join('\n');
  const relativeLine = selection.from - anchor.from;
  const prefix = anchor.excerpt.slice(0, relativeLine).join('\n');
  const offset = prefix.length + (relativeLine ? 1 : 0) + selection.startColumn - 1;
  const { quote } = selection;
  if (!quote || oldText.slice(offset, offset + quote.length) !== quote) return mapped;
  if (oldText === newText) {
    mapped.selection = selectionAtOffset(mapped.excerpt, mapped.from, offset, quote);
  } else {
    const boundary = neighbors(oldText, offset, offset + quote.length);
    const withBoundary = (text) => (start, end) => neighbors(text, start, end)
      .every((word, index) => word === boundary[index]);
    const positions = quoteMatches(newText, quote, withBoundary(newText));
    const previous = quoteMatches(oldText, quote, withBoundary(oldText));
    const linePrefix = (text, start) => start ? text.slice(text.lastIndexOf('\n', start - 1) + 1, start).trimStart() : '';
    const lineSuffix = (text, end) => {
      const newline = text.indexOf('\n', end);
      return text.slice(end, newline === -1 ? text.length : newline).trimEnd();
    };
    const prefix = linePrefix(oldText, offset);
    const suffix = lineSuffix(oldText, offset + quote.length);
    const unique = previous.length === 1 && positions.length === 1;
    const contextual = positions.filter((start) => {
      const leftMatches = linePrefix(newText, start) === prefix;
      const rightMatches = lineSuffix(newText, start + quote.length) === suffix;
      return (leftMatches && rightMatches) || (unique && ((prefix && leftMatches) || (suffix && rightMatches)));
    });
    if (contextual.length === 1) mapped.selection = selectionAtOffset(mapped.excerpt, mapped.from, contextual[0], quote);
  }
  if (mapped.selection) mapped.line = mapped.selection.from;
  return mapped;
}

function relocateRangeBySelection(build, anchor) {
  const { selection, excerpt, file } = anchor;
  if (!selection || selection.from !== selection.to) return null;
  const selectedRow = selection.from - anchor.from;
  const row = excerpt[selectedRow];
  const prefix = row.slice(0, selection.startColumn - 1).trimStart();
  const suffix = row.slice(selection.endColumn - 1).trimEnd();
  if (!prefix || !suffix) return null;
  const lines = build.sources[file].lines;
  const ranges = [];
  for (let index = selectedRow; index + excerpt.length - selectedRow <= lines.length; index++) {
    const line = lines[index];
    const left = line.trimStart();
    const right = line.trimEnd();
    if (!left.startsWith(prefix) || !right.endsWith(suffix)) continue;
    const startColumn = line.length - left.length + prefix.length + 1;
    const endColumn = right.length - suffix.length + 1;
    if (startColumn > endColumn) continue;
    const from = index - selectedRow + 1;
    if (!excerpt.every((old, offset) => offset === selectedRow || old.trim() === lines[from + offset - 1].trim())) continue;
    ranges.push({ from, to: from + excerpt.length - 1, line: index + 1, startColumn, endColumn });
  }
  if (ranges.length !== 1) return null;
  const { from, to, line, startColumn, endColumn } = ranges[0];
  const mapped = anchorFor(build, file, from, to);
  if (!mapped || mapped.kind !== anchor.kind || mapped.from !== from || mapped.to !== to) return null;
  mapped.line = line;
  if (lines[line - 1].slice(startColumn - 1, endColumn - 1) === selection.quote) {
    mapped.selection = { ...selection, from: line, to: line, startColumn, endColumn };
  }
  return mapped;
}

export function relocate(build, anchor, sameBuild) {
  if (!anchor || !Object.hasOwn(build.sources, anchor.file)) return null;
  if (sameBuild) return anchor;
  const { file, label, kind, excerpt, before, after } = anchor;
  const lines = build.sources[file].lines;
  if (label) {
    const positions = lines.flatMap((line, index) =>
      [...uncomment(line).matchAll(/\\label\{([^{}]+)\}/g)].filter((match) => match[1] === label).map(() => index + 1));
    if (positions.length === 1) {
      const mapped = anchorFor(build, file, positions[0]);
      if (mapped?.kind === kind) {
        mapped.line = Math.min(mapped.to, mapped.from + anchor.line - anchor.from);
        return relocateSelection(anchor, mapped);
      }
    }
    return null;
  }
  const normalized = trimmedLines(lines);
  const exact = matches(normalized, trimmedLines(excerpt));
  if (anchor.exactUnique && exact.length === 1) {
    const start = exact[0] + 1;
    const mapped = anchorFor(build, file, start, start + excerpt.length - 1);
    if (mapped?.kind === kind) {
      mapped.line = start + anchor.line - anchor.from;
      return relocateSelection(anchor, mapped);
    }
  }
  const locateBySelection = () => relocateRangeBySelection(build, anchor);
  if (!before.some((line) => line.trim()) || !after.some((line) => line.trim())) return locateBySelection();
  const starts = matches(normalized, trimmedLines(before));
  const ends = matches(normalized, trimmedLines(after));
  if (starts.length !== 1 || ends.length !== 1) return locateBySelection();
  const from = starts[0] + before.length + 1;
  const to = ends[0];
  if (from > to || to - from > excerpt.length + 12) return locateBySelection();
  const mapped = anchorFor(build, file, from, to);
  if (!mapped || mapped.kind !== kind || mapped.from !== from || mapped.to !== to) return locateBySelection();
  mapped.line = Math.min(to, from + anchor.line - anchor.from);
  return relocateSelection(anchor, mapped);
}

function annotateError(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

function readBody(value, allowEmpty = false) {
  if (typeof value !== 'string' || (!allowEmpty && !value.trim()) || value.length > 6000) {
    throw annotateError('请输入批注或回复，最多 6000 字。');
  }
  return value.trim();
}

function pdfSelection(input) {
  if (Object.hasOwn(input, 'ink')) {
    const point = inkAnchor(input.page, input.ink, input.inkTool);
    if (!point) throw annotateError('画笔笔迹无效。');
    return point;
  }
  const { page, x, y, rects } = input;
  if (!Number.isSafeInteger(page) || page < 1 || ![x, y].every(Number.isFinite) ||
      !Array.isArray(rects) || rects.length > 150 || !rects.every((rect) =>
        Array.isArray(rect) && rect.length === 4 && rect.every(Number.isFinite))) {
    throw annotateError('PDF 选区无效。');
  }
  return { page, x, y, rects, quote: typeof input.quote === 'string' ? input.quote.slice(0, 2000) : '' };
}

export function compactInk(pdf) {
  return pdf?.ink ? { kind: 'ink', page: pdf.page, bounds: pdf.rects[0],
    ...(pdf.inkTool && { inkTool: pdf.inkTool }) } : null;
}

const chronological = (a, b) => a.created.localeCompare(b.created) || a.id.localeCompare(b.id);
const missing = (error) => {
  if (error.code === 'ENOENT') return null;
  throw error;
};
const metadata = (path) => lstat(path).catch(missing);
const tombstonePrefix = '.deleted-';

async function legacyEntries(path) {
  if (!(await metadata(path))?.isDirectory()) return [];
  return await readdir(path, { withFileTypes: true }).catch(missing) || [];
}

async function legacyJson(path) {
  if (!(await metadata(path))?.isFile()) return null;
  return readJson(path, null).catch((error) => {
    // A malformed or unrecognized file is not a known legacy record.
    if (error instanceof SyntaxError) return null;
    throw error;
  });
}

async function legacyEvents(directory) {
  const entries = (await legacyEntries(directory)).filter((entry) =>
    entry.isFile() && entry.name.endsWith('.json') && isId(entry.name.slice(0, -5)));
  return (await Promise.all(entries.map(async ({ name }) => {
    const event = await legacyJson(join(directory, name));
    return event?.id === name.slice(0, -5) && typeof event.created === 'string' &&
      (['open', 'resolved'].includes(event.status) || (typeof event.body === 'string' && event.body.trim()))
      ? event : null;
  }))).filter(Boolean).sort(chronological);
}

const removeEmpty = (path) => rmdir(path).catch((error) => {
  if (!['ENOENT', 'ENOTEMPTY', 'EEXIST'].includes(error.code)) throw error;
});

async function removeRepresented(path, value) {
  if (isDeepStrictEqual(await legacyJson(path), value)) await unlink(path).catch(missing);
}

function stripHistory({ statusEvents, ...note }) {
  return note;
}

function baseNote({ statusEvents, status, replies, ...note }) {
  return note;
}

function historyFor(project) {
  const notesDir = join(project.dir, 'notes');
  return createHistory(project.gitignoreRoot ?? project.stateRoot, 'tex/' + project.projectKey, {
    async loadLegacy() {
      const entries = (await legacyEntries(notesDir)).filter((entry) => entry.isDirectory());
      const deleted = entries.filter(({ name }) => name.startsWith(tombstonePrefix) && isId(name.slice(tombstonePrefix.length)))
        .map(({ name }) => name.slice(tombstonePrefix.length)).sort();
      const retired = new Set(deleted);
      const notes = (await Promise.all(entries.filter(({ name }) => isId(name) && !retired.has(name)).map(async ({ name }) => {
        const directory = join(notesDir, name);
        const note = await legacyJson(join(directory, 'note.json'));
        if (note?.id !== name || !isId(note.build) || typeof note.created !== 'string' || typeof note.body !== 'string') return null;
        const events = await legacyEvents(directory);
        const statusEvents = events.filter((event) => event.status);
        return { ...note, status: statusEvents.at(-1)?.status ?? 'open', replies: events.filter((event) => event.body), statusEvents };
      }))).filter(Boolean).sort(chronological);
      if (!notes.length && !deleted.length) return null;
      await ensureGitignore(project.gitignoreRoot);
      return { version: 1, notes, deleted };
    },
    async cleanupLegacy(committed) {
      if (!(await metadata(notesDir))?.isDirectory()) return;
      for (const note of committed.notes) {
        const directory = join(notesDir, note.id);
        if (!(await metadata(directory))?.isDirectory()) continue;
        const path = join(directory, 'note.json');
        const original = baseNote(note);
        if (!isDeepStrictEqual(await legacyJson(path), original)) continue;
        const imported = new Map([...note.replies, ...(note.statusEvents ?? [])].map((event) => [event.id, event]));
        let unimported = false;
        for (const event of await legacyEvents(directory)) {
          if (isDeepStrictEqual(imported.get(event.id), event)) await removeRepresented(join(directory, event.id + '.json'), event);
          else unimported = true;
        }
        if (!unimported) await removeRepresented(path, original);
        await removeEmpty(directory);
      }
      for (const id of committed.deleted) {
        const path = join(notesDir, tombstonePrefix + id);
        // Empty renamed folders are the legacy tombstones. Retain any payload or
        // colliding legacy note directory, rather than exposing that note to an old reader.
        if (!(await metadata(join(notesDir, id))) && (await metadata(path))?.isDirectory()) await removeEmpty(path);
      }
      await removeEmpty(notesDir);
    },
  });
}

const threads = (state, file) => state.notes.filter((note) => !file || note.source?.file === file).sort(chronological);
const find = (state, id) => isId(id) ? state.notes.find((note) => note.id === id) : null;
const notFound = () => annotateError('找不到这条批注。', 404);
const snapshotTag = (buildId, revision) => '"' + createHash('sha256').update((buildId ?? '') + ',' + revision).digest('hex') + '"';

function retire(state, ids) {
  const removing = new Set(ids);
  state.notes = state.notes.filter((note) => !removing.has(note.id));
  state.deleted.push(...ids);
}

export function createReview(project) {
  const history = historyFor(project);
  function detail(note, build) {
    const current = build && relocate(build, note.source, build.id === note.build);
    return { ...stripHistory(note), current, diff: current && diffLines(note.source.excerpt.join('\n') + '\n', current.excerpt.join('\n') + '\n')
      .filter(({ added, removed }) => added || removed) };
  }
  async function syncIndex() {
    if (!project.gitignoreRoot) return;
    // A peer can publish a newer review between our read and the index merge.
    // Recheck the ref after merging so a late writer cannot leave stale counts.
    let snapshot = await history.read();
    for (;;) {
      const { state, revision } = snapshot;
      await updateReviewIndex(project.revDir, 'tex:' + project.projectKey, {
        kind: 'tex',
        key: project.projectKey,
        entry: project.input,
        root: project.scope || '.',
        engine: project.engine,
        stateDir: 'tex/' + project.projectKey,
        historyRef: 'refs/heads/tex/' + project.projectKey,
        openCount: state.notes.filter((note) => note.status === 'open').length,
        totalCount: state.notes.length,
      });
      snapshot = await history.read();
      if (snapshot.revision === revision) return;
    }
  }
  let cached;
  return {
    syncIndex,
    async snapshot(build, knownTag) {
      const snapshot = await history.read();
      const tag = snapshotTag(build?.id, snapshot.revision);
      if (tag === knownTag) return { tag };
      if (cached?.tag !== tag) cached = { tag, notes: threads(snapshot.state).map((note) => detail(note, build)) };
      return cached;
    },
    async add(build, input) {
      if (!build || build.id !== input.build) throw annotateError('找不到选区对应的编译版本。', 409);
      let pdf = input.pdf ? pdfSelection(input.pdf) : null;
      const body = readBody(input.body, Boolean(pdf?.ink));
      const id = input.submissionId ?? newId();
      if (!isId(id)) throw annotateError('批注标识无效。');
      const checkSubmission = (state) => {
        if (state.deleted.includes(id)) throw annotateError('此批注已删除。', 409);
        const previous = find(state, id);
        if (!previous) return null;
        if (previous.build === build.id && previous.body === body) return baseNote(previous);
        throw annotateError('此草稿已保存。请检查对应批注。', 409);
      };
      const previous = checkSubmission((await history.read()).state);
      if (previous) return previous;
      let source = input.source && anchorFor(build, input.source.file, input.source.from, input.source.to, input.source);
      if (!source && pdf) {
        const hit = await inverse(project, build, pdf.page, pdf.x, pdf.y);
        if (hit) {
          let last = hit.line;
          let quote = pdf.quote;
          if (pdf.quote && pdf.rects.length > 1) {
            const [x1, y1, x2, y2] = pdf.rects.at(-1);
            const end = await inverse(project, build, pdf.page, (x1 + x2) / 2, (y1 + y2) / 2);
            if (end?.file === hit.file && Math.abs(end.line - last) <= 40) last = end.line;
            else quote = '';
          }
          const from = Math.min(hit.line, last);
          const to = Math.max(hit.line, last);
          source = withPdfSelection(build, anchorFor(build, hit.file, from, to), quote, from, to);
        }
      }
      if (!pdf && source) {
        const hit = await forward(project, build, source.file, source.line);
        if (hit) pdf = { page: hit.page, x: hit.x, y: hit.y, rects: [], quote: '' };
      }
      if (!source && !pdf) throw annotateError('请选择一段 TeX 源码或一个 PDF 位置。');
      const note = { id, body, build: build.id, created: new Date().toISOString(), source: source || null, pdf };
      await ensureGitignore(project.gitignoreRoot);
      const saved = await history.update('Add annotation ' + id, (state) => {
        const existing = checkSubmission(state);
        if (existing) return existing;
        state.notes.push({ ...note, status: 'open', replies: [], statusEvents: [] });
        return note;
      });
      await syncIndex();
      return saved;
    },
    async list(build) {
      return threads((await history.read()).state).map((note) => detail(note, build));
    },
    async summary({ file, status, limit, offset }) {
      const matching = threads((await history.read()).state, file).filter((note) => !status || note.status === status);
      const items = matching.slice(offset, offset + limit).map(({ id, body, source, pdf, status, replies }) => ({
        id, preview: body.length > 120 ? body.slice(0, 119) + '…' : body, status, replyCount: replies.length,
        original: source ? { file: source.file, from: source.from, to: source.to } : { page: pdf?.page ?? null },
        ...(pdf?.ink && { pdf: compactInk(pdf) }),
      }));
      return { total: matching.length, offset, annotations: items };
    },
    async get(build, id) {
      if (!isId(id)) throw notFound();
      const note = find((await history.read()).state, id);
      if (!note) throw notFound();
      return detail(note, build);
    },
    async remove(id) {
      if (!isId(id)) throw annotateError('批注标识无效。');
      await history.update('Delete annotation ' + id, (state) => {
        if (state.deleted.includes(id)) return;
        if (!find(state, id)) throw notFound();
        retire(state, [id]);
      });
      await syncIndex();
      return { deleted: id };
    },
    async erase({ build, page, ids, tag, confirmThreads }, isCurrent) {
      if (!isId(build) || !Number.isSafeInteger(page) || page < 1 || typeof tag !== 'string' ||
          !Array.isArray(ids) || !ids.length || !ids.every(isId)) throw annotateError('橡皮擦选区无效。');
      const stale = () => annotateError('PDF 版本或批注已更新，请重新擦除。', 409);
      if (!isCurrent()) throw stale();
      const unique = [...new Set(ids)];
      await history.update('Erase pencil annotations', (state, revision) => {
        if (tag !== snapshotTag(build, revision) || !isCurrent()) throw stale();
        const targets = unique.map((id) => find(state, id));
        if (targets.some((note) => note?.build !== build || note.pdf?.page !== page || !isPencilInk(note.pdf))) {
          throw annotateError('只能擦除当前 PDF 页面上的铅笔批注。', 409);
        }
        if (confirmThreads !== true && targets.some(hasInkThreadContent)) {
          throw annotateError('擦除带说明或回复的笔迹需要确认。', 409);
        }
        retire(state, unique);
      });
      await syncIndex();
      return { deleted: unique };
    },
    async event(noteId, input, author) {
      if (!isId(noteId)) throw notFound();
      const id = newId();
      const created = new Date().toISOString();
      const saved = await history.update((input.status ? 'Change annotation status ' : 'Reply to annotation ') + noteId, (state) => {
        const note = find(state, noteId);
        if (!note) throw notFound();
        if (input.status) {
          if (!['open', 'resolved'].includes(input.status)) throw annotateError('批注状态无效。');
          const event = { id, created, status: input.status };
          note.status = event.status;
          (note.statusEvents ??= []).push(event);
          return event;
        }
        const event = { id, created, body: readBody(input.body), author };
        note.replies.push(event);
        note.replies.sort(chronological);
        return event;
      });
      await syncIndex();
      return saved;
    },
  };
}
