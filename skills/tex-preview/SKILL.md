---
name: tex-preview
description: Review and switch between local LaTeX papers in one browser tab via TeXInk. Read TeX beside its compiled PDF in light or dark mode, annotate text, regions or drawings in place, and exchange source-linked Agent replies offline.
license: MIT
metadata:
  author: iluluyu
  version: "0.4.0"
---

# TeX Preview (powered by TeXInk)

The local LaTeX/PDF SyncTeX preview and review engine runs in the standalone **TeXInk** CLI ([iluluyu/texink](https://github.com/iluluyu/texink), npm package `texink`, requires Node.js 22.18+, Git, `latexmk`, `synctex`, and your TeX distribution). Handle setup, launch, and verification yourself—do not ask the user to run CLI commands.

## Launch

Ensure `texink` is available (`command -v texink`). If missing, install globally via `npm install -g texink` (add `markink` when opening Markdown entries together, or run one-off with `npx -y texink ...`). Launch detached:

```bash
texink path/to/main.tex --detach [--engine pdflatex|xelatex|lualatex] [--root <dir>] [--theme auto|light|dark]
```

- Pass the real main `.tex` file, `--engine` if not `pdflatex`, and `--root <dir>` when sources live above the main file's directory.
- Poll `<url>/api/state` until `building` is `false` (verify `id` is set and `error` is empty), then give the user the local URL and leave the server running unless asked to stop (`kill <pid>`).
- **Storage**: `designs/rev/history.git` stores annotations; `designs/rev/index.json` lists active documents. `stateDir` identifies the paper's PDF, SyncTeX, and source cache under `designs/rev/tex/<key>`. Compilation keeps the latest and previous builds plus any builds referenced by live notes. With `--state-dir <dir>`, history is stored at `<dir>/history.git` and the paper cache at `<dir>/<key>`.
- **Annotation history**: saves, replies, and deletions commit to a per-document ref (`historyRef` from `texink review list`) in the bare Git repository `history.git`. Inspect revisions with `git --git-dir=designs/rev/history.git log --oneline <historyRef>` and `git --git-dir=designs/rev/history.git show <commit>:annotations.json`.
- **Read, zoom & dark mode**: press `D` or click the top-right theme button for Apple-minimal light/dark mode (with an optional **暗纸** toggle for dark-paper PDF night reading). Zoom the PDF around the pointer with `+` / `−`, pinch, or Ctrl/⌘+scroll; zoom over or focus the source to resize only its lines and gutter.
- **Review & drawing**: select text → **添加批注**, use **框选** for a region, or open the drawing menu (**铅笔** `P`, **钢笔** `Shift+P`, **橡皮擦** `E`). TeX line markers open the movable review window. **PDF** / **TEX** jump to targets; **解决** keeps the thread for reference; **删除** removes the thread from the browser and Agent queue.

## Keep Several Papers Open

```bash
texink paper-a/main.tex paper-b/main.tex notes/ --detach
```

- Pass a main file per paper; include Markdown files or a linked notes directory when **MarkInk** (`markink`) is installed. Default roots are independent; pass `--root <dir>` only for a shared source root. `--engine` applies to all TeX entries.
- The returned URL opens the first paper; click its title at the top left to switch papers in the same tab, or use the adjacent filename picker to switch source files within the active paper. Other entries start on first selection; `GET <url>/api/papers` lists their addresses.
- Use `--port <n>` to reuse the first paper's address after a restart, and `kill <pid>` to stop all previews. Saved notes and replies persist across restarts when reopened with the same inputs and roots.

## Process a Review

Reuse the launch `--root`, `--engine`, and `--state-dir` on paper-specific commands. Custom state is not indexed; inspect `<dir>/history.git` instead. Default paths below are relative to the discovered review root, which may be an ancestor of the source directory.

Run `texink review list` (or read `designs/rev/index.json`) to recover `main.tex`, `--root`, `--engine`, and open counts, and check `designs/ROADMAP.md` for linked canvases. Pull the brief queue first, then fetch only the needed thread or source slice:

```bash
texink review list [dir]
texink review annotations path/to/main.tex --brief --status open
texink review annotation path/to/main.tex <id>
texink review source path/to/main.tex sections/results.tex 20:30
texink review reply path/to/main.tex <id> 'Concise edit summary or answer.'
```

- Narrow the brief queue (`--brief`) with `--file`, `--status open|resolved`, `--limit` (default 10), or `--offset`.
- Thread detail returns the compact anchor, last 2 replies, and 2 surrounding lines by default; pass `--context N` or `--full` only when omitted replies or full anchor data are needed.
- Pen threads include the original PDF page and bounding box in compact output. Request `texink review annotation path/to/main.tex <id> --full` for the stroke points. When pagination changes, use **原选区** to inspect the exact mark on the original build.
- `selection` offsets use 1-based UTF-16 columns with an exclusive end. When `current` is `null` (stale anchor), `context` comes from the original build—re-locate using `source`/`pdf` and the saved quote.
- **Explanatory notes**: if a note asks *why*, explain the passage and include a short before/after example in the reply; edit the source only when requested.
- **Batch edits**: for multiple open notes in one `.tex` file, read all target contexts first and edit bottom-to-top to avoid line drift; resolve figure updates via `designs/ROADMAP.md`.
- Check target lines on disk before editing. The server auto-recompiles on save (keeping the last successful PDF on failure); verify one clean build via `<url>/api/state` before replying. Leave threads open for the reviewer to resolve unless asked otherwise, and update `designs/ROADMAP.md` if figures changed. Keep preview commands, `designs/rev/`, and `designs/ROADMAP.md` pointers out of the host project's `docs/`, `README.md`, or `AGENTS.md`.
