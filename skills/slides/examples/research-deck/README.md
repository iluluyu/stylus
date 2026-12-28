# Academic & Bilingual Research Deck — 稀疏路由解码器进展汇报

Open with `node ../../scripts/slides.mjs open . --json` from this directory, or pass this folder's path from elsewhere. Files under `project/` are the native editable Open Artifacts Slides deck (`deck.json` v5, `deck.css`, and `slides/*.html`).

## What this example demonstrates

- **100% offline CJK + Latin typography:** Uses Slides' built-in platform CJK fallback stack (`'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans CJK SC', Arial, sans-serif`) with `font-weight: 600` headings, `lang="zh-CN"`, and zero external network dependencies.
- **Structured editable pipeline (`pipeline.html`):** Uses `<div data-group data-diagram="steps">` with `data-item` bindings and native `<x-connector>` arrows alongside a `<span data-words="math">` routing equation (MathML in editor, native OMML in `.pptx` export).
- **Native editable chart + data honesty (`benchmark.html`):** Pairs an editable `<x-chart>` (exported with a real PowerPoint workbook) and a concise summary card, visibly labeled `示意数据 / ILLUSTRATIVE VALUES ONLY` so synthetic template values are never mistaken for measured results.
- **Speaker notes (`<aside>`):** Every slide carries concise presenter notes for Presenter View, PDF notes export, and PowerPoint notes panes.
