# Multi-Panel Composition & Journal Specifications

## 1. Multi-Panel Composition (one figure = one source file)

### Plan on paper first (mm)
1. Pick figure width (double 183 / single 89 mm for Nature) and height (Nature ≤ 170 mm).
2. Sketch the grid: width and height per panel (mm), 3–5 mm gutters. Reading order a→b→c left→right, top→bottom.
3. Same-type panels get identical sizes and aligned axes; panels sharing a y range use `sharey=True` and drop inner y labels.
4. Schematics usually occupy panel **a** (full top row), with quantitative results below (Figure 1 = method + signature result).

### Case 1: Data plots only → one matplotlib Figure, one `.py`
```python
fig, axd = sf.mosaic("aab;cde", width="double", height=120,
                     gridspec_kw={"width_ratios": [1, 1, 1.2], "height_ratios": [1, 0.9]})
...
sf.panel_labels(fig, axd)       # aligns a/b/c: left per column, top per row
sf.save(fig, "figures/fig3")
```
Inside one Figure, constrained layout handles alignment, font sizes, and spacing — prefer this whenever all panels are plots.

### Case 2: Schematics only → one `.typ`
Define each diagram with `#let a = sf.diagram(..)`, then compose with ordinary Typst `#grid`:
```typ
#sf.panel("a", a)
#v(4pt)
#grid(columns: (1fr, 1fr), column-gutter: 4mm, sf.panel("b", b), sf.panel("c", c))
```
Build: `python <skill>/scripts/check.py figures/fig1.typ`.

### Case 3: Schematic + data plots → one `.py` holding the Typst layout
Draw matplotlib panels at their exact final cell size (saving `.svg`, `.pdf`, `.png`); embed the `.svg` panel into the
Typst layout string in the same `.py` and compile via `sf.typst_figure` (full example: `examples/fig1_overview.py`):
```python
fig, ax = sf.subplots(width=89, height=80)            # exact cell size in the composed figure
...                                                    # no sf.panel_labels: Typst labels every panel
panel_c = sf.save(fig, "figures/fig1_panel_c")["paths"]["svg"]

LAYOUT = r"""
#import "scifig.typ" as sf
#show: sf.setup.with(journal: "nature", width: "double")
#let method = sf.diagram( ... )
#sf.panel("a", method)
#v(5pt)
#grid(columns: (89mm, 89mm), column-gutter: 5mm,
  sf.panel("b", flowchart),
  sf.panel("c", image("panel_c.svg")),
)
"""
sf.typst_figure(LAYOUT, "figures/fig1", files={"panel_c.svg": panel_c})
```
- **API**: `sf.typst_figure(SOURCE, out, files={...})` stages `scifig.typ` + `files` next to the source, compiles SVG/PDF/PNG, unpacks embedded SVG panels into live `<g>` vector groups in the composite `.svg`, and runs geometry + PDF/SVG lint. `sf.compile_typst("fig1.typ", out=None, formats=("svg","pdf","png"), ppi=300, journal=None, strict=False)` compiles a `.typ` file from Python; `sf.library_source()` returns `scifig.typ` text.
- **Keep vector & never rescale**: `image("panel_c.svg")` preserves real TrueType text in the composite `.pdf`, while `scifig` automatically unpacks the embedded SVG into live vector `<g>` groups (with `<text>` intact and zero `<image>` tags) in the composite `.svg`. Draw every data panel at its final cell width (two cells in 183 mm with 5 mm gutter = 89 mm each) — never pass `image(..., width: ...)` to scale it.
- **One label set only**: either Typst `sf.panel` for every panel or matplotlib `sf.panel_labels`, never both.
- **Deliver standalone**: `python <skill>/scripts/bundle.py figures/fig1.py` embeds both Python scifig modules and `scifig.typ` into `figures/standalone/fig1.py`.

### Consistency checklist
- Same journal profile in Python (`sf.use`) and Typst (`sf.setup.with(journal: ...)`).
- One `method_colors` dict across all panels; Typst `accent` matches Python `ACCENT`.
- Identical units, axis-label wording, and tick magnitudes for shared quantities; 3–5 mm gutters (never inflate fonts/boxes to fill space).

---

## 2. Journal and Conference Specifications

`sf.use(name)` (Python), `sf.setup.with(journal: name)` (Typst), and `check.py --journal name` share this table.
**The Nature row was verified against official final-artwork guidelines (2026)**; confirm other venues' current author
guides before submission and keep `JOURNALS` in `scripts/scifig/style.py` and `journals` in `scripts/scifig.typ` in sync.

| Profile | Widths (mm) | Max height | Text size | Minimum | Panel labels |
|---|---|---|---|---|---|
| `nature` (Nature, Nat. Mach. Intell., Nat. Comput. Sci.…) | single 89 · 1.5-col 120/136 · double 183 | 170 (w/ legend; full page 247) | 5–7 pt | 5 pt | 8 pt bold lowercase a b c |
| `aps` (APS / REVTeX 4.2; aliases: `prl`, `pra`–`pre`, `prx`, `prresearch`, `rmp`) | single 86.0 (`3.375 in`) · 1.5-col 129.0 · double 178.0 (`7.0 in`) | 225 | 6.5–9 pt (body 7.5 pt) | 5.5 pt | 8 pt bold lowercase a b c / (a) |
| `science` (Science, Sci. Adv.) | 55 · 120 · 175 | ~220 | 6–8 pt | 5 pt | bold uppercase A B C |
| `cell` (Cell Press) | 85 · 114 · 174 | ~225 | 6–8 pt | 5 pt | bold uppercase |
| `pnas` | 87 · 114 · 178 | ~225 | 6–8 pt | 5 pt | bold uppercase |
| `ieee` (Transactions) | 88.9 (3.5 in) · 181 (7.16 in) | ~230 | 8–9 pt | 6 pt | lowercase or (a) |
| `neurips` (NeurIPS / ICLR, 1-col; alias: `iclr`) | 139.7 (`\textwidth` 5.5 in); half 67 | 200 | 8–9 pt | 6 pt | lowercase |
| `icml` | 82.6 (`\columnwidth`) · 171.5 (`\textwidth`) | 220 | 8–9 pt | 6 pt | lowercase |
| `cvpr` (CVPR / ICCV / ECCV, 2-col; aliases: `iccv`, `eccv`) | 82.6 · 174.6 | 220 | 8–9 pt | 6 pt | lowercase |

### Nature essentials
- Arial/Helvetica; text 5–7 pt; panel labels 8 pt bold, upright, lowercase; panels in alphabetical order with minimal white space.
- **Never outline or rasterize text** or line art; supply unflattened editable vector files (`.ai`/`.eps`/`.pdf`, or **plain SVG**, not Inkscape SVG; no JPEG/TIFF/PNG for main figures). Submit PDF for Typst-made figures (its SVG outlines glyphs).
- Embed fonts as TrueType (Type 42), never Type 3 (`pdf.fonttype=42` in matplotlib); RGB mode; no red–green pairs or rainbows; avoid colored text (contrast > 4.5); photos ≥ 300 dpi at print size.

### Conference papers & LaTeX inclusion
Body text is 10 pt, so `neurips`/`icml`/`cvpr` set figure text to 7–9 pt and match `\columnwidth`/`\textwidth`. Draw at
exact target width instead of relying on LaTeX scaling (`check.py fig.svg --pdf` converts external SVGs):
```latex
\begin{figure*}[t]
  \centering
  \includegraphics[width=\textwidth]{figures/fig2.pdf}   % file itself is \textwidth wide
  \caption{...}
\end{figure*}
```
