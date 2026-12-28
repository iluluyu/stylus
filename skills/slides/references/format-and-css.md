# Slide Format, Shared CSS, Tables, Math & Motion

Read this reference when authoring `project/deck.css`, revising legacy inline decks, writing merged tables (`<table data-cells>`), adding UnicodeMath equations (`<span data-words="math">`), or configuring speaker notes, fragments, and animations.

## 1. Source Decks (`v: 5`) vs. Inline Decks (`v: 4`)

- **New decks are always source decks (`v: 5`):** `project/deck.json` declares `"v": 5`, `"lists": "css"`, and `"format": {"v": 1, "shared": ["project/deck.css"]}`, and every slide uses semantic classes styled in `project/deck.css`. Write `project/deck.css` together with `project/deck.json`; writing `format` without `project/deck.css` causes `check` errors.
- **Legacy inline decks (`v: 4`, no `format`):** If an existing deck already has slide files and no `format` key, keep it inline — write inline `style="..."` only (`px` lengths, no classes, no `var()`, no `<style>`). **Never add `format` or `lists` to an existing inline deck**, as doing so changes how existing slides render.
- **Flat slides (`<section data-flat …>`):** When a human edits a slide in a way the CSS cascade cannot round-trip (or inserts a brand-new slide in the editor), the editor saves it with `data-flat` and inline styles. Leave `data-flat` intact and edit it using inline styles unless asked to migrate it back to `project/deck.css` classes.

## 2. `project/deck.css` Cascade, Units & Dropped CSS Traps

Source slides evaluate `project/deck.css` (plus an optional per-slide `<style>` ≤ 64 KB) using browser cascade rules, then compile resolved values into the slide subset.

- **Supported selectors:** Type, `.class`, `#id`, `*`, combinators (` `, `>`, `+`, `~`), `:first-child`, `:last-child`, `:nth-child()`, `:nth-of-type()`, `:only-child`, `:not()`, `:root`, `:empty`, `::before`, `::after`, and `li::marker` (`color` only).
- **Avoid dropped at-rules & selectors:** `@import`, `@supports`, `@container`, `@layer`, `@scope`, attribute selectors (`[attr]`), `:is()`, `:where()`, `:has()`, `:hover`, `::first-line`, and CSS nesting are dropped with warnings. `@font-face` is skipped quietly (declare fonts in `deck.json` `faces` instead).
- **Units & functions:** `var(--token, fallback)`, `px`, `em`, `rem`, `vw`/`vh` (of the slide), `pt`, `cm`/`mm`/`in`, and `calc()`/`min()`/`max()`/`clamp()` resolve to `px`. Keep `%` where supported (`width`, `height`, pinned offsets, `border-radius`, `clip-path: polygon(...)`). Always write `px` directly for font sizes (`px = pt × 2`) because CSS `pt` resolves at `4/3 px`, one-third too small for 960pt-wide slides.
- **Specificity trap:** `.card p` outranks `.num`; scope overrides as `.card .num` or give body text its own class. Put editable copy in real HTML elements, not `::before`/`::after` `content` (generated text cannot be retyped on stage).
- **Caps to respect:** `font-size` 2–1000 px (keep ≥ 24 px), `border` ≤ 16 px (≤ 32 px on `<img>`), `border-radius` ≤ 2048 px uniform / ≤ 256 px per corner, `gap` ≤ 512 px, `padding` ≤ 1920 px, `margin` ±1920 px, ≤ 24 grid tracks, 2–8 gradient stops, ≤ 8 shadow layers.

| Dropped CSS | Use Instead |
|---|---|
| `z-index`, `order` | HTML source order (later elements paint on top; place full-bleed backdrops first) |
| `float`, `columns`, `display: table` / `inline-block` | `display: flex` or `display: grid` |
| `grid-template-areas`, `minmax()`, `auto-fill`, named lines | Explicit `px` / `fr` / `auto` / `repeat(N, …)` tracks + `grid-column: span N` |
| `position: fixed` / `sticky` | `position: absolute` (pinned to `<section>` or a `position: relative` `<div>`) |
| `width: fit-content` | `align-self: start` inside a flex column |
| `outline` | `border: 2px solid #…` (the style keyword `solid`/`dashed`/`dotted`/`double` is required) |
| `background: url(...)`, `background-size`, `conic-gradient` | `<img src="/_blob/<id>">` (`url()` background works only with `background-clip: text`) |
| `clip-path: inset()/circle()/ellipse()`, `mask` | `border-radius` or `clip-path: polygon(...)` (px, `%`, `calc(N% ± Npx)`) or `<svg>` |
| `filter: drop-shadow()` | `box-shadow` |
| `hyphens`, `word-break`, `text-overflow`, `-webkit-line-clamp` | Size containers to the longest word or split content across slides |
| `transform` out of order or 3D | `translate(...) rotate(...) scale(...) skew(...)` in that exact order, 2D only |

## 3. `<section>` Attributes, Text & Lists

- **`<section>` attributes:**
  - `id="<id>"` must match the filename (`project/slides/<id>.html`).
  - `data-transition="fade|push|magic"` controls how this slide transitions out (`magic` animates matching pinned element `id`s across consecutive slides). Optional `data-transition-style="<look> <dir> <ms>"` selects directional/iris variants.
  - `data-advance="<seconds>"` and `data-loop` control timed auto-advance playback; `hidden` (or `data-deck-skip`) omits a slide from Present mode and exports while keeping its file.
  - `lang="zh-CN"` / `lang="en"` sets slide language; `dir="rtl"` switches layout and column reading order for Arabic/Hebrew/Persian/Urdu.
- **Text & inline markup:** Use `<h1>`, `<h2>`, `<h3>`, `<p>`, `<ul>`, `<ol>`, `<li>` (prefer `<h3>` or `<p>` over `<h4>`–`<h6>`). Inline formatting supports `<b>`, `<i>`, `<u>`, `<sup>`, `<sub>`, `<br>`, `<a href="https://…|mailto:…">`, and `<span style="color:…">`. Whole-element links use `data-href` (HTTP(S), `mailto:`, `#<slideId>`, `next`, `previous`, `first`, `last`).
- **Lists:** Set `list-style-type` and `list-style-position` on `<ul>`/`<ol>` and color bullets via `li::marker { color: #… }` in `project/deck.css`. Keep sibling `<li>` typography and vertical margins consistent so the editor round-trips the whole list cleanly.
- **Overflow & fitting:** `data-fit="shrink|none|grow"` controls text box behavior (`shrink` default scales text down to 60% before clipping; `none` overflows; `grow` resists flex shrinking). Always give pinned text an explicit `width`.

## 4. Tables & Merged Cells (`<table data-cells>`)

- **Standard `<table>`:** Use `<tr>` of `<th>` (header row) and `<td>` cells (up to 100 rows × 64 cols, ≤ 4,000 cells/slide). Set column widths on first-row cells, base font/size on `<table>`, and never set `padding: … 0` on ruled cells (triggers a layout lint). Estimate row height as `~2.1 × font-size` per wrapped line; tables ignore explicit `height`.
- **Merged & custom-bordered `<table data-cells>`:** Add `data-cells` when you need `colspan`, `rowspan`, `<col style="width:…">`, `<tr height="…">`, per-cell borders (`border-top`/`border-bottom`/etc.), per-cell `vertical-align`, `padding`, `font-size`, `line-height`, hanging `text-indent`, or per-cell `list-style-type`. Tables with `data-cells` omit default hairlines so your cell borders govern:

```html
<table data-cells class="metrics-table">
  <colgroup>
    <col style="width: 420px"><col style="width: 320px"><col style="width: 320px">
  </colgroup>
  <tr><th rowspan="2">Method</th><th colspan="2">Latency (ms)</th></tr>
  <tr><th>p50</th><th>p95</th></tr>
  <tr><td>Baseline</td><td>14.2</td><td>38.6</td></tr>
</table>
```

## 5. Equations (`<span data-words="math">`)

Write mathematical expressions inline or in a formula card using UnicodeMath inside `<span data-words="math">`:

```html
<p class="eq-line">Objective: <span data-words="math">L(θ) = 1/N ∑_(i=1)^N ‖y_i - f_θ(x_i)‖^2 + λ‖θ‖_2^2</span></p>
```

- Renders as crisp MathML in the Slides editor and offline HTML export, and converts into **native editable OMML equations** in PowerPoint (`.pptx`) export.
- Preserve any existing `<span data-words>` spans (custom inline styling or math) when revising slides.

## 6. Speaker Notes (`<aside>`)

Place at most one `<aside>` as the **last child** of `<section>` (≤ 4,000 characters). Supports plain paragraphs, `**bold**`, `*italic*` (or `<b>`/`<i>`), `<br>`, and up to four levels of bulleted/numbered lists. Notes take zero slide space and export to Presenter View, PDF notes pages, and PowerPoint notes panes. Remove `<aside>` to clear notes.

## 7. Click Steps & Presentation Motion

- **Click steps (`class="fragment"`):** Reveals an element on click during Present mode and HTML export. Control reveal order with `data-fragment-index="0"`, `"1"`, etc. (unindexed fragments follow document order). Always style the visible resting state — the editor, thumbnails, PDF, and PNG render every fragment visible. Table rows and inline spans cannot be fragments.
- **Per-element builds:** On pinned direct children of `<section>`, `data-build-in` / `data-build-out="fade|rise|drop|left|right|scale|pop [order] [auto] [lines|points]"` defines native click builds (preserved in editable `.pptx`). The Animate panel writes `data-timing="effect:rise;step:2;duration:400ms;easing:ease-out"`; preserve `step`, `leaves`, `was`, `auto`, `with`, and `exit:true` unless reordering builds.
- **CSS arrival motion:** Wrap `@keyframes` / `@starting-style` + `transition` rules inside `@media (prefers-reduced-motion: no-preference)` in `project/deck.css`:

```css
@media (prefers-reduced-motion: no-preference) {
  @keyframes rise-in { from { opacity: 0; transform: translateY(24px); } }
  .card { animation: rise-in 420ms ease-out both; }
}
```

- Animate only `opacity`, `transform`, `color`, `background-color`, `border-color`, `filter`, or `box-shadow` (wrap `<x-shape>` in a `<div>` to animate movement). Respect the **3 Hz flash guard** (never flash more than 3 times per second).
