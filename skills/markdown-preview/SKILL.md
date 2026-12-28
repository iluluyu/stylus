---
name: markdown-preview
description: Author and preview offline-first interactive Markdown canvases (Vue 3, expandable math derivations, theme-aware SVG, sandboxed HTML, KaTeX, booktabs tables, bi-directional links, and Git-backed multi-turn Agent review) via MarkInk. Use for Markdown 可视化预览、交互式图解、公式逐步展开、离线单文件 HTML、Markdown 批注审阅.
license: MIT
compatibility: Requires Node.js 22.18+ and markink CLI (Git for persistent reviews)
metadata:
  author: iluluyu
  version: "0.6.0"
---

# Markdown Preview (powered by MarkInk)

**Show Fast, Keep It Light (KISS)**: Turn dense ideas into calm, scannable visual canvases immediately—do not interrogate the user before drafting. Pick the lightest primitive that makes the idea click, launch `markink <target> --detach`, verify the returned URL, and leave the server running (stop via `kill <pid>` only when asked).

## Launch, Export & Multi-Document Desk

Handle setup, launch, and verification yourself (`command -v markink`; if missing, install via `npm install -g markink` or run `npx -y markink ...`):

```bash
markink <file.md | file.html | image | dir>... --detach [--root <dir>] [--port <n>] [--theme auto|light|dark] [--annotations-dir <dir>]
markink build <file.md | file.html | image | dir>... -o <output.html> [--root <dir>] [--theme auto|light|dark]
```

- Returns `{ "url", "pid", "files", "root", "annotationsDir" }` (`build` returns `{ "out", "warnings" }`). Pass `--root <dir>` when relative links point above the input directory; `--state-dir <dir>` is an alias for `--annotations-dir`.
- Supports adaptive Apple-minimal light/dark mode (`D`), anchored canvas zoom (`-`/`=`/`0`), Top-Layer Lightbox, smart LaTeX/wiki copy, and split-screen editing (`⌘/Ctrl+E`).
- For linked Markdown notes, pass the directory. For mixed TeX + Markdown sessions in one tab, launch via `texink paper/main.tex notes/ --detach`.

## Choosing the Lightest Visual Primitive

| Goal | Primitive |
|---|---|
| Takeaways, comparisons & progressive notes | `> [!SUMMARY\|TIP\|NOTE\|IMPORTANT\|WARNING\|QUESTION]`, booktabs 3-line tables (escape `\|` in KaTeX), `<details>` |
| Compact formula with step-by-step derivation | Zero-JS ```` ```math-expand ```` JSON fence or reactive `<math-expand :tex="..." :steps="..." :terms="..." />` |
| Conceptual architecture or flow | Theme-aware ```` ```svg ```` / `<svg viewBox>` using `var(--text-main)`, `var(--accent)`, `var(--border-strong)` (or ```` ```mermaid ```` / ```` ```chart ````) |
| Local interactive explainer (default) | Isolated ```` ```vue ```` SFC island (`<template>`, `<script setup>`, `<style scoped>`); keeps prose `{{ }}` untouched (use ```` ```vue code ```` for source listing) |
| Document-wide linked prose, math & SVG | Top-level `<script setup>` (or `vue: true` frontmatter) binding `{{ expr }}`, SVG attrs, `<katex-math>`, and `<math-expand>` |
| Heavy Canvas/WebGL or untrusted demo | Sandboxed `![[demo.html\|Caption]]` embed (opaque-origin `sandbox="allow-scripts"`, auto-height, offline `srcdoc` export) or ```` ```html-live sandbox ```` |
| Cross-referenced notes & hover peek cards | Bi-directional `[[Note#Heading\|Label]]` and relative `.md` links (sidebar relations + contextual footer backlinks) |

**Honest single-calculation models**: Every curve, metric, step count, and reactive formula must come from one shared calculation, with toy/illustrative models explicitly labeled so they are never mistaken for benchmark data. **Trust boundary**: Vue SFC islands, document `<script setup>`, and raw HTML/SVG execute inside the preview document (use only for trusted notes), whereas external `![[demo.html]]` embeds and `html-live sandbox` run inside opaque-origin `sandbox="allow-scripts"` iframes.

See [references/interactive-authoring.md](references/interactive-authoring.md) for copy-ready patterns and [examples/showcase.md](examples/showcase.md) for a complete runnable reference.

## Unified Human-Agent Review Loop

MarkInk and TeXInk share `designs/rev/history.git`, `designs/rev/index.json` (`openCount`, `repliedCount`, `resolvedCount`, `totalCount`), and a symmetric 3-state lifecycle: **`open` (待办) → `replied` (已回复 / 待确认) → `resolved` (已完成)**, with live SSE push to open browser tabs.

First check `markink review list` and `designs/ROADMAP.md` (for linked `design` canvases). Reuse the launch inputs, `--root`, and `--annotations-dir` / `--state-dir` on every command:

```bash
markink review list [dir]
markink review annotations <inputs...> --brief --status open [--since <ISO>]
markink review annotation <inputs...> <id> [--context <n>] [--full]
markink review source <file.md> <start:end>
markink review reply <inputs...> <id> 'Concise summary or answer.' [--resolve]
markink review resolve <inputs...> <id> ['Completion summary.']
markink review reopen <inputs...> <id>
```

1. **Pull compact, inspect selectively**: Start with `review annotations ... --brief --status open`, then fetch only needed threads via `review annotation <inputs...> <id>` (use `--full` for drawing strokes `tool: pencil|pen` or `caret.before`/`caret.after` insertion points) or `review source <file.md> <start:end>`.
2. **Triage explanatory vs edit notes**:
   - **Explanatory *"why?"* note**: Reply in thread with a clear explanation (and optional candidate rewrite). Status moves to `replied` (pushed live via SSE and excluded from the next `--status open` pull); do **not** edit source prose unless asked.
   - **Edit request**: Read all target lines first and batch-edit **bottom-to-top** to avoid line drift (if `location` is `null`, re-locate via saved `quote`/`original`). Update linked figures and `designs/ROADMAP.md` if needed, verify the live preview, then reply concisely.
3. **Reply & lifecycle hygiene**: Wrap LaTeX (`$...$`, `\cmd`) in single quotes in bash. Leave completed replies as `replied` for human confirmation unless the user asked for direct `--resolve`; any human follow-up reply in the browser (`author: "user"`) automatically reopens the thread to `open`. Never add preview commands, `designs/rev/`, or `designs/ROADMAP.md` references to the host project's `README.md`, `docs/`, or `AGENTS.md`.
