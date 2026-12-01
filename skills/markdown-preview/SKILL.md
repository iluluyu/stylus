---
name: markdown-preview
description: Preview local Markdown notes and scientific figures in a browser or export offline HTML (KaTeX, booktabs tables, Mermaid, charts). Supports linked multi-page docs, outlines, backlinks, live reload, and persistent text, insertion-point, and drawing annotations with Agent replies. Use for reviewing research notes, reports, and interactive writing feedback.
license: MIT
metadata:
  author: iluluyu
  version: "0.2.0"
---

# Markdown Preview

`<skill>` is this skill's directory. Runs fully offline from `<skill>/node_modules` (requires Node.js 22.18+; persistent reviews also require Git). Handle setup, launch, and verification yourself—do not ask the user to run CLI commands.

## Launch & Export

1. **Install dependencies once** if `<skill>/node_modules` is missing:
   ```bash
   npm ci --prefix <skill>
   ```
2. **Start detached live preview** or **export standalone offline HTML**:
   ```bash
   node <skill>/scripts/preview.mjs <file.md | image | dir>... --detach [--root <dir>] [--port <n>]
   node <skill>/scripts/preview.mjs <file.md | dir>... --out <output.html> [--root <dir>]
   ```
   - Accepts single/multiple `.md` or image files (`.svg`/`.png`/`.jpg`/`.webp`/`.gif`) or directories; watches `.md` files and referenced local figures for live reload; auto-picks a free port if `4321` is occupied.
   - Pass `--root <dir>` when relative image or note links point above the input directory (e.g. `../figures/fig1.png`).
   - Prints `{ "url", "pid", "files", "root", "annotationsDir" }` as JSON. Return the clickable `url` (and `.html` path if exported) and leave the server running unless asked to stop (`kill <pid>`).
   - **State directory (`annotationsDir`)**: defaults to `designs/rev/` (shared with `tex-preview` via `designs/rev/history.git` and `designs/rev/index.json`). With `--annotations-dir <dir>`, history is stored at `<dir>/history.git`.
   - **Annotation history**: saves, replies, and deletions commit to a per-document ref (`historyRef` from `--list`) in the bare Git repository `history.git`. Inspect revisions with `git --git-dir=designs/rev/history.git log --oneline <historyRef>` and `git --git-dir=designs/rev/history.git show <commit>:annotations.json`. Deleting a thread removes it from the live queue while preserving earlier commits.

## Keep several papers open

For a linked set of Markdown documents, pass the directory to `preview.mjs` and use the document picker. For independent papers or mixed formats, use the sibling TeX skill's launcher:

```sh
node <skill>/../tex-preview/scripts/preview.mjs notes/ report.md paper/main.tex --detach
```

The returned URL opens the first entry; click its title at the top left to switch papers in the same tab, or use the adjacent document picker for linked Markdown directories. `kill <pid>` stops all previews. Saved annotations persist across restarts when reopened with the same inputs and `--root`. Local figures, fonts, and scripts work offline once dependencies are installed.

## Authoring & Syntax Notes

- **Multi-page & links**: pass multiple `.md` files or a directory; supports relative Markdown links and wiki links (`[[report#Results|See results]]`, resolved relative → `--root` → unique title/basename) with auto outlines and backlinks (also work in standalone HTML).
- **Math (build-time KaTeX)**: `$...$`, `\(...\)`, `$$...$$`, `\[...\]`, and `\begin{equation|align|gather|cases|...}...\end{...}`. Inside GFM table cells, escape literal pipes as `\|` (e.g. `$\langle \psi \| \phi \rangle$`).
- **Tables, diagrams & charts**: GFM pipe tables render as booktabs three-line tables; ```` ```mermaid ```` renders offline; ```` ```chart ```` accepts full Chart.js JSON or shorthand:
  `{"type":"line","title":"Loss","labels":["0","50"],"xLabel":"Step","yLabel":"Loss","series":[{"name":"Ours","data":[0.42,0.02]}]}`.

## Annotations & Agent Handoff

In live preview, select text → **批注** (quote), choose **添加插入点** and click a character gap, or open **绘图**. **铅笔** (`P`) draws a freehand stroke on one paragraph or figure; **钢笔** (`Shift+P`) places Bezier nodes on that same target (drag a node for tangents, `Enter` or double-click to finish, `Esc` to cancel). Leave the comment blank and click **保存笔迹** to save only the mark, or add a comment and click **保存批注**. Notes persist in `annotationsDir` and update `designs/rev/index.json`.

**橡皮擦** (`E`) removes Pencil annotations on sweep (prompting when a note has comments or replies); **删除 → 确认删除** removes any annotation and its replies from the page and Agent queue.

Use **阅读** (`R`) to hide annotation chrome for reading. Zoom text and SVG figures via pinch, Ctrl/⌘+scroll, **更多操作 → 正文缩放**, or `-` / `=` / `0`. Standalone HTML supports reading and zoom; use the live server for persistent reviews.

Discover active entries via `--list` (and check `designs/ROADMAP.md` for linked canvases), then read and reply with the entry's `--root` / `--annotations-dir`:

```bash
node <skill>/scripts/preview.mjs --list [dir]
node <skill>/scripts/preview.mjs <inputs...> --annotations [--brief] [--status open|replied] [--since <ISO-time>]
node <skill>/scripts/preview.mjs <inputs...> --reply <annotation-id> 'Concise answer or edit summary.'
```

- **Explanatory notes**: if a note asks *why*, explain the passage and include a short before/after example in the reply; edit the source only when requested.
- **Batch edits**: pull `--annotations --brief --status open` first to triage text vs. canvas updates (`designs/ROADMAP.md`). For multiple notes in one file, read all target contexts first and edit bottom-to-top to avoid line drift.
- **Stale locations**: when `location` is `null` (block changed or became ambiguous), re-locate using stored `quote` and `original` section rather than stale line numbers.
- **Drawing notes**: the brief queue identifies the target (block, image, diagram or chart). Full `--annotations` includes the Markdown snippet, normalized stroke coordinates and an SVG of the stroke. New drawings record `tool: pencil` or `tool: pen`; older ink records are Pencil. If the block has changed, compare the saved snippet with the current file before editing.
- **Insertion points**: locate the exact Markdown gap via source line range + `caret.before`/`caret.after` (`caret.offset` counts UTF-16 units in *rendered* block text, not raw Markdown columns; older points report `insertAfterLine`). Preserve inline Markdown and paragraph structure when inserting standalone figures.
- **Scope & reply**: confirm intended edit scope against the user's request before modifying files. Verify the updated preview, reply concisely, and update `designs/ROADMAP.md` if figures changed. Keep preview commands, `designs/rev/`, and `designs/ROADMAP.md` pointers out of the host project's `docs/`, `README.md`, or `AGENTS.md`.
