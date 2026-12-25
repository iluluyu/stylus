---
name: markdown-preview
description: Author and preview offline-first interactive visual knowledge canvases for Markdown, HTML, SVG, and Vue 3 explainers via MarkInk (KaTeX math, booktabs tables, Mermaid, Chart.js, callouts, bi-directional wiki links, Apple-minimal light & dark modes, non-reflow anchored zoom, visual lightbox, source editing, and persistent Git annotations with Agent replies).
license: MIT
metadata:
  author: iluluyu
  version: "0.5.0"
---

# Markdown Preview (powered by MarkInk)

`<skill>` is this skill's directory. The rendering and review engine runs in the standalone **MarkInk** CLI ([iluluyu/markink](https://github.com/iluluyu/markink), npm package `markink`, requires Node.js 22.18+; persistent reviews also require Git). Handle setup, launch, and verification yourself—do not ask the user to run CLI commands.

**Core purpose**: Make complex ideas effortless for humans to understand at a glance. Use **Markdown as the clean narrative skeleton**, and enrich it with **SVG diagrams, reactive Vue 3 / MDX widgets, sandboxed HTML demos, KaTeX math, callouts, and bi-directional linked notes**—keeping visuals calm, Apple-minimal, content-first (KISS), and legible in both light and dark modes.

## Launch & Export

1. **Ensure `markink` is available** (`command -v markink`). If missing, install globally via `npm install -g markink` (or run one-off with `npx -y markink ...`).
2. **Start detached live preview** or **build standalone offline HTML**:
   ```bash
   markink <file.md | file.html | image | dir>... --detach [--root <dir>] [--port <n>] [--theme auto|light|dark]
   markink build <file.md | file.html | image | dir>... -o <output.html> [--root <dir>] [--theme auto|light|dark]
   ```
   - Accepts `.md`, `.html`, image files (`.svg`/`.png`/`.jpg`/`.webp`/`.gif`), or directories; watches `.md`, referenced local images, embedded `.html` widgets, and local CSS/JS/SVG assets for live reload; auto-picks a free port if `4321` is occupied.
   - Pass `--root <dir>` when relative image, embed, or note links point above the input directory.
   - Prints `{ "url", "pid", "files", "root", "annotationsDir" }` as JSON. `markink build` reports `{ "out" }` (plus `"warnings"` if remote, missing, or dynamic ES-module assets could not be statically inlined).
   - **State directory (`annotationsDir`)**: defaults to `designs/rev/` (shared with `texink` via `designs/rev/history.git` and `designs/rev/index.json`).

## Authoring for Fast Human Comprehension

Read `<skill>/references/interactive-authoring.md` for copy-ready Vue, SVG, and HTML patterns. Follow two non-negotiable authoring rules:

1. **Honest models**: interactive controls exist to explain *causality*. Every curve, displayed number, step count, and reactive formula must come from the **same underlying calculation**; explicitly label toy/illustrative models so they are never mistaken for real experimental results.
2. **Trust boundary**: Vue SFC islands (isolated state, **not** a security sandbox), document-level Vue, raw HTML/SVG, and inline `html-live` fragments execute JavaScript inside the preview document. External `.html` embeds (`![[demo.html]]`), CLI `.html` pages, and `html-live sandbox` run inside opaque-origin `sandbox="allow-scripts"` iframes with `postMessage` auto-height. Only preview trusted Markdown.

### Syntax & Capabilities

- **Vue 3 / MDX (compiled offline via `@vue/compiler-sfc`, zero CDN)**:
  - **Expandable formula derivations (`<math-expand>` / ```` ```math-expand ````)**: keep complex formulas compact on the main canvas by default, and expand step-by-step derivations, symbol breakdowns, and "why" details on click or automatically when enlarged in the Lightbox. Use a zero-JS ```` ```math-expand ```` JSON fence in plain Markdown, or reactive `<math-expand :tex="..." :steps="..." :terms="..." />` inside `<script setup>` / ```` ```vue ````.
  - **Isolated SFC widgets (preferred default)**: ```` ```vue ```` fences (`<template>`, `<script setup>`, `<style scoped>`) mount as self-contained micro-apps and never alter `{{ }}` syntax in surrounding Markdown prose. (Use ```` ```vue code ```` for source listing.)
  - **Document-wide reactive prose**: add `<script setup>` or `vue: true` frontmatter to bind `{{ expr }}`, `v-model`, reactive SVG attributes, `<katex-math :tex="expr" display />`, and `<math-expand ... />`. Static `$...$` formulas and code blocks remain `v-pre`-protected.
- **SVG & HTML richness**:
  - Raw `<svg viewBox="...">` or ```` ```svg ```` fences render at prose width by default (prefer CSS variables like `var(--text-main)`, `var(--text-muted)`, `var(--accent)`, `var(--border-light)` so custom diagrams adapt cleanly to both light & dark modes).
  - Embed standalone `.html` demos via `![[demo.html|Caption]]` or `![Caption](./demo.html)` (sandboxed with intrinsic height auto-sync, `markink-theme` sync, and offline `srcdoc` bundling), or use ```` ```html-live ```` / ```` ```html-live sandbox ````.
- **Scannable structure, math & bi-directional notes**:
  - **Callouts**: `> [!SUMMARY]`, `> [!TIP]`, `> [!NOTE]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!QUESTION]`.
  - **Progressive disclosure**: `<details><summary>展开推导</summary>...</details>`.
  - **Math, tables, Mermaid & charts**: build-time KaTeX (`$...$`, `$$...$$`, `\begin{align}...\end{align}` — escape literal pipes `\|` in GFM tables); booktabs three-line tables; ```` ```mermaid ```` (auto-unclipped and live light/dark re-themed); ```` ```chart ```` (Chart.js JSON with adaptive theme colors).
  - **Bi-directional linked notes**: pass a directory or multiple `.md` files; `[[Note#Heading|Label]]` and relative `.md` links provide hover peek cards, collapsible sidebar relations (`双向`/`反链`/`出链`), and contextual footer backlinks.

## Canvas Reading, Theme, Copy & Editing

- **Adaptive Light & Dark Mode**: press `D` or click the top-right theme button / `···` menu (`自动 / 浅色 / 深色`) for calm Apple-minimal light & dark themes. Printing always uses clean light paper.
- **Non-reflow anchored canvas & lightbox**: prose and visuals share a centered reading column (use `.wide-block` only when extra width is needed). Zoom geometrically (`-`/`=`/`0`, pinch, `Space`+drag pan), or click expand / double-click any figure, formula, or interactive widget for the independent Top-Layer lightbox (`10%–800%`).
- **Smart Markdown copy & restrained editing**: **复制 MD** copies raw Markdown; normal `⌘/Ctrl+C` restores LaTeX `$...$` and `[[wiki-links]]`. Press `⌘/Ctrl+E` for split-screen source editing with revision-locked atomic saves.

## Keep Several Papers Open

For linked Markdown notes, pass the directory to `markink`. For mixed TeX + Markdown formats, launch via `texink`:

```bash
texink paper/main.tex notes/ report.md --detach
```

## Annotations & Agent Handoff

Reuse the launch inputs, `--root` and any `--annotations-dir` for annotations and replies. Locate default storage via the returned `annotationsDir`; `designs/rev` may belong to an ancestor of the source directory.

In live preview, select text → **批注**, choose **添加插入点**, or open **绘图** (**铅笔** `P`, **钢笔** `Shift+P`, **橡皮擦** `E`). Saves, replies, and deletions commit to per-document refs in `designs/rev/history.git` and update `designs/rev/index.json`.

```bash
markink review list [dir]
markink review annotations <inputs...> [--brief] [--status open|replied|resolved] [--since <ISO-time>]
markink review reply <inputs...> <annotation-id> 'Concise answer or edit summary.' [--resolve]
markink review resolve <inputs...> <annotation-id> ['Completion summary.']
markink review reopen <inputs...> <annotation-id>
```

- **Multi-turn threads & completion**: when the user sends a follow-up reply in the browser (`author: "user"`), the thread automatically returns to `status: "open"` so the next `markink review annotations --status open` surfaces it. Append `--resolve` to `markink review reply` (or run `markink review resolve ... 'Completion summary.'`) once the request is complete to record the completion content (`resolution`) and move the card into **已完成**.

- **Explanatory notes**: if a note asks *why*, explain the passage and include a short before/after example; edit source only when requested.
- **Batch edits**: pull `markink review annotations <inputs...> --brief --status open` first; read all target contexts and edit bottom-to-top to avoid line drift. When `location` is `null`, re-locate using stored `quote` and `original` section.
- **Drawing & insertion notes**: full `markink review annotations` includes Markdown snippet, normalized stroke coordinates + SVG (`tool: pencil|pen`), and `caret.before`/`caret.after` (rendered-block UTF-16 offset). Preserve Markdown structure when inserting figures.
- **Scope & hygiene**: confirm edit scope against the user's request, verify the updated preview, reply concisely, and keep preview commands, `designs/rev/`, and `designs/ROADMAP.md` pointers out of the host project's `docs/`, `README.md`, or `AGENTS.md`.
