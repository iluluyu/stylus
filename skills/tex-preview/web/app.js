import * as pdfjs from '/vendor/pdf.mjs';
import { EventBus, PDFLinkService, PDFViewer } from '/vendor/pdf_viewer.mjs';
import { createReviewWindow, isCompact, showPdfPane, showSourcePane, sourceVisible } from '/layout.js';
import { createReviewCard } from '/review-cards.js';
import { hasInkThreadContent, inkAnchor, isPencilInk, MAX_INK_POINTS, translatePdfAnchor } from '/ink.js';
import { beginInkEraser, inkEraserCursor, installDrawingMenu, isPenEraser, makePenSession } from '/drawing-tools.js';
import { installPdfZoom } from '/pdf-zoom.js';

const $ = (id) => document.getElementById(id);
const workspace = $('workspace');
const container = $('pdf-scroll');
const reviewWindow = createReviewWindow();
const draftKey = 'tex-preview-draft';
const eventBus = new EventBus();
const linkService = new PDFLinkService({ eventBus });
const viewer = new PDFViewer({ container, eventBus, linkService, removePageBorders: true, imageResourcesPath: '/vendor/images/' });
linkService.setViewer(viewer);
pdfjs.GlobalWorkerOptions.workerSrc = '/vendor/pdf.worker.mjs';

let latest = null;
let shown = null;
let buildQueue = Promise.resolve();
let historicalPinned = false;
let pdfTask;
let renderedBuild = null;
let beforePdfFullscreen = null;
let notes = [];
let notesTag = '';
let notesRequest = 0;
let notesByPage = new Map();
let notesById = new Map();
let activeNote = null;
let mark = null;
let markOwner = null;
const pdfControls = workspace.querySelectorAll('.pdf-nav, .pdf-sep, .pdf-zoom, .zoom-sep');
let deletingNote = null;
let stroke = null;
let drawingTool = null;
let penPath = null;
let eraseSweep = null;
let choosingTool = 0;
let draft = null;
let savingDraft = null;
let textTarget = null;
let sourceSelection = null;
let sourceFocus = null;
let sourceFile = null;
let sourceFiles = [];
let sourceLines = [];
let sourceRequest = 0;
let sourceBuild = null;
let filesRequest = null;
const gutterButtons = new Map();
let selectionRange = null;
let reviewAnchor = null;
let reviewFilter = 'all';
let drag = null;
let noticeTimer;
const threadDrafts = new Map();

const { applyPdfZoom, updateZoomControl } = installPdfZoom({
  workspace, source: $('source-code'), container, viewer, fit: $('fit'), custom: $('custom-zoom'),
  zoomIn: $('zoom-in'), zoomOut: $('zoom-out'),
  drawing: () => drag || stroke || penPath || eraseSweep,
});

async function api(path, payload) {
  const response = await fetch('/api/' + path, payload ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  } : undefined);
  if (!response.ok) throw new Error((await response.json()).error || response.statusText);
  return response.json();
}

function route(name, params, id = shown) {
  return name + '?' + new URLSearchParams({ id, ...params });
}

function notify(message) {
  $('toast').textContent = message;
  $('toast').hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { $('toast').hidden = true; }, 7000);
}

function report(error) {
  notify(error.message);
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function action(text, callback) {
  const button = element('button', text);
  button.type = 'button';
  button.onclick = () => Promise.resolve().then(callback).catch(report);
  return button;
}

function location(source) {
  return source.file + ':' + source.from + (source.to === source.from ? '' : '–' + source.to);
}

function excerpt(text, isSource = false) {
  return element(isSource ? 'pre' : 'blockquote', text, 'note-quote' + (isSource ? ' source-excerpt' : ''));
}

function updateSelectionButtons() {
  const reviewing = Boolean(shown && shown === latest);
  $('source-note').hidden = !reviewing || !sourceFocus;
  $('selection-jump').textContent = sourceSelection ? 'PDF' : 'TEX';
  $('selection-jump').title = sourceSelection ? '在 PDF 中查看' : '在 TeX 中查看';
  if (!reviewing || !(textTarget || sourceSelection)) $('selection-tools').hidden = true;
}

function placeSelectionTools(at) {
  const tools = $('selection-tools');
  if (!at || !shown || shown !== latest || !(textTarget || sourceSelection)) return;
  if (at.bottom < 0 || at.top > innerHeight) {
    tools.hidden = true;
    return;
  }
  tools.hidden = false;
  const width = tools.offsetWidth;
  const height = tools.offsetHeight;
  tools.style.left = Math.max(8, Math.min(innerWidth - width - 8, (at.left + at.right - width) / 2)) + 'px';
  tools.style.top = Math.max(8, Math.min(innerHeight - height - 8, at.top > height + 12 ? at.top - height - 8 : at.bottom + 8)) + 'px';
}

function queueBuild(task) {
  const next = buildQueue.then(task);
  buildQueue = next.catch(() => {});
  return next;
}

function showBuild(id) {
  return queueBuild(() => switchBuild(id));
}

async function switchBuild(id) {
  if (!id || (id === shown && id === renderedBuild)) return;
  setBox(false);
  setPen(false);
  shown = id;
  mark = null;
  markOwner = null;
  textTarget = null;
  sourceSelection = null;
  sourceFocus = null;
  updatePdfSurface();
  updateHistory();
  await Promise.all([
    sourceVisible() && showSource(undefined, sourceFile, false),
    loadPdf(id),
  ]);
}

async function loadPdf(id) {
  const page = viewer.currentPageNumber || 1;
  const oldTask = pdfTask;
  const next = pdfjs.getDocument({
    url: '/api/pdf?' + new URLSearchParams({ id }),
    cMapUrl: '/vendor/cmaps/', standardFontDataUrl: '/vendor/standard_fonts/',
    wasmUrl: '/vendor/wasm/', iccUrl: '/vendor/iccs/',
    disableAutoFetch: true, disableStream: true,
  });
  try {
    const pdf = await next.promise;
    const events = new AbortController();
    try {
      const ready = new Promise((resolve) => eventBus.on('pagesinit', resolve, { once: true, signal: events.signal }));
      viewer.setDocument(pdf);
      linkService.setDocument(pdf);
      await Promise.all([ready, viewer.firstPagePromise]);
    } finally { events.abort(); }
    pdfTask = next;
    renderedBuild = id;
    updatePdfSurface();
    void oldTask?.destroy().catch(() => {});
    const targetPage = Math.min(page, pdf.numPages);
    if (targetPage > 1) viewer.currentPageNumber = targetPage;
    applyPdfZoom();
    updateZoomControl();
    if (targetPage === 1) container.scrollTop = 0;
    $('page').value = targetPage;
    $('page').max = pdf.numPages;
    $('pages').textContent = '/ ' + pdf.numPages;
  } catch (error) {
    if (pdfTask !== next) void next.destroy().catch(() => {});
    throw error;
  }
}

function updateHistory() {
  const historical = Boolean(shown && shown !== latest);
  $('history').hidden = !historical;
  $('box-note').disabled = $('pen-note').disabled = historical || !shown;
  if (historical) {
    setBox(false);
    setPen(false);
  }
  updateSelectionButtons();
}

function updatePdfSurface() {
  const ready = Boolean(shown && renderedBuild === shown);
  container.hidden = !ready;
  $('empty-pdf').hidden = ready;
  if (shown && !ready) $('empty-pdf').textContent = '正在加载 PDF…';
  for (const control of pdfControls) control.hidden = !ready;
  dockReview();
}

async function ensurePdfPage() {
  return queueBuild(async () => {
    if (!shown || renderedBuild !== shown) return false;
    showPdfPane();
    // SyncTeX and drawing need the page's geometry, even before it finishes painting.
    const page = viewer.getPageView(viewer.currentPageNumber - 1);
    if (!page) return false;
    if (!page.pdfPage) {
      const pdfPage = await viewer.pdfDocument.getPage(page.id);
      if (!page.pdfPage) page.setPdfPage(pdfPage);
    }
    return true;
  });
}

function pageFor(child) {
  return child?.closest?.('.pdfViewer .page');
}

function geometry(page) {
  const view = viewer.getPageView(Number(page.dataset.pageNumber) - 1);
  return { frame: page.getBoundingClientRect(), viewport: view.viewport,
    native: view.pdfPage.getViewport({ scale: 1, rotation: 0 }) };
}

function offsetToPoint(page, x, y, { frame, viewport, native } = geometry(page)) {
  return native.convertToViewportPoint(...viewport.convertToPdfPoint(x - frame.left, y - frame.top));
}

function rectToPage(page, rect, geom = geometry(page)) {
  const { frame } = geom;
  const [a, b] = offsetToPoint(page, ...clampToPage(frame, rect.left, rect.top), geom);
  const [c, d] = offsetToPoint(page, ...clampToPage(frame, rect.right, rect.bottom), geom);
  return [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)];
}

function selectionPoint(page, rects, quote = '') {
  const [x1, y1, x2, y2] = rects[0];
  return { page: Number(page.dataset.pageNumber), x: (x1 + x2) / 2, y: (y1 + y2) / 2, rects, quote };
}

function nativeToViewport({ viewport, native }, x, y) {
  return viewport.convertToViewportPoint(...native.convertToPdfPoint(x, y));
}

function findPdfWord(page, point, geom) {
  const layer = page.querySelector('.textLayer');
  const quote = point.matchWord;
  if (!quote || !layer || !point.rects?.length) return null;
  const wordChar = /[\p{L}\p{M}\p{N}_]/u;
  const walker = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT);
  let found = null;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (let start = node.data.indexOf(quote); start !== -1; start = node.data.indexOf(quote, start + 1)) {
      const end = start + quote.length;
      if ((wordChar.test(quote[0]) && wordChar.test(node.data[start - 1] || '')) ||
          (wordChar.test(quote.at(-1)) && wordChar.test(node.data[end] || ''))) continue;
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, end);
      const bounds = range.getBoundingClientRect();
      if (!bounds.width || !bounds.height) continue;
      const [x, y] = offsetToPoint(page, (bounds.left + bounds.right) / 2, (bounds.top + bounds.bottom) / 2, geom);
      if (!point.rects.some(([left, top, right, bottom]) => x >= left && x <= right && y >= top - 2 && y <= bottom + 2)) continue;
      if (found) return null;
      found = rectToPage(page, bounds, geom);
    }
  }
  return found;
}

const svg = (tag) => document.createElementNS('http://www.w3.org/2000/svg', tag);

function inkLayer(geom, className) {
  const layer = svg('svg');
  layer.classList.add('ink-layer', className);
  layer.setAttribute('viewBox', `0 0 ${geom.viewport.width} ${geom.viewport.height}`);
  layer.setAttribute('preserveAspectRatio', 'none');
  return layer;
}

function paintInk(path, ink, geom) {
  path.setAttribute('d', ink.map(([x, y], index) => (index ? 'L' : 'M') + nativeToViewport(geom, x, y).join(' ')).join(' '));
}

function drawMarks(pageNumber) {
  const view = viewer.getPageView(pageNumber - 1);
  if (renderedBuild !== shown || !view?.pdfPage) return;
  const page = view.div;
  const old = page.querySelector('.review-marks');
  const points = (notesByPage.get(shown + ':' + pageNumber) || [])
    .filter((note) => !(note.id === markOwner && mark?.page === pageNumber))
    .map((note) => ({ point: note.pdf, current: note.id === activeNote, note }));
  if (mark?.page === pageNumber) points.push({ point: mark, current: true, note: markOwner && notesById.get(markOwner) });
  if (draft?.build === shown && draft.pdf?.page === pageNumber) points.push({ point: draft.pdf, current: true });
  if (!points.length) { old?.remove(); return; }
  const overlay = element('div', undefined, 'review-marks');
  overlay.setAttribute('aria-hidden', 'true');
  const geom = geometry(page);
  for (const { point, current, note } of points) {
    if (point.ink) {
      // The shared eraser fades an entire SVG for each hit, so isolate every path.
      const ink = inkLayer(geom, 'saved-ink');
      const path = svg('path');
      path.classList.add('pdf-ink');
      if (current) path.classList.add('current');
      if (note?.status === 'resolved') path.classList.add('resolved');
      if (note) {
        path.classList.add('ink-link');
        path.dataset.noteId = note.id;
        const title = svg('title');
        title.textContent = note.body || '未添加说明的笔迹';
        path.append(title);
      }
      paintInk(path, point.ink, geom);
      ink.append(path);
      overlay.append(ink);
      continue;
    }
    const exact = findPdfWord(page, point, geom);
    const rects = exact ? [exact] : point.rects?.length ? point.rects : [[point.x - 5, point.y - 11, point.x + 30, point.y + 5]];
    for (const [x1, y1, x2, y2] of rects) {
      const [a, b] = nativeToViewport(geom, x1, y1);
      const [c, d] = nativeToViewport(geom, x2, y2);
      const kind = exact ? 'text' : point.kind || (point.quote ? 'text' : point.rects?.length ? 'region' : 'sync');
      const indicator = element('div', undefined, 'review-mark ' + kind + (current ? ' current' : ''));
      Object.assign(indicator.style, { left: Math.min(a, c) + 'px', top: Math.min(b, d) + 'px',
        width: Math.abs(a - c) + 'px', height: Math.abs(b - d) + 'px' });
      overlay.append(indicator);
    }
  }
  if (old) old.replaceWith(overlay);
  else page.append(overlay);
}

function redrawMarks() {
  for (const view of viewer.getCachedPageViews()) drawMarks(view.id);
}

async function jumpPdf(point, owner = null) {
  if (!point) {
    notify('此处未找到对应的 PDF 位置。');
    return;
  }
  if (!await ensurePdfPage()) return;
  if (isCompact() && reviewAnchor) setReview(false);
  const view = viewer.getPageView(point.page - 1);
  if (!view) return;
  const id = shown;
  if (!view.pdfPage) {
    const pdfPage = await viewer.pdfDocument.getPage(point.page);
    if (id !== shown) return;
    if (!view.pdfPage) view.setPdfPage(pdfPage);
  }
  const native = view.pdfPage.getViewport({ scale: 1, rotation: 0 });
  const [x, y] = native.convertToPdfPoint(point.x, point.y);
  mark = point;
  markOwner = owner;
  viewer.scrollPageIntoView({
    pageNumber: point.page, destArray: [null, { name: 'XYZ' }, x, y, null],
    ignoreDestinationZoom: true, center: 'both',
  });
  redrawMarks();
}

function hasBox(note) {
  return note.pdf?.rects.length && !note.pdf.quote;
}

async function relocatedBox(note) {
  const { build, pdf, source, current } = note;
  if (!source || !current || note.diff?.length) return null;
  const revision = shown;
  const [before, after] = await Promise.all([
    api(route('forward', { file: source.file, line: source.line }, build)),
    api(route('forward', { file: current.file, line: current.line }, revision)),
  ]);
  if (shown !== revision || before?.page !== pdf.page || !after) return null;
  const top = Math.min(...pdf.rects.flatMap(([, a, , b]) => [a, b]));
  const bottom = Math.max(...pdf.rects.flatMap(([, a, , b]) => [a, b]));
  if (before.y < top - 24 || before.y > bottom + 24) return null;
  const dx = after.x - before.x;
  const dy = after.y - before.y;
  const moved = translatePdfAnchor(pdf, after.page, dx, dy);
  if (!await ensurePdfPage() || shown !== revision) return null;
  const page = await viewer.pdfDocument.getPage(after.page);
  const viewport = page.getViewport({ scale: 1, rotation: 0 });
  if (moved.rects.some(([x1, y1, x2, y2]) => Math.min(x1, x2, y1, y2) < 0 ||
      Math.max(x1, x2) > viewport.width || Math.max(y1, y2) > viewport.height)) return null;
  return moved;
}

async function jumpSource(source, fallback = null, owner = null) {
  const id = shown;
  const { file, line, from, to, kind } = source;
  const startLine = source.selection?.from ?? (kind ? line : from);
  const matchWord = (source.selection?.quote || source.quote || '').trim();
  const [start, end] = await Promise.all([
    api(route('forward', { file, line: startLine }, id)),
    !kind && to !== from ? api(route('forward', { file, line: to }, id)) : null,
  ]);
  if (shown !== id) return;
  const first = start || end || fallback;
  if (!first) return jumpPdf(null);
  const rects = [first, end].filter((point, index) =>
    point?.page === first.page && point.rect && (index === 0 || point !== first)).map((point) => point.rect);
  if (rects.length === 2) {
    const [a, b] = rects;
    if (Math.abs(a[0] - b[0]) < 3 && Math.abs(a[2] - b[2]) < 3 && b[1] >= a[1] && b[3] - a[1] < 100) {
      rects.splice(0, 2, [a[0], a[1], a[2], b[3]]);
    }
  }
  return jumpPdf({ ...first, rects, kind: 'sync', matchWord: matchWord.length <= 80 && !/[\n\\{}$]/.test(matchWord) ? matchWord : '' }, owner);
}

function sourceLine(number) {
  return $('source-code').children[number - 1];
}

function noteSource(note) {
  return shown === latest ? note.current : shown === note.build ? note.source : null;
}

function sameScope(target, anchor) {
  return target && anchor && target.file === anchor.file && target.from <= anchor.to && anchor.from <= target.to;
}

function visibleNotes() {
  if (reviewAnchor) return notes.filter((note) => sameScope(noteSource(note), reviewAnchor));
  if (reviewFilter === 'open') return notes.filter((note) => note.status === 'open');
  if (reviewFilter === 'resolved') return notes.filter((note) => note.status === 'resolved');
  return notes;
}

function dockReview(resetPosition = false) {
  const anchor = reviewAnchor && reviewAnchor.file === sourceFile && sourceVisible() ? sourceLine(reviewAnchor.to) : null;
  reviewWindow.dock(anchor, resetPosition);
}

function setReview(open, anchor = null) {
  const resetPosition = $('review').hidden || Boolean(anchor || reviewAnchor) && !sameScope(anchor, reviewAnchor);
  reviewAnchor = anchor;
  open = open && (!reviewAnchor || Boolean(draft || visibleNotes().length));
  if (!open) reviewAnchor = null;
  $('review').hidden = !open;
  $('toggle-review').setAttribute('aria-expanded', open);
  dockReview(resetPosition);
  renderNotes();
}

function updateGutters() {
  const counts = new Map();
  for (const note of notes) {
    const anchor = noteSource(note);
    if (anchor?.file !== sourceFile) continue;
    const entry = counts.get(anchor.from) || { total: 0, open: 0 };
    entry.total++;
    if (note.status === 'open') entry.open++;
    counts.set(anchor.from, entry);
  }
  const markedLines = new Set(gutterButtons.keys());
  for (const [line, { total, open }] of counts) {
    const row = sourceLine(line);
    if (!row) continue;
    let button = gutterButtons.get(line);
    if (!button) {
      button = action(String(total), () => {
        const related = notes.map(noteSource).filter((anchor) => anchor?.file === sourceFile && anchor.from === line);
        if (!related.length) return;
        const anchor = { file: sourceFile, from: line, to: Math.max(...related.map((item) => item.to)) };
        const isOpen = !$('review').hidden && sameScope(reviewAnchor, anchor);
        setReview(!isOpen, isOpen ? null : anchor);
      });
      button.className = 'note-count';
      row.firstElementChild.prepend(button);
      gutterButtons.set(line, button);
    }
    button.textContent = total;
    button.classList.toggle('has-open', open > 0);
    button.classList.toggle('all-resolved', open === 0);
    button.title = line + ' 行 · ' + total + ' 条批注' + (open ? '（' + open + ' 待处理）' : '（均已解决）');
    button.setAttribute('aria-label', '查看第 ' + line + ' 行的 ' + total + ' 条批注');
    button.setAttribute('aria-expanded', !$('review').hidden && reviewAnchor?.file === sourceFile && reviewAnchor.from === line);
    markedLines.delete(line);
  }
  for (const line of markedLines) {
    gutterButtons.get(line).remove();
    gutterButtons.delete(line);
  }
}

function selectionAtLine(selection, number, length) {
  if (!selection || number < selection.from || number > selection.to) return null;
  return [number === selection.from ? selection.startColumn - 1 : 0,
    number === selection.to ? selection.endColumn - 1 : length];
}

function texCode(line, word) {
  const code = element('code');
  const syntax = /(?<!\\)%.*|\\(?:[\p{L}@]+|.)/gu;
  const tokens = [...line.matchAll(syntax)];
  const stops = new Set([0, line.length]);
  for (const token of tokens) {
    stops.add(token.index);
    stops.add(token.index + token[0].length);
  }
  for (const boundary of word || []) stops.add(boundary);
  const ordered = [...stops].sort((a, b) => a - b);
  let tokenIndex = 0;
  for (let index = 1; index < ordered.length; index++) {
    const a = ordered[index - 1];
    const b = ordered[index];
    const content = line.slice(a, b);
    while (tokens[tokenIndex] && tokens[tokenIndex].index + tokens[tokenIndex][0].length <= a) tokenIndex++;
    const token = tokens[tokenIndex];
    const klass = token && token.index <= a ? (token[0].startsWith('%') ? 'tex-comment' : 'tex-command') : undefined;
    const selected = word && a >= word[0] && b <= word[1];
    code.append(selected || klass ? element(selected ? 'mark' : 'span', content, klass) : document.createTextNode(content));
  }
  return code;
}

const CHECK_ICON = '<svg class="file-check" width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3.5 8.5 6.5 11.5 12.5 5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function setFileMenu(open) {
  const menu = $('file-menu');
  const trigger = $('file-trigger');
  const next = Boolean(open && sourceFiles.length);
  menu.hidden = !next;
  trigger.setAttribute('aria-expanded', String(next));
}

function renderFileMenu(files) {
  sourceFiles = files;
  $('file-label').textContent = sourceFile || '';
  $('file-trigger').title = sourceFile ? '当前文件：' + sourceFile + '（点击切换）' : '切换 TeX 源文件';
  const menu = $('file-menu');
  menu.replaceChildren(...files.map((file) => {
    const slash = file.lastIndexOf('/');
    const name = slash === -1 ? file : file.slice(slash + 1);
    const dir = slash === -1 ? '' : file.slice(0, slash + 1);
    const item = element('button', undefined, 'file-option');
    item.type = 'button';
    item.role = 'option';
    item.dataset.file = file;
    const selected = file === sourceFile;
    item.setAttribute('aria-selected', String(selected));
    const textWrap = element('span', undefined, 'file-option-text');
    textWrap.append(element('span', name, 'file-option-name'));
    if (dir) textWrap.append(element('span', dir, 'file-option-dir'));
    const check = document.createElement('span');
    check.className = 'file-option-check';
    if (selected) check.innerHTML = CHECK_ICON;
    item.append(textWrap, check);
    item.onclick = () => {
      setFileMenu(false);
      if (file === sourceFile) return;
      if (!draft && reviewAnchor?.file !== file && reviewAnchor) setReview(false);
      showSource(null, file).then(renderNotes).catch(report);
    };
    return item;
  }));
}

async function showSource(target, requestedFile = target?.file || sourceFile, reveal = true) {
  if (!shown) return;
  const id = shown;
  const request = ++sourceRequest;
  if (filesRequest?.id !== id) {
    const promise = api(route('files', {}, id)).catch((error) => {
      if (filesRequest?.id === id) filesRequest = null;
      throw error;
    });
    filesRequest = { id, promise };
  }
  const { files, main } = await filesRequest.promise;
  if (shown !== id || request !== sourceRequest) return;
  const file = files.includes(requestedFile) ? requestedFile : main;
  const previous = sourceFocus;
  const next = target?.file === file ? target : null;
  const wordAt = (line, number) => selectionAtLine(next?.selection, number, line.length);
  if (sourceBuild === id && sourceFile === file) {
    const affected = new Set();
    for (const range of [previous, next]) {
      if (range) for (let line = range.from; line <= range.to; line++) affected.add(line);
    }
    for (const number of affected) {
      const row = sourceLine(number);
      if (!row) continue;
      const line = sourceLines[number - 1];
      const word = wordAt(line, number);
      row.classList.toggle('selected', Boolean(next && next.from <= number && number <= next.to));
      if (word || row.classList.contains('word-selected')) row.lastElementChild.replaceWith(texCode(line, word));
      row.classList.toggle('word-selected', Boolean(word));
    }
  } else {
    const lines = await api(route('source', { file }, id));
    if (shown !== id || request !== sourceRequest) return;
    sourceBuild = id;
    sourceFile = file;
    sourceLines = lines;
    renderFileMenu(files);
    const content = document.createDocumentFragment();
    for (const [index, line] of lines.entries()) {
      const number = index + 1;
      const selected = Boolean(next && number >= next.from && number <= next.to);
      const row = element('div', undefined, 'source-line' + (selected ? ' selected' : ''));
      row.dataset.line = number;
      const button = action(String(number), async () => {
        const point = await api(route('forward', { file, line: number }, id));
        if (shown === id) await jumpPdf(point);
      });
      button.className = 'line-link';
      button.setAttribute('aria-label', '在 PDF 中查看第 ' + number + ' 行');
      const gutter = element('div', undefined, 'line-gutter');
      gutter.append(button);
      const word = wordAt(line, number);
      if (word) row.classList.add('word-selected');
      row.append(gutter, texCode(line, word));
      content.append(row);
    }
    gutterButtons.clear();
    $('source-code').replaceChildren(content);
  }
  sourceSelection = null;
  sourceFocus = next;
  updateSelectionButtons();
  if (reveal) showSourcePane();
  dockReview();
  updateGutters();
  if (next) sourceLine(next.selection?.from ?? next.from)?.scrollIntoView({ block: 'center' });
}

function beginNote(target, body = '') {
  if (!target.build && shown !== latest) return;
  if (draft) {
    notify('请先保存或取消当前批注。');
    $('note-body').focus();
    return;
  }
  if (drawingTool || eraseSweep) setPen(false);
  const submissionId = Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => b.toString(16).padStart(2, '0')).join('');
  draft = { build: shown, submissionId, ...target };
  $('target').textContent = target.source ? location(target.source) : '第 ' + target.pdf.page + ' 页' +
    (target.pdf.ink ? ' · 画笔笔迹' : target.pdf.quote ? '' : ' · 框选区域');
  $('note-body').placeholder = target.pdf?.ink ? '为笔迹添加说明（可选）…' : '写下批注…';
  if (target.source) {
    const lines = sourceLines.slice(target.source.from - 1, target.source.to);
    $('target').append(excerpt(target.source.quote || lines.join('\n'), true));
  } else if (target.pdf.quote) $('target').append(excerpt(target.pdf.quote));
  $('note-body').value = body;
  updateFinishNote(body);
  $('draft-tex').hidden = draft.build !== shown || !hasBox(draft);
  $('draft-status').textContent = body ? '草稿已保存' : '';
  $('note-form').hidden = false;
  $('selection-tools').hidden = true;
  setReview(true, draft.build === shown ? target.source || null : null);
  window.getSelection().removeAllRanges();
  $('review-content').scrollTop = 0;
  $('note-body').focus({ preventScroll: true });
}

function discardDraft() {
  draft = null;
  $('note-form').reset();
  $('note-form').hidden = true;
  localStorage.removeItem(draftKey);
  redrawMarks();
}

function updateFinishNote(body) {
  $('finish-note').textContent = draft?.pdf?.ink && !body.trim() ? '保存笔迹' : '完成';
}

function rememberDraft() {
  const body = $('note-body').value;
  updateFinishNote(body);
  if (body.trim()) localStorage.setItem(draftKey, JSON.stringify({ target: draft, body }));
  else localStorage.removeItem(draftKey);
  $('draft-status').textContent = body.trim() ? '草稿已保存' : '';
}

async function restoreDraft() {
  const stored = localStorage.getItem(draftKey);
  if (!stored) return;
  const { target, body } = JSON.parse(stored);
  if (notes.some((note) => note.id === target.submissionId)) {
    localStorage.removeItem(draftKey);
    return;
  }
  if (target.build !== shown) {
    try { await api(route('files', {}, target.build)); } catch { return; }
  } else if (target.source?.file && sourceFile !== target.source.file) await showSource(target.source);
  if (target.pdf && target.build === shown) await ensurePdfPage();
  beginNote(target, body);
}

async function finishDraft(explicitSave = false) {
  if (!draft) return true;
  if (savingDraft) return savingDraft;
  const input = $('note-body');
  const body = input.value.trim();
  const saveMark = !body && Boolean(draft.pdf?.ink) && explicitSave;
  const previousChoice = choosingTool;
  if (!body && !saveMark) {
    discardDraft();
    setReview(false);
    return true;
  }
  input.readOnly = true;
  $('finish-note').disabled = true;
  $('cancel-note').disabled = true;
  $('draft-status').textContent = '正在保存…';
  savingDraft = (async () => {
    try {
      const saved = await api('review', { ...draft, body });
      activeNote = saved.id;
      reviewWindow.keepPosition();
      discardDraft();
      await loadNotes();
      if (saveMark && previousChoice === choosingTool) {
        setReview(false);
        if (shown === saved.build && shown === latest) {
          setPen(saved.pdf.inkTool || 'pencil');
          $('pen-note').focus({ preventScroll: true });
        }
        return true;
      }
      const card = $('threads').querySelector('.note.active');
      if (card?.dataset.id === saved.id && !$('review').hidden) {
        const content = $('review-content');
        const bounds = content.getBoundingClientRect();
        const target = card.getBoundingClientRect();
        if (target.top < bounds.top || target.bottom > bounds.bottom) content.scrollTop += target.top - bounds.top;
      }
      return true;
    } catch (error) {
      if (draft) $('draft-status').textContent = '保存失败，可重试';
      report(error);
      return !draft;
    } finally {
      input.readOnly = false;
      $('finish-note').disabled = false;
      $('cancel-note').disabled = false;
      savingDraft = null;
    }
  })();
  return savingDraft;
}

async function closeReview() {
  if (await finishDraft()) setReview(false);
}

function setBox(active) {
  if (active && draft) {
    notify('请先保存或取消当前批注。');
    $('note-body').focus();
    return;
  }
  if (active) setPen(false);
  $('box-note').setAttribute('aria-pressed', active);
  container.classList.toggle('boxing', active);
  $('box-hint').hidden = !active;
  if (active) {
    window.getSelection().removeAllRanges();
    $('selection-tools').hidden = true;
  } else {
    const pointer = drag?.id;
    drag = null;
    if (pointer !== undefined && container.hasPointerCapture(pointer)) container.releasePointerCapture(pointer);
    $('box-draft').hidden = true;
  }
}

function endStroke() {
  if (!stroke) return;
  const { id, layer, frame } = stroke;
  stroke = null;
  cancelAnimationFrame(frame);
  layer.remove();
  if (container.hasPointerCapture(id)) container.releasePointerCapture(id);
}

function endPenPath() {
  if (!penPath) return;
  const { id, layer } = penPath;
  penPath = null;
  layer.remove();
  if (id !== null && container.hasPointerCapture(id)) container.releasePointerCapture(id);
}

function cancelInkGesture() {
  endStroke();
  penPath?.session.cancel();
  endPenPath();
  eraseSweep?.cancel();
}

const drawingHints = {
  pencil: '在 PDF 页面上画一笔，抬笔后添加说明 · Esc 取消',
  pen: '点击添加节点，拖动设置曲线 · Enter / 双击完成 · Esc 取消',
  eraser: '扫过要删除的铅笔批注，抬笔后确认 · Esc 取消',
};

function setPen(tool) {
  choosingTool++;
  cancelInkGesture();
  drawingTool = tool || null;
  drawingMenu.setActive(drawingTool);
  container.classList.toggle('inking', Boolean(drawingTool));
  container.classList.toggle('ink-erasing', drawingTool === 'eraser');
  $('pen-hint').hidden = !drawingTool;
  if (drawingTool) {
    $('pen-hint').textContent = drawingHints[drawingTool];
    setBox(false);
    window.getSelection().removeAllRanges();
    $('selection-tools').hidden = true;
  }
}

async function chooseDrawingTool(tool) {
  const build = shown;
  if (!build || build !== latest) return;
  if (draft) {
    notify('请先保存或取消当前批注。');
    $('note-body').focus();
    return;
  }
  const request = ++choosingTool;
  if (await ensurePdfPage() && request === choosingTool && shown === build && latest === build && !draft) setPen(tool);
}

function inkSurface(page) {
  return { page, number: Number(page.dataset.pageNumber), build: shown };
}

function currentInkSurface({ page, number, build, layer }) {
  const view = viewer.getPageView(number - 1);
  return !container.hidden && page.isConnected && (!layer || layer.isConnected) &&
    build === shown && build === latest && view?.pdfPage && view.div === page;
}

function inkPreview(page) {
  const layer = inkLayer(geometry(page), 'drawing-ink');
  const path = svg('path');
  path.classList.add('pdf-ink', 'current');
  layer.setAttribute('aria-hidden', 'true');
  layer.append(path);
  page.append(layer);
  return { ...inkSurface(page), layer, path };
}

function inkPoint(event, page, geom = geometry(page)) {
  return offsetToPoint(page, ...clampToPage(geom.frame, event.clientX, event.clientY), geom);
}

function roundInkPoint([x, y], { native }) {
  return [Math.max(0, Math.min(native.width, Math.round(x * 10) / 10)),
    Math.max(0, Math.min(native.height, Math.round(y * 10) / 10))];
}

function boundedInk(points, geom) {
  const size = Math.min(points.length, MAX_INK_POINTS);
  return Array.from({ length: size }, (_, index) =>
    roundInkPoint(points[Math.round(index * (points.length - 1) / Math.max(1, size - 1))], geom));
}

function finishInk(surface, points, tool) {
  const pdf = currentInkSurface(surface) && !draft && inkAnchor(surface.number, points, tool);
  if (tool === 'pen') endPenPath();
  else endStroke();
  if (!pdf) return;
  setPen(false);
  beginNote({ pdf });
}

function sampleStroke(event, final = false) {
  const current = stroke;
  if (!currentInkSurface(current)) return endStroke();
  const geom = geometry(current.page);
  for (const sample of [...(event.getCoalescedEvents?.() || []), event]) {
    const next = roundInkPoint(inkPoint(sample, current.page, geom), geom);
    const last = current.ink.at(-1);
    if (last && Math.hypot(next[0] - last[0], next[1] - last[1]) <= (final ? 0 : .45)) continue;
    if (current.ink.length >= MAX_INK_POINTS) current.ink = current.ink.filter((_, index) => index % 2 === 0);
    current.ink.push(next);
  }
  if (!current.frame) current.frame = requestAnimationFrame(() => {
    current.frame = 0;
    paintInk(current.path, current.ink, geom);
  });
}

function startPenPath(page) {
  const current = { ...inkPreview(page), id: null };
  current.session = makePenSession({
    preview(points) {
      if (penPath !== current || !currentInkSurface(current)) return;
      const geom = geometry(page);
      paintInk(current.path, boundedInk(points, geom), geom);
    },
    commit(points) {
      if (penPath !== current) return;
      if (!currentInkSurface(current)) return endPenPath();
      finishInk(current, boundedInk(points, geometry(page)), 'pen');
    },
    cancel: endPenPath,
  });
  return current;
}

async function commitErase(sweep, ids) {
  const valid = () => currentInkSurface(sweep) && sweep.tag === notesTag &&
    ids.every((id) => sweep.paths.get(id)?.isConnected);
  if (!valid()) return;
  const threads = ids.filter((id) => hasInkThreadContent(notesById.get(id))).length;
  if (threads && !window.confirm(`删除 ${ids.length} 条铅笔笔迹？其中 ${threads} 条带说明或回复，也将一并删除。`)) return;
  if (!valid()) return;
  try {
    await api('review/erase', { build: sweep.build, page: sweep.number, ids, tag: sweep.tag, confirmThreads: threads > 0 });
    await loadNotes();
  } catch (error) {
    report(error);
  }
}

function startErase(event, page) {
  const sweep = { ...inkSurface(page), tag: notesTag, paths: new Map() };
  const targets = [];
  for (const path of page.querySelectorAll('.saved-ink .ink-link')) {
    const id = path.dataset.noteId;
    const note = notesById.get(id);
    if (note?.build !== sweep.build || note.pdf?.page !== sweep.number || !isPencilInk(note.pdf)) continue;
    sweep.paths.set(id, path);
    targets.push({ id, path });
  }
  container.classList.add('ink-erasing');
  eraseSweep = sweep;
  sweep.cancel = beginInkEraser(event, container, targets, (ids) => void commitErase(sweep, ids), () => {
    eraseSweep = null;
    container.classList.toggle('ink-erasing', drawingTool === 'eraser');
  });
}

function rectangle(x, y, otherX, otherY) {
  return { left: Math.min(x, otherX), top: Math.min(y, otherY),
    right: Math.max(x, otherX), bottom: Math.max(y, otherY) };
}

function clampToPage(frame, x, y) {
  return [
    Math.max(frame.left, Math.min(frame.right, x)),
    Math.max(frame.top, Math.min(frame.bottom, y)),
  ];
}

container.addEventListener('pointerdown', (event) => {
  const page = pageFor(event.target);
  if (!page || !event.isPrimary || drag || stroke || eraseSweep || penPath?.id != null ||
      !currentInkSurface(inkSurface(page))) return;
  const hardwareEraser = isPenEraser(event);
  if (hardwareEraser || drawingTool === 'eraser' && event.button === 0) {
    if (!draft && !container.classList.contains('boxing')) {
      cancelInkGesture();
      startErase(event, page);
    }
    return;
  }
  if (event.button !== 0 || draft) return;
  if (drawingTool === 'pencil' || drawingTool === 'pen') {
    event.preventDefault();
    container.setPointerCapture(event.pointerId);
    if (drawingTool === 'pencil') {
      stroke = { ...inkPreview(page), id: event.pointerId, ink: [], frame: 0 };
      sampleStroke(event);
    } else {
      if (penPath && (penPath.page !== page || !currentInkSurface(penPath))) cancelInkGesture();
      penPath ??= startPenPath(page);
      penPath.id = event.pointerId;
      penPath.session.down(inkPoint(event, page));
    }
    return;
  }
  if (!container.classList.contains('boxing')) return;
  event.preventDefault();
  window.getSelection().removeAllRanges();
  const frame = page.getBoundingClientRect();
  const [x, y] = clampToPage(frame, event.clientX, event.clientY);
  container.setPointerCapture(event.pointerId);
  drag = { id: event.pointerId, page, x, y };
});

container.addEventListener('pointermove', (event) => {
  if (stroke?.id === event.pointerId) return sampleStroke(event);
  if (penPath?.id === event.pointerId) {
    if (!currentInkSurface(penPath)) return cancelInkGesture();
    return penPath.session.move(inkPoint(event, penPath.page));
  }
  if (penPath && !event.buttons && pageFor(event.target) === penPath.page && currentInkSurface(penPath)) {
    penPath.session.move(inkPoint(event, penPath.page));
  }
  if (!drag || drag.id !== event.pointerId) return;
  const frame = drag.page.getBoundingClientRect();
  const [cx, cy] = clampToPage(frame, event.clientX, event.clientY);
  const rect = rectangle(drag.x, drag.y, cx, cy);
  Object.assign($('box-draft').style, { left: rect.left + 'px', top: rect.top + 'px',
    width: rect.right - rect.left + 'px', height: rect.bottom - rect.top + 'px' });
  $('box-draft').hidden = false;
});

container.addEventListener('pointerup', (event) => {
  if (stroke?.id === event.pointerId) {
    sampleStroke(event, true);
    if (stroke) finishInk(stroke, stroke.ink, 'pencil');
    return;
  }
  if (penPath?.id === event.pointerId) {
    if (!currentInkSurface(penPath)) return cancelInkGesture();
    penPath.id = null;
    if (container.hasPointerCapture(event.pointerId)) container.releasePointerCapture(event.pointerId);
    return penPath.session.up(inkPoint(event, penPath.page));
  }
  if (!drag || drag.id !== event.pointerId) return;
  const { page, x, y } = drag;
  if (container.hasPointerCapture(event.pointerId)) container.releasePointerCapture(event.pointerId);
  const frame = page.getBoundingClientRect();
  const [cx, cy] = clampToPage(frame, event.clientX, event.clientY);
  const rect = rectangle(x, y, cx, cy);
  if (rect.right - rect.left < 4 || rect.bottom - rect.top < 4) {
    drag = null;
    $('box-draft').hidden = true;
    return;
  }
  setBox(false);
  beginNote({ pdf: selectionPoint(page, [rectToPage(page, rect)]) });
});

container.addEventListener('pointercancel', (event) => {
  if (stroke?.id === event.pointerId || penPath?.id === event.pointerId) cancelInkGesture();
  if (drag?.id === event.pointerId) setBox(false);
});
container.addEventListener('lostpointercapture', (event) => {
  if (stroke?.id === event.pointerId || penPath?.id === event.pointerId) cancelInkGesture();
  if (drag?.id !== event.pointerId) return;
  drag = null;
  $('box-draft').hidden = true;
});
window.addEventListener('blur', cancelInkGesture);

async function jumpToTeX(event) {
  if (event.type === 'dblclick' && drawingTool === 'pen' && penPath && penPath.id === null) {
    const frame = penPath.page.getBoundingClientRect();
    if (event.clientX >= frame.left && event.clientX <= frame.right && event.clientY >= frame.top && event.clientY <= frame.bottom) {
      event.preventDefault();
      event.stopPropagation();
      penPath.session.finish();
    }
    return;
  }
  const page = pageFor(event.target);
  if (!page || !shown || drag || stroke || eraseSweep || container.matches('.boxing, .inking') || event.target.closest('.ink-link') ||
      !viewer.getPageView(Number(page.dataset.pageNumber) - 1)?.pdfPage) return;
  const modifier = event.ctrlKey || event.metaKey;
  if (event.type === 'click' ? !modifier || event.detail > 1 : modifier || event.target.closest('.annotationLayer')) return;
  event.preventDefault();
  event.stopPropagation();
  const quote = event.type === 'dblclick' ? window.getSelection().toString().trim() : '';
  window.getSelection().removeAllRanges();
  const [x, y] = offsetToPoint(page, event.clientX, event.clientY);
  await showSourceAtPdf({ page: page.dataset.pageNumber, x, y, quote }).catch(report);
}

async function showSourceAtPdf({ page, x, y, quote }) {
  const id = shown;
  const request = ++sourceRequest;
  const hit = await api(route('inverse', { page, x, y, quote: (quote || '').slice(0, 600) }, id));
  if (shown !== id || request !== sourceRequest) return;
  if (!hit) return notify('此处未找到对应的 TeX 源码。');
  if (!draft && reviewAnchor && !sameScope(reviewAnchor, hit)) setReview(false);
  await showSource(hit);
}
container.addEventListener('click', jumpToTeX, true);
container.addEventListener('dblclick', jumpToTeX, true);
container.addEventListener('click', (event) => {
  if (drawingTool || eraseSweep) return;
  const id = event.target.closest('.ink-link')?.dataset.noteId;
  if (!id) return;
  activeNote = id;
  mark = markOwner = null;
  reviewFilter = 'all';
  setReview(true);
  $('threads').querySelector('.note.active')?.scrollIntoView({ block: 'nearest' });
});

function parent(node) {
  return node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
}

function sourceBoundary(node, offset) {
  const code = parent(node)?.closest('.source-line code');
  if (!code) return null;
  const range = document.createRange();
  range.setStart(code, 0);
  range.setEnd(node, offset);
  return { line: Number(code.closest('.source-line').dataset.line), column: range.toString().length + 1 };
}

document.addEventListener('selectionchange', () => {
  const selection = window.getSelection();
  textTarget = null;
  sourceSelection = null;
  selectionRange = null;
  updateSelectionButtons();
  if (!selection.rangeCount || selection.isCollapsed || !shown || shown !== latest) return;
  const range = selection.getRangeAt(0);
  const start = parent(range.startContainer);
  const end = parent(range.endContainer);
  const firstPage = pageFor(start);
  const lastPage = pageFor(end);
  if (firstPage && lastPage) {
    if (firstPage !== lastPage || !viewer.getPageView(Number(firstPage.dataset.pageNumber) - 1)?.pdfPage) return;
    const geom = geometry(firstPage);
    const rects = [...range.getClientRects()].filter((rect) => rect.width > 1 && rect.height > 1)
      .slice(0, 150).map((rect) => rectToPage(firstPage, rect, geom));
    const quote = selection.toString().trim();
    if (!rects.length || !quote) return;
    textTarget = selectionPoint(firstPage, rects, quote);
  } else {
    const first = sourceBoundary(range.startContainer, range.startOffset);
    const last = sourceBoundary(range.endContainer, range.endOffset);
    if (!first || !last || !selection.toString().trim()) return;
    sourceSelection = { file: sourceFile, from: first.line, to: last.line, startColumn: first.column,
      endColumn: last.column, quote: selection.toString() };
  }
  selectionRange = range.cloneRange();
  updateSelectionButtons();
  placeSelectionTools(range.getBoundingClientRect());
});

document.addEventListener('contextmenu', (event) => {
  if (!selectionRange || ![container, $('source-code')].some((pane) => pane.contains(event.target))) return;
  const hit = [...selectionRange.getClientRects()].some((rect) => rect.left <= event.clientX &&
    event.clientX <= rect.right && rect.top <= event.clientY && event.clientY <= rect.bottom);
  if (!hit) return;
  event.preventDefault();
  placeSelectionTools({ left: event.clientX, right: event.clientX, top: event.clientY, bottom: event.clientY });
});

document.addEventListener('scroll', () => {
  if (selectionRange) placeSelectionTools(selectionRange.getBoundingClientRect());
}, true);

async function openNote(note, mode) {
  const locateSource = mode === 'source' && note.current;
  if (locateSource) reviewWindow.keepPosition();
  activeNote = note.id;
  mark = markOwner = null;
  renderNotes();
  if (mode === 'original') {
    historicalPinned = true;
    await showBuild(note.build);
    if (note.pdf?.rects.length || !note.source) return jumpPdf(note.pdf, note.id);
    if (!note.pdf) return showSource(note.source);
    return jumpSource(note.source, note.pdf, note.id);
  } else {
    historicalPinned = false;
    await showBuild(latest);
    if (locateSource) return showSource(locateSource);
    const original = shown === note.build ? note.pdf : null;
    if (original?.rects.length) return jumpPdf(original, note.id);
    if (hasBox(note)) {
      const revision = shown;
      const moved = await relocatedBox(note);
      if (shown !== revision || activeNote !== note.id) return;
      if (moved) return jumpPdf(moved, note.id);
      historicalPinned = true;
      await showBuild(note.build);
      return jumpPdf(note.pdf, note.id);
    }
    if (note.current) return jumpSource(note.current, original, note.id);
    if (original) return jumpPdf(original, note.id);
    notify('新版位置待确认，可查看原选区。');
  }
}

const reviewCards = new Map();

function renderNotes() {
  const panel = $('threads');
  const relevant = $('review').hidden ? [] : visibleNotes();
  const open = notes.filter((note) => note.status === 'open').length;
  $('review-badge').hidden = !open;
  $('review-badge').textContent = open;
  $('review-title').textContent = reviewAnchor ? '此处批注' : '批注';
  $('all-notes').hidden = !reviewAnchor;
  $('count').hidden = !reviewAnchor;
  $('count').textContent = reviewAnchor ? location(reviewAnchor) : '';

  const filters = $('review-filters');
  filters.hidden = Boolean(reviewAnchor) || !notes.length;
  const countsByFilter = { all: notes.length, open };
  for (const tab of filters.querySelectorAll('.filter-pill')) {
    const key = tab.dataset.filter;
    tab.setAttribute('aria-selected', String(key === reviewFilter));
    tab.querySelector('.tab-count').textContent = countsByFilter[key];
  }

  const keep = new Set();
  for (const [index, note] of relevant.entries()) {
    let entry = reviewCards.get(note.id);
    if (entry?.note !== note || entry.latest !== latest) {
      const card = createReviewCard(note, {
        latest, expanded: entry?.card.querySelector('details[open]'), open: openNote, threadDrafts, report,
        remove: (target) => {
          deletingNote = target.id;
          $('delete-dialog').showModal();
        },
        submit: async (payload) => { await api('thread', payload); await loadNotes(); },
      });
      entry = { card, latest, note };
      reviewCards.set(note.id, entry);
    }
    entry.card.classList.toggle('active', note.id === activeNote);
    keep.add(entry.card);
    if (panel.children[index] !== entry.card) panel.insertBefore(entry.card, panel.children[index] || null);
  }
  for (const card of [...panel.children]) if (!keep.has(card)) card.remove();
  for (const id of reviewCards.keys()) if (!notesById.has(id)) reviewCards.delete(id);

  const empty = $('review-empty');
  const showEmpty = !draft && !relevant.length;
  empty.hidden = !showEmpty;
  if (showEmpty) {
    empty.textContent = !notes.length
      ? '直接选中文字、框选区域，或用画笔在论文上批注。'
      : '当前没有待处理的批注。';
  }

  updateGutters();
  dockReview();
  redrawMarks();
}

async function loadNotes() {
  const request = ++notesRequest;
  const response = await fetch('/api/review', { cache: 'no-store', headers: notesTag ? { 'If-None-Match': notesTag } : {} });
  if (response.status === 304) return;
  if (!response.ok) throw new Error((await response.json()).error || response.statusText);
  const result = await response.json();
  if (request !== notesRequest) return;
  notesTag = response.headers.get('ETag') || '';
  notes = result.map((note) => {
    const previous = notesById.get(note.id);
    return previous && JSON.stringify(previous) === JSON.stringify(note) ? previous : note;
  });
  notesById = new Map(notes.map((note) => [note.id, note]));
  for (const id of threadDrafts.keys()) if (!notesById.has(id)) threadDrafts.delete(id);
  if (!notesById.has(activeNote)) activeNote = null;
  if (markOwner && !notesById.has(markOwner)) mark = markOwner = null;
  notesByPage = new Map();
  for (const note of notes) {
    if (!note.pdf || note.status !== 'open' && !note.pdf.ink) continue;
    const key = note.build + ':' + note.pdf.page;
    if (!notesByPage.has(key)) notesByPage.set(key, []);
    notesByPage.get(key).push(note);
  }
  renderNotes();
}

async function refresh() {
  const state = await api('state');
  latest = state.id;
  if (state.title) document.title = state.title + ' · TeX Preview';

  const statusSummary = state.building
    ? '正在编译…'
    : state.error
      ? (latest ? '编译失败（显示上一版）' : '编译失败')
      : latest
        ? '排版已更新'
        : '等待编译';
  $('status').setAttribute('aria-label', statusSummary);
  $('status').classList.toggle('failed', Boolean(state.error));
  $('status').classList.toggle('building', Boolean(state.building));
  $('status').classList.toggle('ready', Boolean(latest && !state.building && !state.error));
  $('status-text').hidden = !state.error;
  $('status-text').textContent = state.error ? '编译失败' : '';
  $('build').title = statusSummary + ' · 点击重新编译';
  $('build').classList.toggle('is-building', Boolean(state.building));
  $('build').classList.toggle('is-failed', Boolean(state.error));
  $('build-error').hidden = !state.error;
  $('build-log').textContent = state.error;
  if (!shown) $('empty-pdf').textContent = state.error ? '打开上方编译错误查看详情' : '正在生成 PDF…';
  if (!historicalPinned) await showBuild(latest);
  updateHistory();
  await loadNotes();
}

$('build').onclick = () => api('build', {}).then(refresh).catch(report);
$('back-current').onclick = () => {
  historicalPinned = false;
  showBuild(latest).catch(report);
};
$('prev').onclick = () => { if (viewer.currentPageNumber > 1) viewer.currentPageNumber--; };
$('next').onclick = () => { if (viewer.currentPageNumber < viewer.pagesCount) viewer.currentPageNumber++; };
$('page').onchange = () => {
  if (viewer.pagesCount) viewer.currentPageNumber = Math.max(1, Math.min(viewer.pagesCount, Number($('page').value) || 1));
};
$('pdf-fullscreen').disabled = !document.fullscreenEnabled;
$('pdf-fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement === workspace) await document.exitFullscreen();
    else {
      beforePdfFullscreen = { source: sourceVisible(), pane: workspace.dataset.compactPane };
      await workspace.requestFullscreen();
    }
  } catch (error) {
    if (document.fullscreenElement !== workspace) beforePdfFullscreen = null;
    report(error);
  }
};
document.addEventListener('fullscreenchange', () => {
  const fullscreen = document.fullscreenElement === workspace;
  if (fullscreen) showSourcePane(false);
  else if (beforePdfFullscreen) {
    showSourcePane(beforePdfFullscreen.source);
    if (beforePdfFullscreen.pane === 'pdf') showPdfPane();
    beforePdfFullscreen = null;
  }
  $('pdf-fullscreen').textContent = fullscreen ? '退出全屏' : '全屏';
  $('pdf-fullscreen').setAttribute('aria-pressed', fullscreen);
  $('pdf-fullscreen').title = fullscreen ? '退出 PDF 全屏' : 'PDF 全屏';
  dockReview();
});
$('toggle-source').onclick = () => {
  if (isCompact() || !sourceVisible()) showSource(sourceFocus).catch(report);
  else {
    showSourcePane(false);
    dockReview();
  }
};
$('compact-pdf').onclick = () => {
  showPdfPane();
  if (reviewAnchor && !draft) setReview(false);
};
$('toggle-review').onclick = async () => {
  try {
    if ($('review').hidden || reviewAnchor && !draft) setReview(true);
    else await closeReview();
  } catch (error) { report(error); }
};
$('close-review').onclick = closeReview;
$('all-notes').onclick = () => setReview(true);
for (const tab of $('review-filters').querySelectorAll('.filter-pill')) {
  tab.onclick = () => {
    reviewFilter = tab.dataset.filter;
    renderNotes();
  };
}
$('file-trigger').onclick = () => {
  const opening = $('file-menu').hidden;
  setFileMenu(opening);
  if (opening) {
    const active = $('file-menu').querySelector('[aria-selected="true"]') || $('file-menu').firstElementChild;
    active?.focus();
  }
};
$('file-menu').addEventListener('keydown', (event) => {
  const items = [...$('file-menu').querySelectorAll('.file-option')];
  const index = items.indexOf(document.activeElement);
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    items[(index + 1) % items.length]?.focus();
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    items[(index - 1 + items.length) % items.length]?.focus();
  } else if (event.key === 'Home') {
    event.preventDefault();
    items[0]?.focus();
  } else if (event.key === 'End') {
    event.preventDefault();
    items.at(-1)?.focus();
  }
});
document.addEventListener('pointerdown', (event) => {
  if (!$('file-menu').hidden && !$('file-picker-wrap').contains(event.target)) setFileMenu(false);
}, true);
for (const id of ['text-note', 'selection-jump', 'source-note']) {
  $(id).onmousedown = (event) => { if (event.button === 0) event.preventDefault(); };
}
$('text-note').onclick = () => {
  if (sourceSelection) beginNote({ source: sourceSelection });
  else if (textTarget) beginNote({ pdf: textTarget });
};
$('selection-jump').onclick = () => {
  const source = sourceSelection;
  const pdf = textTarget;
  window.getSelection().removeAllRanges();
  if (source) jumpSource(source).catch(report);
  else if (pdf) showSourceAtPdf(pdf).catch(report);
};
$('source-note').onclick = () => {
  if (!sourceFocus) return;
  const source = sourceFocus.selection ? { file: sourceFocus.file, ...sourceFocus.selection } : sourceFocus;
  beginNote({ source });
};
$('box-note').onclick = async () => {
  try {
    if (container.classList.contains('boxing')) setBox(false);
    else if (await ensurePdfPage() && shown === latest) setBox(true);
  } catch (error) { report(error); }
};
const drawingMenu = installDrawingMenu($('pen-note'), (tool) => chooseDrawingTool(tool).catch(report));
container.style.setProperty('--tex-ink-eraser-cursor', inkEraserCursor);
$('cancel-delete').onclick = () => $('delete-dialog').close();
$('delete-form').onsubmit = async (event) => {
  event.preventDefault();
  const button = $('confirm-delete');
  if (button.disabled) return;
  const id = deletingNote;
  button.disabled = $('cancel-delete').disabled = true;
  try {
    const response = await fetch('/api/review/' + encodeURIComponent(id), { method: 'DELETE' });
    if (!response.ok) throw new Error((await response.json()).error || response.statusText);
    $('delete-dialog').close();
    await loadNotes();
    if (!$('review').hidden && !document.activeElement.closest('.note')) $('review-handle').focus();
  } catch (error) { report(error); }
  finally { button.disabled = $('cancel-delete').disabled = false; }
};
$('draft-tex').onclick = () => {
  if (draft?.build !== shown || !hasBox(draft)) return;
  reviewWindow.keepPosition();
  showSourceAtPdf(draft.pdf).catch(report);
};
$('note-body').oninput = rememberDraft;
$('cancel-note').onclick = () => {
  discardDraft();
  setReview(false);
};
$('note-form').onsubmit = (event) => {
  event.preventDefault();
  finishDraft(true);
};
document.addEventListener('pointerdown', (event) => {
  if (!draft || !event.isPrimary || event.button !== 0 || $('review').contains(event.target)) return;
  if (!event.target.closest('#selection-tools, #source-note, #toggle-review')) finishDraft();
}, true);
$('review').addEventListener('focusout', (event) => {
  if (draft && event.relatedTarget && !$('review').contains(event.relatedTarget)) finishDraft();
});
document.addEventListener('keydown', (event) => {
  if (event.defaultPrevented || $('delete-dialog').open) return;
  if (event.key === 'Enter' && penPath?.id === null && $('pen-note').getAttribute('aria-expanded') !== 'true' &&
      !event.ctrlKey && !event.metaKey && !event.altKey && !event.target.closest?.('input, textarea, select, [contenteditable]')) {
    event.preventDefault();
    penPath.session.finish();
    return;
  }
  if (event.key !== 'Escape') return;
  if (reviewWindow.exitFullscreen()) {
    event.preventDefault();
    return;
  }
  if (!$('file-menu').hidden) {
    setFileMenu(false);
    $('file-trigger').focus();
    return;
  }
  if (container.matches('.boxing, .inking, .ink-erasing')) {
    event.preventDefault();
    setBox(false);
    setPen(false);
    return;
  }
  if (!$('selection-tools').hidden) window.getSelection().removeAllRanges();
  else if (!$('review').hidden && (draft || $('review').contains(event.target))) closeReview();
});
eventBus.on('pagerendered', ({ pageNumber }) => drawMarks(pageNumber));
eventBus.on('textlayerrendered', ({ pageNumber }) => drawMarks(pageNumber));
eventBus.on('pagechanging', ({ pageNumber }) => { $('page').value = pageNumber; });
let marksFrame = 0;
eventBus.on('scalechanging', () => {
  updateZoomControl();
  cancelInkGesture();
  if (!marksFrame) marksFrame = requestAnimationFrame(() => {
    marksFrame = 0;
    redrawMarks();
  });
});

await refresh().catch(report);
await restoreDraft().catch(report);
if (!draft && new URLSearchParams(window.location.search).has('review')) setReview(true);
let polling = false;
setInterval(async () => {
  if (document.hidden || polling) return;
  polling = true;
  try { await refresh(); } catch (error) { report(error); }
  finally { polling = false; }
}, 1500);
