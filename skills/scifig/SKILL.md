---
name: scifig
description: "Specialized publication-grade scientific figure compiler (Nature / APS PRL-PRX / Science / NeurIPS) emitting exact journal-mm vector PDF, unpacked SVG, and PNG via Python (matplotlib) for quantitative data plots and Typst for schematics and multi-panel composition. Triggers: 科研绘图、论文数据图、实验结果图、方法示意图、算法流程图、多子图拼版、出版级矢量图, convergence curves, ablations, heatmaps, CD diagrams, flowcharts, Figure 1. Complements general-purpose sibling `design` (interactive visual design & infinite `.dc.html` canvas for UI, posters, freeform multi-board exploration, and collaborative sketching): use `scifig` for code-reproducible data plots and exact journal-mm vector schematics/compositions — its unpacked `.svg` outputs drop directly into `design`, `slides`, and `markdown-preview`."
license: MIT
compatibility: "Python 3.10+ (numpy, matplotlib >= 3.8, Pillow, pdfplumber); Typst >= 0.13 for schematics and multi-panel composition"
metadata:
  author: iluluyu
  version: "0.2.0"
---

# scifig — journal-grade vector figures (Python + Typst)

AI-made figures look amateur not because the model can't draw, but because it has too much freedom:
default styles, ad-hoc colors, and nobody looks at the result. This skill moves taste into the tools —
size, font sizes, line widths, palette, and labeling have opinionated defaults, every build runs a
lint, and a PNG preview is rendered so you can **actually look at it**.

**Fastest Path to Clean Visual:**
1. Copy the closest template from `examples/` (`fig_optimization.py`, `fig_benchmarks.py`, `fig_method.typ`, `fig_flowchart.typ`, `fig1_overview.py`).
2. Build at exact final print mm size (`sf.use("<journal>")` / `sf.setup.with(journal: ...)`).
3. Run the unified 1-command build & gate: `python3 <skill>/scripts/check.py <fig.{py,typ,svg,pdf}> --strict` (auto-resolves `.py` dependencies via `uv run` when `uv` is installed, emits `.svg`/`.pdf`/`.png`, and runs all lints).
4. Open the rendered PNG with Read, run the §4 Visual Self-Critique Checklist, fix **every** `ERROR`/`WARN` and visual flaw in the same turn, and re-verify until `--strict` passes clean.

Two languages, one design system (same palette, journal profiles, and rules):
- **Python / matplotlib** for anything with data — `sys.path.insert(0, "<skill>/scripts"); import scifig as sf`.
- **Typst** for schematics and composing panels — `#import "<skill>/scripts/scifig.typ" as sf` (built on `@preview/fletcher`, downloaded on first use).

`<skill>` below means the directory containing this file.

## 1. Before drawing: write a figure brief (30 seconds, do not skip)

Write this in your reply or as a comment at the top of the figure file:

```
Message:  one sentence the figure must convince the reader of (e.g. "at equal wall-clock time our loss is 10x lower")
Reader:   what does a reviewer see in 3 seconds? The most salient element must be evidence for the message
Charts:   chart type / schematic pattern per panel (python-plots.md / typst-schematics.md)
Size:     single 89 mm / double 183 mm (per target journal), height in mm; panel arrangement
Colors:   method -> color mapping (same METHODS order in every figure file); "ours" gets the accent
```

## 2. One figure = one source file (the deliverable)

- **Data figure** → one `.py` (data loading, plotting, `sf.save`). **Schematic** → one `.typ`. **Schematic + data
  panels** → one `.py` that draws data panels and holds the Typst layout compiled via `sf.typst_figure(...)`
  (see `examples/fig1_overview.py`). Never spread one figure across helper modules; nothing manual between running the file and getting the PDF.
- **Deliver standalone**: `python <skill>/scripts/bundle.py figures/fig1.py` (or `.typ`) writes
  `figures/standalone/fig1.py` (or `.typ`), embedding the scifig library so the single file runs anywhere without this skill. Hand over that standalone source plus its PDF / SVG / PNG.
- Keep the library itself modular under `scripts/scifig/`; only the deliverable is merged.

## 3. Routing: load at most ONE reference for standard figures

| Task | Tool | Read (1-task = 1-read) |
|---|---|---|
| Data / results plots (curves, bars, heatmaps, distributions…) | `scripts/scifig/` (Python) | `references/python-plots.md` (catalog + full API) |
| Method schematics, flowcharts, framework / algorithm diagrams | `scripts/scifig.typ` (Typst) | `references/typst-schematics.md` (design + full API + 8 patterns) |
| Multi-panel composition (Python/Typst/mixed) or journal specs | `sf.mosaic` / `sf.typst_figure` | `references/layout-and-journals.md` *(add only when needed)* |
| Custom palettes, CVD checks, or Illustrator/Inkscape/Figma editing | `scifig.palette` / `.svg`/`.pdf` | `references/color-and-postedit.md` *(add only when needed)* |
| General-purpose interactive visual design & infinite `.dc.html` canvas: UI, posters, freeform multi-board layout exploration, and collaborative sketching (`scifig` is the specialized scientific figure compiler; its unpacked `.svg` outputs drop directly into `design`, `slides`, and `markdown-preview`) | sibling skill `design` | its `SKILL.md` and `references/scientific-profile.md` |

Target look: glance at `examples/gallery/*.png` when unsure what "good" looks like.

## 4. Workflow (loop until clean)

1. **Build at final print size.** Python: `sf.use("nature")`, then `sf.subplots(width="single", height=60)` /
   `sf.mosaic("ab;cd", width="double", height=110)`. Typst: `#show: sf.setup.with(journal: "nature", width: "double")`.
   Figures are in mm, text and lines in pt. **Never rescale afterwards** — scaling changes every font size.
2. **Build + lint (unified 1-command, SVG-first).** Run `python3 <skill>/scripts/check.py <fig.{py,typ,svg,pdf}> --strict [--out DIR] [--cvd]`:
   - `.py` plots/mixed figures: executes the script (auto-delegating via `uv run` when system Python lacks `matplotlib`/`numpy`), records every `sf.save` / `sf.typst_figure` output, and gates on zero `ERROR`/`WARN`.
   - `.typ` schematics: compiles `.svg` (native vector with embedded sub-panel SVGs unpacked into live `<g>` groups) + `.pdf` + `.png` + geometry & PDF/SVG lint (zero Python deps required).
   - Mixed (`sf.typst_figure(..., files={"panel_c.svg": panel_c})`): keeps `.svg` pure unpacked vector `<g>` DOM and `.pdf` with real TrueType text.
   - Any external `.svg` / `.pdf`: runs print-size lint + sibling freshness check + optional `--cvd` preview.
3. **Look & Self-Critique.** Open the rendered PNG with Read (crop/zoom with PIL when needed). Lint catches mechanical faults (overlap, clipping, font size, lines through text, default colors); verify all 6 items before delivering:
   - **Message (Squint test)**: Thumbnail salient element = evidence for the 1-sentence brief (never a legend, grid, or baseline); "Ours" visually prominent (color + width/bold); 1 question per panel; readable without caption (units + direct method labels).
   - **Data honesty**: Multi-seed variability shown (median + IQR, mean + 95% CI, or raw points; `n` and band meaning in caption); bars start at 0 (no cropped ranges); fair x-axis budget (wall-clock/evals vs iterations); identical method→color and name across all panels.
   - **Layout & Typography**: Fonts within journal range (Nature 5–7 pt, panel labels 8 pt bold; no text < tick labels); zero overlaps (`text–text`, `text–data`, `legend–data`, `inset–data`); aligned axes/boxes (`sf.same-size`, balanced white space); 3–6 clean ticks (no `1e-3` offset); line hierarchy (data 1.0–1.6 pt > axes 0.6 pt > guides 0.4–0.6 pt).
   - **Color & Grayscale**: ≤ 6 hues (schematics ≤ 3 + grey); survives grayscale and `check.py --cvd`; near-black text (no colored text, contrast > 4.5); no `jet`/`rainbow`; low heatmap cells stay visible on white.
   - **Schematics**: Clear left→right or top→bottom flow; loops detour cleanly instead of cutting back; single focal point; 2–4 word box labels + paper math notation; uniform arrows, ≤ 1 edge crossing, zero edges through boxes/text.
   - **Deliverables & Anti-"AI Look"**: Fresh `.svg` (browser/`design`/`slides`/`markdown-preview`), `.pdf` (LaTeX/journal editable vector master), `.png` (inspection), standalone `bundle.py` source + caption draft; zero inside-plot titles, boxed legends over data, equal-saturation rainbows, gradients, shadows, oversized radii, emoji, or mixed fonts.
4. **Zero-Deferred-Issues ("当轮闭环，不留未处理项"):** Treat **both `ERROR` and `WARN`** (`overlap`, `clipped`, `text-on-data`, `line-through-text`, `edge-through`, `inset-on-data`, `width`, `default-colors`, `stale-deliverable`) as blocking — never hand off a figure with unresolved warnings or "to fix later" notes. Fix the source, re-run `check.py --strict` (or `sf.save(..., strict=True)` / `SCIFIG_STRICT=1`), **re-read the updated `.png`** after every fix, and confirm `.svg`, `.pdf`, `.png`, and standalone bundled source are all freshly regenerated in sync.
5. **Deliver** the fresh standalone source (`bundle.py`) plus `.svg`, `.pdf`, and `.png`, along with a caption draft stating `n` (seeds/repeats), band/error-bar definitions, and statistical tests.

## 5. Hard rules (and why)

- **Design at final size**: Nature text is 5–7 pt, panel labels 8 pt bold lowercase. Drawing large and shrinking breaks font sizing.
- **One color per method, everywhere**: `sf.method_colors(METHODS, highlight="Ours")` with identical `METHODS` order in every figure; Typst `accent` = Python `ACCENT`.
- **"Ours" is the only accent**; baselines get calm colors; ≤ 6 hues; don't encode with color what position already shows.
- **Direct labels beat legends** (`direct_labels`, `convergence(..., labels="direct")`): zero back-and-forth lookup.
- **No titles inside plots**: the message belongs in the caption; panels only get a/b/c labels (`sf.panel_labels` / `sf.panel`).
- **Show variability**: multi-seed results as median + IQR band or mean + 95% CI, never a lone line; state `n` in the caption.
- **Bars start at 0** (the tool refuses truncated bars); for small differences plot gain over baseline or a dot plot.
- **SVG-first across browser, `design`, `slides`, and `markdown-preview`:** always emit `.svg`, `.pdf`, and `.png` together (`sf.save` emits `<text>` + semantic `id`s; Typst `check.py` / `typst compile --format svg` emits native vector curves with embedded sub-panel SVGs unpacked into live `<g>` groups). Always pass `.svg` (never `.png`) into browser decks, Markdown canvases, or `design` artboards; use `.pdf` for LaTeX journal TeX compilation, and `.png` strictly for visual inspection.
- **Text stays text, graphics stay vector**: no `imshow` heatmaps (use `sf.heatmap`), never outline text; for Typst figures the PDF is the editable-text journal master while the SVG is the native browser vector.
- **Banned**: jet/rainbow colormaps, 3D bars, shadows, gradients, chart frames, heavy grids, default matplotlib colors.
- **Don't hand-pick colors or fonts**: use `palette` / `method_colors` / Typst `tone`; validate new colors with `palette_report`.

## 6. Minimal examples

```python
import sys; sys.path.insert(0, "<skill>/scripts")
import numpy as np, scifig as sf
sf.use("nature")                                        # nature|aps(prl/pra/prx)|science|cell|pnas|ieee|neurips|icml|cvpr
colors = sf.method_colors(["SGD", "Adam", "Ours"], highlight="Ours")
runs = {m: np.abs(np.random.randn(10, 200)).cumsum(1)[:, ::-1] / 100 for m in colors}   # (seeds, steps)
fig, ax = sf.subplots(width="single", height=58)
sf.convergence(ax, runs, colors=colors, highlight="Ours", band="iqr")
sf.save(fig, "figures/fig2")                            # read lint, then Read figures/fig2.png
```

```typ
// check.py and sf.compile_typst set --root automatically, so either a relative path
// like "../scripts/scifig.typ" or a local copy next to the figure works;
// bundle.py merges the import into a single standalone .typ deliverable.
#import "../scripts/scifig.typ" as sf
#show: sf.setup.with(journal: "nature", width: "double")
#sf.diagram(
  sf.node((0, 0), [Data $cal(D)$], shape: "cylinder", name: <x>),
  sf.node((1, 0), [Model $f_theta$], tone: "primary", name: <f>),
  sf.node((2, 0), [Our update], tone: "accent", emphasis: true, name: <u>),
  sf.chain((<x>, <f>, <u>)),
  sf.loop(<u>, <f>, tone: "accent", label: $t <- t+1$),
)
// python <skill>/scripts/check.py figures/fig1.typ   -> fig1.pdf / .svg / .png + lint
```

## 7. Environment

- **Python**: numpy, matplotlib (≥ 3.8), scipy (CD-diagram ranks only), Pillow (previews), pdfplumber (PDF lint).
- **Typst ≥ 0.13** (tested 0.15.1): `typst` CLI or `pip install typst`. `@preview/fletcher:0.5.8` downloads and caches on first compile. `check.py` / `sf.compile_typst` set `--root` automatically for imports outside the figure folder.
- **SVG → PNG/PDF** (non-Typst SVGs): `check.py` tries `rsvg-convert`, `cairosvg`, `librsvg`, Inkscape, Playwright, ImageMagick.
- **Fonts**: Arial/Helvetica first; on Linux, Liberation Sans / Arimo match Arial metrics. `check.py` passes `--input sf-font=...` to Typst.
- **Journals**: `sf.use("<journal>")` and `sf.setup.with(journal: "<journal>")` switch widths and type scales (`references/layout-and-journals.md`).
