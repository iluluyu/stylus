# Charts, Diagrams, SVG, Media & Deck Import

Read this reference when adding native `<x-chart>` visuals, structured diagrams (`data-diagram`, `<x-shape>`, `<x-icon>`, `<x-connector>`), inline `<svg>` or uploaded `scifig` `.svg` figures, video/audio media, `<x-embed>` code frames, or importing `.pptx`/`.pdf` decks.

## 1. Native Editable Charts (`<x-chart>`)

Use `<x-chart>` for clean quantitative comparisons whenever editable PowerPoint charts are desirable. The chart renders from its embedded `<table>` and exports to `.pptx` as a **real PowerPoint chart with its embedded workbook** (up to 190 KB of chart data).

```html
<x-chart kind="column" legend="top" labels="value" y-grid y-title="Throughput (req/s)" class="bench-chart">
  <table>
    <caption>Illustrative Throughput Scaling</caption>
    <tr><th></th><th data-color="#1A5FA0">Baseline</th><th data-color="#CF5B2A">Proposed</th></tr>
    <tr><td>1 GPU</td><td>120</td><td>165</td></tr>
    <tr><td>4 GPUs</td><td>410</td><td>610</td></tr>
  </table>
</x-chart>
```

- **Supported `kind` values:** `column`, `bar`, `line`, `area`, `pie`, `doughnut`, `scatter` (plus `combo`, `radar`, `waterfall`, `funnel`, `bubble` via attributes such as `data-kind="line"`, `radar="lines"`, `waterfall="joined"`, `funnel="on"`, or `data-sizes="on"`).
- **Table rules:** First row is all `<th>` (blank top-left corner, then one series per column). Subsequent rows hold category label + numeric values (formatted strings like `$1.2M`, `12%`, `(500)` preserve column formatting). No merged cells inside `<x-chart>`.
- **Series & chart attributes:**
  - On `<th>`: `data-kind="line"`, `data-axis="right"` (combo charts), `data-color="#hex"`, `data-smooth`, `data-markers`, `data-labels`, `data-trend`, `data-sizes` (bubble sizes).
  - On `<td>`: `data-color`, `data-label="…"`, `data-pull` (pie slice pull), `data-group` (row grouping).
  - On `<x-chart>`: `stack="stacked|percent"`, `totals="on"`, `legend="none|top|bottom|left|right|end"`, `labels="none|value|percent|name|name value|name percent"`, `x-title`, `y-title`, `y2-title`, `x-grid`, `y-grid`, `y-min`, `y-max`, `y-step`, `y-log`, `y-reverse`, `hole="50"`, `table="on"`.
- **Styling:** CSS accepts `width`, `height`, `font-family`, `font-size` (≥ 24 px), `font-weight`, `color`, `background`, `padding`, `border-radius`, and `box-shadow`.

## 2. Structured Diagrams, Shapes, Icons & Connectors

### Two-pass rule for pinned diagrams
Write all node boxes first with explicit dimensions and a coordinate checklist, run `slides.mjs check`, and only then wire `<x-connector>` edges directly from box edge midpoints. Paint order and screen-reader reading order follow HTML source order: background lanes first, then boxes, then connectors (or full-host curved `<svg>` before boxes), then standalone edge labels.

### Structured editable diagrams (`data-group data-diagram`)
Mark step-based diagrams with `<div data-group data-diagram="<kind>">` (`list`, `row`, `steps`, `grid`, `cycle`, `hub`, `tree`, `pyramid`, `venn`) so users can add, reorder, indent, or delete steps directly in the Properties panel. Tag each step's parts with `data-item`:
- `data-item="1"`, `"2"`, `"3"` — card, label, or badge of step N (`1.2` for sub-step 2 under step 1)
- `data-item="1~"` — connector or arrow leading out of step 1 (`~1.2` for incoming connector)
- `data-item="1@"` — picture belonging to step 1
- `data-item="1+"` / `"1*"` — parent container listing nested sub-steps

```html
<div class="pipeline-row" data-group data-diagram="steps">
  <div class="stage-card" data-item="1"><h3>1. Ingest</h3><p>Parse inputs and validate schema.</p></div>
  <x-connector class="stage-arrow" data-item="1~"></x-connector>
  <div class="stage-card" data-item="2"><h3>2. Encode</h3><p>Project tokens into shared latent space.</p></div>
  <x-connector class="stage-arrow" data-item="2~"></x-connector>
  <div class="stage-card" data-item="3"><h3>3. Score</h3><p>Rank candidates with calibrated uncertainty.</p></div>
</div>
```

### `<x-shape>`, `<x-icon>`, and `<x-connector>`
- **`<x-shape>`:** `kind="rect|rounded|ellipse|diamond|arrow-right|arrow-left|arrow-up|arrow-down|line"`. Non-line shapes may hold one inner `<p>`, heading, or list label. Keep block arrows near 2:1 aspect ratio (`width`/`height` > 3:1 triggers a layout lint); use `<x-connector>` for long arrows. Freeform silhouettes pair `kind="rect"` with percentage `outline="M0 15 L80 15 L100 50 L80 85 L0 85 Z"`.
- **`<x-icon name="…">`:** Must use an exact built-in name (≥ 32 px): `Activity`, `Book`, `Chart`, `Chat`, `Check`, `CheckCircle`, `Clock`, `Cloud`, `Code`, `Database`, `Globe`, `GraduationCap`, `Home`, `Key`, `Lightbulb`, `Lightning`, `Link`, `Lock`, `PaperPlane`, `Play`, `Search`, `Settings`, `Star`, `ThumbsUp`, `Tool`, `Trust`, `Users`, `Verified`, `Warning`, `Wrench`. Add `aria-label` when conveying meaning not already in text.
- **`<x-connector>`:**
  - **In a flex row (no coordinates):** Renders as a 96 px horizontal arrow (`from="tr"` flips left; `flex: 1` stretches). `width`/`height` are dropped on flow connectors.
  - **Pinned with coordinates (`x1`, `y1`, `x2`, `y2` in px or `%` of host):** Relative to `<section>` or a `position: relative` `<div>`. Supports `route="straight|hv|vh|elbow"`, `head="end|both|none"`, `head-start` / `head-end="filled|open|dot|diamond|none"`, `head-size="W L"`, `dash="8 3"`, `bend="0.5 -0.25"` (curved straight route), and live box attachment `from="nodeA right" to="nodeB left"` (keep matching element `id`s and coordinates). Style with `color`, `border-width` (≤ 32 px), `border-style: solid|dashed|dotted`, `opacity`.
  - **Routing hygiene:** Use straight connectors on shared rows/columns, `hv`/`vh` for side-to-top/bottom turns, and 3-segment straight buses (`head="none"`, `"none"`, `"end"`) for trees and loop-backs. Never run a connector through a box; keep boxes ≥ 32 px apart and edge labels ≥ 8 px clear of strokes.

## 3. Inline `<svg>` vs. Uploaded `scifig` `.svg` Figures

Choose the right SVG path based on whether the graphic contains embedded text:

1. **Uploaded external `.svg` (recommended for `scifig` / `matplotlib` / Typst figures):**
   - Upload the `.svg` file via `node <skill>/scripts/slides.mjs upload <root> figure.svg`, which prints `/_blob/<id>`.
   - Place `<img src="/_blob/<id>" alt="Descriptive summary" class="fig-img">` with `object-fit: contain` on a clean background.
   - Scripts and external references never run; fonts already outlined or self-contained vector artwork from `scifig` render crisply, and the SVG stays outside slide HTML size budgets.
2. **Inline `<svg aria-label="…" viewBox="0 0 W H">` (custom paths, curved diagram arrows, geometric artwork ≤ 500 KB):**
   - **No `<text>` inside inline `<svg>`:** Deck web fonts never load inside inline `<svg>`, so `<text>` falls back unpredictably and triggers `check` warnings. Keep inline `<svg>` text-free and overlay HTML `<p>` labels on top.
   - **Strict sanitization:** No `<script>`, `<foreignObject>`, HTML tags, `on*=` handlers, external `href`/`url()`, `javascript:`, or unknown named XML entities (use literal UTF-8 or `&amp;`, `&lt;`, `&gt;`, `&quot;`, `&apos;`, numeric entities). Match CSS `width`/`height` to `viewBox`; wrap in a `<div>` for background, border, or shadow.
   - **Curved diagram arrows pattern:** Place one full-host `<svg viewBox="0 0 1664 700">` *before* the node boxes so it never steals clicks, use a `<defs><marker>` arrowhead, and end each `<path>` `2 × stroke-width` short of the target edge midpoint so the arrowhead tip lands flush on the box border:
     ```html
     <svg aria-label="Stage A feeds Stage B" width="1664" height="700" viewBox="0 0 1664 700" class="arc-layer">
       <defs><marker id="arr" orient="auto" markerWidth="5" markerHeight="5" refX="2" refY="2" overflow="visible"><path d="M0 0 L4 2 L0 4 Z" fill="#1A5FA0" stroke="none"/></marker></defs>
       <path d="M 320 60 Q 608 180 888 60" fill="none" stroke="#1A5FA0" stroke-width="4" marker-end="url(#arr)"/>
     </svg>
     ```

## 4. Images, Video, Audio & Polygon Clipping

- **Uploads:** `png`, `jpg`, `gif`, `webp`, `avif`, `svg`, `mp4` (H.264), `webm`, `woff2`/`woff`/`ttf`/`otf` (≤ 25 MB each via `upload`). Never use remote `http(s)://` image URLs or bare filenames. Use `object-fit: cover` for photos and `object-fit: contain` for screenshots/diagrams. Size images in CSS, not HTML `width`/`height` attributes.
- **Video & audio:** `<img src="/_blob/<still>" data-video="/_blob/<clip>" alt="…">` (options: `data-video-sound="on"`, `data-video-loop="off"`, `data-video-start="click"`, `data-video-delay`, `data-video-after`, `data-video-trim`). Hosted videos use `data-video-youtube`, `data-video-vimeo`, `data-video-loom`, or `data-video-drive` IDs. Slide audio lives in `project/sound/*.{mp3,wav}`.
- **Polygon clipping:** `clip-path: polygon(...)` on `<div>`, `<img>`, or `<x-shape>` supports px, `%`, and `calc(N% ± Npx)` and exports editable image crop polygons to PowerPoint.

## 5. `<x-embed>` & Code Frames (`project/scene.js`)

- **Sandboxed `<x-embed>`:** Must be a pinned direct child of `<section>` with explicit `width`/`height` (≤ 16 KB advised, ≤ 8 per slide). Holds body-only HTML/CSS/JS with zero network access and system fonts; exports as a static capture.
- **Code frames (`project/scene.js`):** For continuous animated/film-style code slides, place shared helpers in `project/scene.js`, a full-canvas `<x-embed aria-label="…">` first in `<section>` calling `frame({ draw, words, from })`, and regular pinned text elements above it. Keep rendering purely deterministic (no `Math.random`/`Date`), settle completely by `s.hold` (used for thumbnails, PDF/PPTX stills, and Reduced Motion), and configure custom transition durations in `deck.json`'s `moves`.

## 6. Importing & Revising `.pptx` / `.pdf` Decks

- Users can drop an existing `.pptx` or `.pdf` onto an empty Slides deck in the browser editor (**Import PowerPoint or PDF**). PowerPoint imports preserve editable text, tables, native `<x-chart>` workbooks, layouts (`project/layouts/`), builds, audio (`project/sound/`), and speaker notes; PDF imports become per-page slide images with extracted text in `alt`.
- If a multi-batch import is interrupted, **Import the rest** with the same file finishes missing pages while preserving completed edits and clears `importing` in `deck.json`.
- When revising an imported deck, inspect `deck.json`, `deck.css`, and affected slides first; preserve imported `data-tabs`, `data-lines`, `data-space`, `data-columns`, `data-words`, `data-cells`, `data-outline`, `data-timing`, `data-advance`, and `data-video` attributes, then run `slides.mjs check <root>` until clean.
