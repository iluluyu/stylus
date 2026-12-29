---
name: tex-preview
description: Launch local LaTeX/PDF SyncTeX preview and run multi-turn human-Agent manuscript review in one browser tab via TeXInk (light/dark mode, dark-paper PDF, box/pen/text annotations, and live SSE replies). Use for LaTeX 论文本地预览、PDF SyncTeX 双向跳转、多篇论文联合审阅、PDF/TeX 批注与修订.
license: MIT
compatibility: Requires Node.js 22.18+, Git, latexmk, synctex, a TeX distribution, and texink CLI
metadata:
  author: iluluyu
  version: "0.5.0"
---

# TeX Preview (powered by TeXInk)

Handle setup, launch, build checks, and review replies yourself (`command -v texink`; if missing, install via `npm install -g texink` or run `npx -y texink ...`; add `markink` when opening Markdown entries together).

## Instant Launch

```bash
texink path/to/main.tex --detach --wait [--engine pdflatex|xelatex|lualatex] [--root <dir>] [--port <n>] [--theme auto|light|dark] [--state-dir <dir>]
```

- Pass the real main `.tex` file, `--engine` if not `pdflatex`, and `--root <dir>` when sources live above the main file's directory (`--annotations-dir` is an alias for `--state-dir`).
- `--detach --wait` waits for the initial build and prints `{ "url", "pid", "main", "stateDir", "id", "building": false, "error": "" }` in one command. Share `url` immediately and leave the server running (`kill <pid>` only when asked). After subsequent edits, verify clean auto-rebuild via `<url>/api/state`.

## Multi-Paper & Mixed TeX + Markdown Desk

```bash
texink paper-a/main.tex paper-b/main.tex notes/ --detach
```

- Include Markdown files or a linked notes directory when `markink` is installed. Click the top-left paper title to switch entries in the same tab (other entries build on first open; `GET <url>/api/papers` lists addresses).
- Default roots are independent per entry; pass `--root <dir>` only for a shared root. `--engine` applies to all TeX entries, and `--port <n>` reuses the first paper's URL across restarts.

## Storage & Reading Controls

- **Shared review store**: Annotations commit to per-document refs (`historyRef`) in `designs/rev/history.git`, indexed by `designs/rev/index.json`, with PDF/SyncTeX/source caches in `designs/rev/tex/<key>` (or `<dir>/history.git` and `<dir>/<key>` with `--state-dir`).
- **Themes & zoom**: Press `D` or click the top-right theme button for Apple-minimal light/dark mode plus **暗纸** dark-paper PDF reading; zoom PDF around the pointer (`+`/`-`, pinch, Ctrl/⌘+scroll) or zoom source lines independently.
- **Navigator & SyncTeX**: Open the unified **章节大纲 / 文件** navigator via `⌘/Ctrl+K` or the top-left file chip (manuscript-order `\section` outline with live breadcrumb, open-note badges, `:line` and `@label` filter, and optional pinned rail; clicking a heading jumps TeX and PDF together). Jump both ways via the divider `→ / ←` pill, `J` / `⌥J`, `⌘/Ctrl+Click`, or selection **PDF →** / **← TeX**.
- **Annotations & conflict-safe Quick Edit**: Read & Annotate is the default — mark via text selection (**添加批注**), region (**框选**), or drawing (**铅笔** `P`, **钢笔** `Shift+P`, **橡皮擦** `E`), and use **原选区** when pagination shifts. For quick human typo fixes (`I`, `⌘/Ctrl+E`, `⌥/Alt+Click`, or **编辑**, saved via `⌘/Ctrl+S`), TeXInk uses SHA-256 optimistic concurrency and 1-click rebase so browser edits never silently overwrite Agent disk edits.

## Unified 3-State Review Triage (`open` / `replied` / `resolved`)

TeXInk and MarkInk share the same lifecycle: **`open` (待办) → `replied` (已回复 / 待确认, pushed live via SSE) → `resolved` (已完成)**. Always reuse the launch `--root`, `--engine`, and `--state-dir` (or `--annotations-dir`), and wrap LaTeX (`$...$`, `\cmd`) in single quotes in bash:

```bash
texink review list [dir]
texink review annotations path/to/main.tex --brief --status open [--file <path>] [--limit <n>] [--offset <n>]
texink review annotation path/to/main.tex <id> [--context <n>] [--full]
texink review source path/to/main.tex sections/results.tex 20:30
texink review reply path/to/main.tex <id> 'Concise summary or answer.' [--resolve]
texink review resolve path/to/main.tex <id> ['Completion summary.']
texink review reopen path/to/main.tex <id>
```

Closeout checklist:
1. **Recover & triage**: Run `texink review list` and check `designs/ROADMAP.md` for linked canvases. Pull `--brief --status open`, then inspect only needed threads (`review annotation`, `--full` for pen stroke points). **Explanatory question** → reply in thread only (live SSE push, `status` → `replied`, excluded from next `--status open` pull; do **not** edit `.tex`). **Edit request** → read disk lines (`current: null` → re-locate via quote/original; `selection` uses 1-based UTF-16 columns with exclusive end), batch-edit **bottom-to-top**, and update linked figures via `designs/ROADMAP.md`.
2. **Verify clean build**: After saving edits, poll `<url>/api/state` and confirm `building: false` and `error: ""` (on failure, `diagnostics[0]` provides structured `{ file, line, message }` while the server keeps the last good PDF).
3. **Reply concisely**: Send `texink review reply` summarizing the answer or edit; leave status as `replied` for reviewer confirmation unless asked to pass `--resolve` (any reviewer follow-up in the browser automatically reopens the thread to `open`).
4. **Workspace hygiene**: Update `designs/ROADMAP.md` if figures changed, and keep preview commands, `designs/rev/`, and `designs/ROADMAP.md` pointers out of the host project's `docs/`, `README.md`, or `AGENTS.md`.

For a complete end-to-end review walkthrough, see [references/review-workflow.md](references/review-workflow.md).
