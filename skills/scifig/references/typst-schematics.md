# Typst Schematics: Design Language, Full API & 8 Patterns (`scifig.typ`)

```typ
#import "scifig.typ" as sf                              // or "<skill>/scripts/scifig.typ" — keep `as sf`
#show: sf.setup.with(journal: "nature", width: "double")
```
Build: `python <skill>/scripts/check.py fig1.typ` → `fig1.pdf` (editable text) + `fig1.svg` (glyphs as outlines) +
`fig1.png` + geometry/PDF lint. Typst ≥ 0.13 (tested 0.15.1); `@preview/fletcher:0.5.8` downloads on first compile.
**Conventions**: lengths need units (`16pt`, `3mm`); grid is `(col, row)` with rows going down; items take labels
`name: <id>`, groups take string ids `"inner"`; build loops with spreads (`..ids.enumerate().map(...)`).

## 1. Principles, Tones, Text/Math & Spacing

- **Principles**: (1) **One mechanism per schematic** (≤ ~12 boxes; else split panels or zoom detail). (2) **Reading
  order = flow**: left→right (row 0, double col) or top→bottom (col 0, single col); feedback uses `sf.loop(..)`, never
  a diagonal against flow. (3) **Single focal point**: only our contribution gets `tone: "accent", emphasis: true`.
  (4) **Consistent shapes**: rounded rect = module/step, cylinder = data/storage, pill = start/end/simple op, diamond =
  decision, `sf.op` = operator (⊕ ⊗ σ), glyphs = tensors/matrices/curves. (5) **Exact paper math** (`[Model $f_theta$]`,
  edge `$g_t$`). (6) **G2 smooth corners** (iOS/Figma curvature-continuous; `radius` is visual — 2.5pt nodes, 4pt groups
  — enlarged 1.3× internally; don't inflate it; pills/circles stay true arcs). (7) **Grid alignment + `sf.same-size`**.
- **Tone semantics (≤ 3 hues + grey; identical to Python `PALETTES["scifig"]`)**:

| Tone | Color | Semantic Role |
|---|---|---|
| `neutral` / `data` | white fill, grey stroke | inputs, data, standard operations, context |
| `primary` / `model` | blue | existing standard components (model, optimizer backbone) |
| `accent` / `ours` | vermillion | **your contribution** and the signals / loops it produces |
| `secondary` | green | second component type (teacher, validation branch), only if needed |
| `loss` / `objective` | purple | objectives, losses, constraints |
| `warm` / `cool` | amber / sky | avoid unless more categories must be distinguished |

  Color helpers: `sf.palette`, `sf.accent`, `sf.ink`, `sf.muted`, `sf.faint`, `sf.tone(name)` → `(base, fill,
  fill-strong, soft, stroke, dark)`, `sf.mix`/`tint`/`shade`. Brand/custom colors: pass `tone: rgb("#...")` or sync
  `palette` in `scifig.typ` with `PALETTES` in `palette.py` (`sf.palette_report` first). **Text is always near-black**
  (no colored text; group labels use a leading color square); arrows default to dark grey (`tone: "accent"` only for
  new signals).
- **Text & Typst Math**: Nature defaults — box 7 pt, `sub:` 6 pt grey, group 6 pt bold, edge 6 pt grey (don't hand-size;
  lint rejects < 5 pt). Sentence case, 2–4 words, no periods (`\` breaks lines). Typst math: `$f_theta$`,
  `$hat(H)_t^(-1)$`, `$cal(D)_"train"$`, `$theta_(t+1) = theta_t - eta g_t$`, `$nabla cal(L)$`, `$t <- t+1$`,
  `$x in RR^d$`, `$U_r^top$`, `$cal(O)(d r)$`, `$dots$`, `$lambda I$`. Quote multi-letter subscripts (`_"train"`), wrap
  expressions (`_(t+1)`), separate variables with spaces (`d r`). Avoid vertical fractions (`1/2` shrinks to script
  size) — write `1\/2`. `math: "sans"` matches Python Arial mathtext; `"serif"` gives Computer Modern.
- **Spacing**: Default `spacing: (18pt, 24pt)` (col, row); labeled edges need 20–24pt col gaps; rows with loops/group
  labels need ≥ 24pt. Group pad 7–9pt, ≥ 10pt between groups; nested outer group = `neutral` + `dashed: true, fill: none`.
  Use grid cells for main flow, `sf.right-of`/`sf.below-of` only for compact floating detail rows.

## 2. Complete `scifig.typ` API

### Setup, Diagram & Positions
- **`#show: sf.setup.with(journal: "nature", width: "double", height: auto, margin: 3pt, math: "sans")`**:
  `journal` ∈ `nature`/`aps`(`prl`/`pra`–`pre`/`prx`/`prresearch`/`rmp`)/`science`/`cell`/`pnas`/`ieee`/`neurips`(`iclr`)/`icml`/`cvpr`(`iccv`/`eccv`); `width` = `"single"`/`"onehalf"`/`"double"`
  or length (`120mm`) or mm number; `height: auto` trims to content; transparent page, centered content.
- **`sf.diagram(..items, spacing: (18pt, 24pt), debug: false, lint: true)`**: accepts all `sf.*` items plus plain
  `fletcher.node`/`fletcher.edge`. `debug: 1..3` shows grid. Returns content.
- **Positions (`pos`)**: grid cell `(col, row)` (fractions like `(1.5, 0)` allowed; auto-aligns centers) OR floating
  relative `sf.right-of(<id>, gap: 24pt)` / `left-of` / `below-of(<id>, gap: 54pt, dx: -14pt)` / `above-of` (`gap` is
  edge-to-edge incl. glyph captions; `dx`/`dy` nudge, `dy > 0` down; target must be an `sf` item in the same diagram).

### Nodes, Operators & Sizing
| Call / Option | Values & Behavior |
|---|---|
| `sf.node(pos, label, ..)` | `label`: content/math; `sub`: 6pt grey sub-label; `name: <id>`; `emphasis: true` (thicker border, deeper fill, bold); `bold`, `dashed`; `width`, `height` (min 30×17pt), `pad-x`, `pad-y` (6pt); `text-align: center\|left`; overrides `fill`, `stroke`, `stroke-width`, `radius` (visual, default 2.5pt); `corner: "g2"\|"circular"`, `smoothing: 0.6` (`g2-scale` = 1.3×). |
| `shape:` | `"rect"` (G2 rounded), `"pill"`, `"circle"`, `"ellipse"`, `"diamond"`, `"cylinder"`, `"doc"`, `"io"`, `"hexagon"`, `"plain"` (no frame). |
| `sf.same-size((<a>, <b>), dim:)` | Equalizes sizes across nodes (`dim: "width" \| "height" \| "both"`); largest wins. |
| `sf.op(pos, symbol:, d: 10pt, tone:, name:)` | Small operator circle; `symbol: "+" \| "x" \| "." \| [σ] \| $dot.o$`. |

### Glyphs (`label:` hangs below without shifting the glyph off its row axis; `seed` fixes randomness)
| Function | Main Options | Use |
|---|---|---|
| `sf.matrix(pos, ..)` | `rows` `cols` `cell: 4.2pt` `values` (2D 0–1; <0 empty) `pattern`: `"random"` `"lowrank"` `"diag"` `"band"` `"sparse"` `"causal"` `"attention"`; `seed` `tone` | weights, Hessians, attention, covariance |
| `sf.vector(pos, ..)` | `n` `orient: "v"\|"h"` `values` `cell` `tone` | embeddings, parameters, gradients |
| `sf.tensor(pos, ..)` | `depth` `sw` `sh` `dx` `dy` `tone` | feature maps, batches, history stacks |
| `sf.plot(pos, ..)` | `series`: arrays or `"decay"` `"noisy"` `"rise"` `"sine"` `"bell"` `"step"`; `tones` `width` `height` | schematic curves (**not** real data) |
| `sf.graph(pos, ..)` | `n` or `points` (0–1) `edges` `highlight` (indices) `r` | graph structure, topology |
| `sf.mlp(pos, ..)` | `layers: (3, 4, 4, 2)` `width` `height` | fully connected network |
| `sf.placeholder(pos, ..)` | `width` `height` `body` | photo / screenshot placeholder |

### Edges, Loops, Groups, Annotations & Canvas Helpers
| Function | Key Options & Notes |
|---|---|
| `sf.edge(from, to, ..)` | Endpoints: `<id>`, `(c, r)`, or multi-vertex orthogonal route `sf.edge(<c>, (1, 5), (1, 1), <s>)`. Positional content = label (6pt grey); `label-pos: 0.3` or `(seg, 50%)`; `label-side: left\|right\|center`; `style: "solid"\|"dashed"\|"dotted"`; `tone`/`color`/`width` (0.75pt; `emphasis: true` = 1.1pt); `head`/`tail`: `"arrow"` `"open"` `"dot"` `"bar"` `"none"` or fletcher marks (`"<->"` `"-|>"`); fletcher `bend`/`corner`/`shift`. `sf.chain((<a>, <b>, <c>))` chains consecutive arrows. |
| `sf.loop(from, to, ..)` | `side: "below"\|"above"`, `depth: auto` (clears tallest spanned item + caption), `clearance: 9pt`, plus edge options. Enclosed by groups automatically. Convention: solid = flow, dashed = optional/indirect, accent = new signal. |
| `sf.group(id, members, ..)` | Tinted container behind `<id>`s or nested group string ids. `label:`, `tone:`, `dashed:`, `fill:` (`white` + `dashed: true` for zoom boxes), `pad: 7pt`, `pad-x:`, `radius: 4pt`, `label-pos: "top-left"\|"top-right"\|"top-center"\|"bottom-left"\|"bottom-right"`, `label-dot: false` to hide color square. |
| `sf.badge(target, n, ..)` | Numbered step dot (matches Algorithm 1); `corner: "top-left"`, `tone:`. |
| `sf.zoom(source, detail, pad: 2.5pt)` | Dashed outline around `source` + two dashed lines to `detail` (item or group id). |
| `sf.brace(members, label:, ..)` | Curly brace; `side: "bottom"\|"top"\|"left"\|"right"`, `offset: 4pt`, `depth: 4.5pt`. |
| `sf.note(target, body, ..)` | Leader line + italic grey note; `side: "left"`, `dist: 12pt`, `italic: true`. |
| Outside canvas | `sf.legend(items, gap: 10pt)` (`(tone:, label:, kind: "box"\|"line"\|"dashed"\|"arrow")`); `sf.panel("a", body, align: center)`; `sf.panels(..cells, columns: 2, gutter: 3mm, labels: auto)`; `sf.panel-label("a")`. Compose panels with `#grid(...)` (`layout-and-journals.md`). |
| Standalone delivery | `python <skill>/scripts/bundle.py fig1.typ` → `standalone/fig1.typ` (inlines `scifig.typ`, strips `sf.` prefix). |

## 3. Eight Copy-Ready Composition Patterns

### A. Horizontal Pipeline
```typ
#sf.diagram(
  sf.node((0, 0), [Input $x$], name: <in>),
  sf.node((1, 0), [Encoder], sub: $h = E(x)$, tone: "primary", name: <enc>),
  sf.node((2, 0), [Our module], sub: [key idea in 3 words], tone: "accent", emphasis: true, name: <core>),
  sf.node((3, 0), [Decoder], tone: "primary", name: <dec>),
  sf.node((4, 0), [Output $hat(y)$], name: <out>),
  sf.chain((<in>, <enc>, <core>, <dec>, <out>)),
  sf.same-size((<enc>, <core>, <dec>), dim: "height"),
  sf.group("train", (<enc>, <core>, <dec>), label: [Trained end-to-end], tone: "primary"),
)
```

### B. Overview + Zoomed Detail (signature method figure; full: `examples/fig_method.typ`)
```typ
#sf.diagram(
  spacing: (20pt, 24pt),
  sf.node((0, 0), [Input $x$], name: <in>),
  sf.node((1, 0), [Our module], tone: "accent", emphasis: true, name: <core>),
  sf.node((2, 0), [Output $hat(y)$], name: <out>),
  sf.chain((<in>, <core>, <out>)),
  sf.matrix(sf.below-of(<core>, gap: 40pt, dx: -22pt), rows: 6, cols: 6, pattern: "lowrank", tone: "accent",
    label: $A$, name: <m1>),
  sf.op(sf.right-of(<m1>, gap: 14pt), symbol: "x", name: <mul>),
  sf.vector(sf.right-of(<mul>, gap: 14pt), n: 6, tone: "accent", label: $v$, name: <v1>),
  sf.chain((<m1>, <mul>, <v1>)),
  sf.group("detail", (<m1>, <mul>, <v1>), label: [Inside our module], tone: "accent", dashed: true, fill: white),
  sf.zoom(<core>, "detail"),
)
```
Place detail group directly below the magnified node, no wider than the main row; keep zoom lines off text (`label-pos`/`label-side`).

### C. Iterative Optimization Loop
```typ
#sf.diagram(
  sf.node((0, 0), [Model $f_theta$], tone: "primary", name: <model>),
  sf.node((1, 0), [Loss], tone: "loss", name: <loss>),
  sf.node((2, 0), [Gradient $g_t$], name: <grad>),
  sf.node((3, 0), [Our update], tone: "accent", emphasis: true, name: <update>),
  sf.chain((<model>, <loss>, <grad>, <update>)),
  sf.loop(<update>, <model>, tone: "accent", label: $t <- t+1$),
  ..(<model>, <loss>, <grad>, <update>).enumerate().map(((i, n)) => sf.badge(n, i + 1)),
  sf.group("loop", (<model>, <loss>, <grad>, <update>), label: [Repeat K times], tone: "primary"),
)
```

### D. Prior Work vs Ours (two-row shared-column diff)
```typ
#sf.diagram(
  spacing: (16pt, 18pt),
  sf.node((0, 0), [*Standard*], shape: "plain", name: <h1>),
  sf.node((1, 0), [Gradient], name: <a1>),
  sf.node((3, 0), [Step], name: <a3>),
  sf.node((0, 1), [*Ours*], shape: "plain", name: <h2>),
  sf.node((1, 1), [Gradient], name: <b1>),
  sf.node((2, 1), [Curvature sketch], tone: "accent", emphasis: true, name: <b2>),
  sf.node((3, 1), [Step], name: <b3>),
  sf.edge(<a1>, <a3>),
  sf.chain((<b1>, <b2>, <b3>)),
)
```

### E. State Evolution ($t = 0, 1, 2 \dots$)
```typ
#sf.diagram(
  spacing: (26pt, 20pt),
  ..("random", "band", "diag").enumerate().map(((i, p)) => sf.matrix((i, 0), rows: 6, cols: 6, pattern: p,
    label: [$t = #i$], name: label("s" + str(i)))),
  sf.edge(<s0>, <s1>, [update]),
  sf.edge(<s1>, <s2>, [update]),
)
```

### F. Bilevel / Nested Loops (inner below, outer above — zero crossings)
```typ
#sf.diagram(
  spacing: (22pt, 24pt),
  sf.node((0, 0), [Model $theta$], tone: "primary", name: <m>),
  sf.node((1, 0), [Train loss], tone: "loss", name: <l>),
  sf.node((2, 0), [Inner step], tone: "primary", name: <u>),
  sf.node((3, 0), [Val. loss], tone: "loss", name: <val>),
  sf.node((4, 0), [Hyper-step $lambda$], tone: "accent", emphasis: true, name: <meta>),
  sf.chain((<m>, <l>, <u>, <val>, <meta>)),
  sf.loop(<u>, <m>, tone: "primary"),
  sf.loop(<meta>, <m>, side: "above", tone: "accent", label: [hyper-gradient]),
  sf.group("inner", (<m>, <l>, <u>), label: [Inner loop (K steps)], tone: "primary", label-pos: "top-right"),
  sf.group("outer", ("inner", <val>, <meta>), label: [Outer loop], dashed: true, fill: none, pad: 10pt,
    label-pos: "bottom-left"),
)
```
Keep group labels out of loop paths (inner `top-right`, outer `bottom-left`); loops clear label bands automatically.

### G. Network Architecture (`sf.tensor` + skip connections)
```typ
#sf.diagram(
  spacing: (18pt, 20pt),
  sf.tensor((0, 0), depth: 2, sw: 10pt, sh: 30pt, tone: "neutral", label: [input], name: <x>),
  sf.tensor((1, 0), depth: 4, sw: 8pt, sh: 22pt, label: [conv], name: <c1>),
  sf.tensor((2, 0), depth: 6, sw: 6pt, sh: 14pt, tone: "accent", label: [ours], name: <c2>),
  sf.op((3, 0), symbol: "+", name: <add>),
  sf.node((4, 0), [Head], tone: "primary", name: <head>),
  sf.chain((<x>, <c1>, <c2>, <add>, <head>)),
  sf.loop(<c1>, <add>, side: "above", label: [skip]),
)
```

### H. Algorithm Flowchart (single column, vertical; full: `examples/fig_flowchart.typ`)
```typ
#sf.diagram(
  spacing: (14pt, 13pt),
  sf.node((0, 0), [Start], shape: "pill", name: <s>),
  sf.node((0, 1), [Sample $B_t$], tone: "primary", name: <b>),
  sf.node((0, 2), [Our step], tone: "accent", emphasis: true, name: <k>),
  sf.node((0, 3), [Converged?], shape: "diamond", name: <c>),
  sf.node((0, 4), [Return $theta_T$], shape: "pill", name: <e>),
  sf.chain((<s>, <b>, <k>, <c>)),
  sf.edge(<c>, <e>, [yes], label-side: left),
  sf.edge(<c>, (1, 3), (1, 1), <b>, [no], label-pos: (1, 50%), label-side: left),
)
```

## 4. Geometry & PDF Lint Fixes + Schematic Don'ts

`check.py` / `sf.compile_typst` run **geometry lint** (`sf.diagram` coordinates) and **PDF lint** (actual rendered PDF: `width`, `height`, `font-min`, `font-max`, `font`, `clipped`, `text-overlap`, `line-through-text`, `contrast`, `too-many-hues`, `raster`):

| Lint | Meaning | Fix |
|---|---|---|
| `overlap` (geometry) | two items (with captions) overlap | larger `spacing`/`gap`, or another cell |
| `group-intrusion` | non-member inside a group box | increase distance or add as member |
| `group-overlap` | two unrelated groups overlap | more spacing or nest them |
| `edge-through` | edge crosses an unrelated item | `sf.loop`, orthogonal waypoints in empty col, `corner:`/`bend:`, or rearrange |
| `edge-short` | items too close for a visible arrow | increase col/row gap |
| `crossings` (INFO) | edges cross | reorder cells; ≥ 2 crossings → rethink layout |
| `line-through-text` (PDF) | edge/zoom/brace runs through text | adjust `label-pos`/`label-side` or move items |
| `text-overlap` (PDF) | text glyphs collide | more spacing; shorter labels |
| `clipped` / `width` (PDF) | overflows column width | smaller gaps/boxes, two rows, or `width: "double"` |
| `font-min` (PDF) | text below journal minimum | don't shrink text; avoid vertical fractions |
| `too-many-hues` | > 3 hues + grey | merge semantic roles |

**Don'ts**: clip-art, emoji, 3D blocks, shadows, gradients, rainbows, per-box colors; sentences inside boxes or inconsistent terminology; mixed arrowheads/widths (use `head:`/`tail:`); color-only distinctions; inflating fonts/boxes to "fill" white space (89×50 mm is fine); raw absolute coordinates instead of grid + relative placement. Always inspect the PNG after lint passes.
