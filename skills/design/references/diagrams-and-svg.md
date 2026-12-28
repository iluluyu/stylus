# Structural Diagrams, Selectable Cards & SVG Panels

Build diagrams from **separate selectable DOM elements and per-edge `<svg>` arrows**, never one giant unsplit `<svg>` or a flattened raster image. The editor selects an `<svg>` as a single block, so splitting cards, arrows, and labels keeps every element clickable, draggable, and retypable.

## 1. Diagram Host & Paint Order

A diagram is the one layout that uses explicit pixel coordinates (because arrow endpoints derive from card boxes):

- Use ONE relative px host: `<div style="position: relative; width: Wpx; height: Hpx; background: #ffffff; color: #17212b; font-family: Arial, sans-serif">`.
- Place every element literally with `position: absolute; left: Xpx; top: Ypx` (whole px). Never generate draggable cards with `<sc-for>` or `{{hole}}` coordinates — a click would select every copy at once.
- Keep comfortable outer margins (typically `32–64 px` inside the root frame) and `48 px+` gaps between cards (`96 px+` when routing a return corridor or edge label).
- **Strict file order (= paint & click order):**
  1. Background bands / lanes (`<div>`, written first so they never steal clicks)
  2. Every `<svg>` arrow / connector
  3. Cards (`<div>` nodes)
  4. Titles, lane headers, and standalone arrow labels (`<div>`)

## 2. Selectable Cards & Decision Diamonds

- **Card:** `<div style="position: absolute; left: 64px; top: 136px; width: 168px; height: 68px; box-sizing: border-box; padding: 8px; display: flex; align-items: center; justify-content: center; text-align: center; background: #eef4fa; border: 1.5px solid #1A5FA0; border-radius: 6px; font-size: 16px; line-height: 20px"><span><b>Encoder</b><br><i>f</i><sub>θ</sub>(<i>x</i>)</span></div>`
- Always set `box-sizing: border-box` so outer `width`/`height` match arrow math.
- Wrap multi-line or inline-formatted labels in **ONE `<span>`** (never child `<div>`s); otherwise flex separates inline nodes and breaks spacing.
- Size cards generously for wrapped text (`~9 px`/char at `16 px`, `~24 px`/line + padding); enlarge the artboard rather than shrinking text below legibility.
- **Decision diamond:** A filled card (no border) with `clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%)` sized ~2× its label — never a rotated square.

## 3. Per-Segment Straight & Orthogonal `<svg>` Arrows

Use one `8 px`-thick `<svg>` per straight segment so each segment selects with end handles. Give each arrow its own `<defs><marker id="dc-arrow-head-filled-N">` (unique `N` per file) and set `fill` on both the marker `<path>` attribute and `style` (Safari compatibility).

Let `(x, y)` be the segment's **left** end (horizontal) or **top** end (vertical), `n` be its length (ending `1 px` short of the target card edge), and `h = 2 × stroke-width` (`4` for `stroke-width: 2`, or `0` when headless):

- **Horizontal (`width="n" height="8"`, `left: x; top: y - 4`):**
  - Pointing right: `d="M 0 4 L (n-h) 4"`
  - Pointing left: `d="M n 4 L h 4"` (starts `1 px` right of target card)
- **Vertical (`width="8" height="n"`, `left: x - 4; top: y`):**
  - Pointing down: `d="M 4 0 L 4 (n-h)"`
  - Pointing up: `d="M 4 n L 4 h"` (starts `1 px` below target card)

```html
<!-- Horizontal right arrow from (216, 170) to tip (263, 170): n=47, h=4 -->
<svg role="img" aria-label="From Encoder to Latent h" width="47" height="8" viewBox="0 0 47 8" preserveAspectRatio="none" style="position: absolute; left: 216px; top: 166px; width: 47px; height: 8px; overflow: visible; fill: none; stroke: #1A5FA0; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round"><defs><marker id="dc-arrow-head-filled-1" orient="auto" markerWidth="5" markerHeight="5" refX="2" refY="2" overflow="visible"><path d="M0 0 L4 2 L0 4 Z" fill="#1A5FA0" stroke="none" style="stroke: none; fill: #1A5FA0; fill: context-stroke"></path></marker></defs><path d="M 0 4 L 43 4" marker-end="url(#dc-arrow-head-filled-1)"></path></svg>
```

- **Orthogonal bends & branches:** Join separate headless horizontal/vertical segments precisely at corner coordinates and put `marker-end` + `role="img" aria-label="..."` on the final segment (set `aria-hidden="true"` on helper segments).
- **Edge labels:** Place a compact `<div>` (`font-size: 13px; line-height: 16px`, width just over text) ≥`8 px` clear of every arrow and card.
- **Curved arrows:** If a user curved an arrow in the editor (single quadratic `Q` path), preserve its quadratic geometry when editing.
- **Recomputing after moves:** Arrows do **not** auto-follow moved or resized cards — recompute every touching segment's `left`, `top`, `width`/`height`, `viewBox`, and `d` after any card edit.

## 4. Embedding `scifig` / Typst `.svg` Panels

- **Editable inline SVG sub-graphics:** Inline compact icons, glyphs, or structured `<svg viewBox="...">` sub-panels directly in `.dc.html` with unique `<defs>` IDs (never collide with `dc-arrow-head-filled-*`).
- **Intact quantitative plots from `scifig`:** Upload `.svg` output via `node <skill>/scripts/design.mjs upload <root> fig.svg` and place `<img src="/_blob/<id>" alt="..." style="position: absolute; ...">` (strip any `<style>`/animation/`foreignObject` if rejected). Overlay editable panel letters (`a`, `b`) and callouts as separate HTML elements on top.
