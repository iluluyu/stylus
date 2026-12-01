// Multi-paper launch uses the first real preview as its home; no launcher page or outer iframe.
import { fork } from 'node:child_process';
import { access, realpath, stat } from 'node:fs/promises';
import { basename, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const help = `node scripts/preview.mjs paper-a/main.tex paper-b/main.tex [notes.md | notes-dir]...
  --detach      Keep opened previews running after the terminal closes
  --port N      Port for the first paper (default: 0 = free port)
  --root DIR    Common source root (default: each paper's own root)
  --engine E    TeX engine: pdflatex (default), xelatex, lualatex
Switch papers at the top left. Markdown entries require the sibling markdown-preview skill.`;
const mdScript = new URL('../../markdown-preview/scripts/preview.mjs', import.meta.url);
const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const pickerCss = `
.paper-switch {min-width:0;flex:none;display:inline-flex;align-items:center}
.paper-switch button {font:inherit;color:inherit;cursor:pointer}
button.paper-switch-trigger {anchor-name:--paper-switch;display:flex;align-items:center;gap:5px;border:0;border-radius:var(--radius-control,6px);background:transparent;padding:4px 6px;max-width:min(8.5rem,20vw);min-height:29px;font:600 13px/1.4 system-ui,sans-serif}
.paper-switch-trigger span {overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.paper-switch-trigger svg {flex:none}
.paper-switch-trigger:hover,.paper-switch:has(:popover-open) .paper-switch-trigger {background:#efefec}
.paper-switch-menu {position:fixed;inset:50px auto auto 12px;top:anchor(bottom,50px);left:anchor(left,12px);position-anchor:--paper-switch;margin:4px 0 0;box-sizing:border-box;width:min(18rem,calc(100vw - 24px));max-height:60dvh;overflow:auto;padding:4px;background:white;color:#282825;border:1px solid var(--border-light,#d9d9d4);border-radius:var(--radius-panel,9px);box-shadow:var(--shadow-float,0 5px 20px #20201820)}
.paper-switch-menu form {margin:0}
.paper-switch-menu button {display:flex;width:100%;max-width:none;align-items:baseline;justify-content:space-between;gap:12px;text-align:left;white-space:normal;overflow-wrap:anywhere;border:0;border-radius:var(--radius-control,5px);padding:7px 9px;background:none;font:500 13px/1.4 system-ui,sans-serif}
.paper-switch-menu button:focus-visible,.paper-switch-menu button:hover {background:#f0f0ed}
.paper-switch-menu [aria-current=page] {background:#f5f5f2;font-weight:650;color:#424440;cursor:default}
.paper-switch-menu small {font:11px/1.4 system-ui,sans-serif;color:#6b6b64;white-space:nowrap}
@media(max-width:760px){button.paper-switch-trigger{max-width:min(4.8rem,21vw)}}
`;

function labelPapers(papers) {
  const names = papers.map(({ entry }) => /^(main\.tex|readme\.md|index\.md)$/i.test(basename(entry)) ? dirname(entry) : entry);
  const parts = names.map((name, i) => (names.indexOf(name) !== names.lastIndexOf(name) ? papers[i].entry : name).split(sep).filter(Boolean));
  return parts.map((path, i) => {
    let depth = 1;
    while (depth < path.length && parts.some((other, j) => j !== i && other.slice(-depth).join('/') === path.slice(-depth).join('/'))) depth++;
    return path.slice(-depth).join(' / ') || papers[i].entry;
  });
}

function switcher(papers, labels, index, route) {
  if (papers.length < 2) return { html: '', css: '', route };
  const title = esc(labels[index]);
  const buttons = papers.map(({ entry, kind }, i) => `<button type="submit" formaction="/open/${i}" title="${esc(entry)}"${index === i ? ' disabled aria-current="page"' : ''}><span>${esc(labels[i])}</span><small>${kind === 'tex' ? 'TeX' : 'MD'}${i === index ? ' ✓' : ''}</small></button>`).join('');
  return { css: pickerCss, route, html: `<div class="paper-switch"><button type="button" class="paper-switch-trigger" popovertarget="paper-switch-menu" aria-label="切换论文：${title}" title="切换论文：${title}"><span>${title}</span><svg width="10" height="8" viewBox="0 0 10 8" fill="none" stroke="currentColor" aria-hidden="true"><path d="m1.5 2.5 3.5 3 3.5-3"/></svg></button><nav id="paper-switch-menu" class="paper-switch-menu" popover aria-label="论文与笔记"><form method="post">${buttons}</form></nav></div>` };
}

export async function startDesk(inputs, { root, port = 0, engine = 'pdflatex' } = {}) {
  if (!inputs.length) throw new Error('Pass at least one TeX main file, Markdown file or Markdown directory.');
  if (!['pdflatex', 'xelatex', 'lualatex'].includes(engine)) throw new Error('Unknown TeX engine: ' + engine);
  if (root) root = await realpath(root);
  const papers = await Promise.all([...new Set(await Promise.all(inputs.map((p) => realpath(p))))].map(async (entry) => {
    const info = await stat(entry);
    const kind = info.isDirectory() ? 'md' : info.isFile() && (entry.endsWith('.tex') ? 'tex' : /\.md$/i.test(entry) && 'md');
    if (!kind) throw new Error('Expected a main .tex file, Markdown file or directory: ' + entry);
    if (root && (relative(root, entry) === '..' || relative(root, entry).startsWith('..' + sep))) throw new Error('Outside --root: ' + entry);
    return { entry, kind, url: null, pending: null };
  }));
  if (papers.some(({ kind }) => kind === 'md')) await access(mdScript).catch(() => {
    throw new Error('Install markdown-preview next to tex-preview for Markdown entries.');
  });
  const labels = labelPapers(papers);
  let closing = false;
  function open(index) {
    const p = papers[index];
    p.pending ??= (async () => {
      const options = { root, port: index === 0 ? port : 0, paperPicker: switcher(papers, labels, index, route) };
      const preview = p.kind === 'md' ? await (await import(mdScript)).startPreviewServer([p.entry], options) :
        await (await import('./preview.mjs')).startTexServer(p.entry, { ...options, engine });
      p.url = preview.url;
      return preview;
    })().catch((error) => { p.pending = null; throw error; });
    return p.pending;
  }
  async function route(req, res, origin) {
    res.setHeader('Cache-Control', 'no-store');
    if (req.url === '/api/papers' && req.method === 'GET') return res.writeHead(200, { 'Content-Type': 'application/json' })
      .end(JSON.stringify(papers.map(({ entry, kind, url }) => ({ entry, kind, url }))));
    const match = /^\/open\/(\d+)$/.exec(req.url);
    if (!match || !papers[Number(match[1])]) return res.writeHead(404).end();
    if (req.method !== 'POST') return res.writeHead(405, { Allow: 'POST' }).end();
    if (req.headers.origin !== origin) return res.writeHead(403).end();
    if (closing) return res.writeHead(503).end();
    try {
      const paper = await open(Number(match[1]));
      res.writeHead(303, { Location: paper.url }).end();
    } catch (error) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }).end(`无法打开论文（可返回重试）：${error.message}`);
    }
  }
  const first = await open(0);
  return { url: first.url, pid: process.pid, papers: papers.length, async close() {
    closing = true;
    await Promise.allSettled(papers.filter((p) => p.pending).map(async (p) => (await p.pending).close()));
  } };
}

export async function launchPapers(args) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: {
    help: { type: 'boolean', short: 'h' }, detach: { type: 'boolean' },
    port: { type: 'string', default: '0' }, root: { type: 'string' }, engine: { type: 'string' },
  } });
  if (values.help) return console.log(help);
  if (!/^\d+$/.test(values.port) || Number(values.port) > 65535) throw new Error('Invalid --port (0–65535).');
  if (values.detach) {
    const child = fork(fileURLToPath(import.meta.url), args.filter((a) => a !== '--detach'), {
      detached: true, stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
    });
    const info = await new Promise((done, fail) => {
      child.once('error', fail);
      child.once('exit', (code) => fail(new Error(`Preview exited (${code}).`)));
      child.once('message', done);
    });
    if (child.connected) child.disconnect();
    child.unref();
    if (info.error) throw new Error(info.error);
    console.log(JSON.stringify(info));
    return;
  }
  const { close, ...info } = await startDesk(positionals, { ...values, port: Number(values.port) });
  process.once('SIGINT', close);
  process.once('SIGTERM', close);
  if (process.send) process.send(info);
  else console.log(JSON.stringify(info));
}

if (import.meta.main) launchPapers(process.argv.slice(2)).catch((error) => {
  if (process.send) process.send({ error: error.message });
  else console.error('preview:', error.message);
  process.exitCode = 1;
});
