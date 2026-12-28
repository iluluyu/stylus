# Scientific adaptation (content, not a new format)

Use the Design Component grammar in `artifact-type/reference/`. These content
rules specialize it for scientific figures without altering the canvas format.

## Figure types

- **Method overview:** input → processing → output; separate measured inputs,
  algorithmic steps, and illustrative outputs. Use a second board to explore a
  genuinely different layout structure (see `examples/method-overview/`).
- **Mechanism:** separate demonstrated causal effects from hypotheses; define
  solid arrows, blunt inhibition bars, and dashed association edges in a key.
- **Graphical abstract:** one evidence-backed claim and a short reading path;
  avoid compressing a whole paper into tiny boxes.
- **Flowchart:** name decisions and branch labels, route feedback through open
  corridors, and size cards for wrapped labels before placing connectors.

## SVG-first & structural editability

- **Always prefer SVG for vector graphics:** use native SVG for every plot,
  icon, schematic, and diagram so it renders razor-sharp in the browser; reserve
  PNG/JPEG strictly for real photographs or micrographs.
- **Keep illustrations structurally decomposed:** build diagrams from separate
  selectable HTML cards (literal `<span>` text, `box-sizing: border-box`),
  separate per-edge `<svg>` arrows, and modular inline `<svg viewBox="...">`
  icons/glyphs/sub-plots with unique `<defs>` and marker IDs — never flatten a
  diagram into a single uploaded image or one giant unsplit `<svg>`, so the user
  can click, drag, restyle, and redesign any sub-element inside `design`.
- **Interoperating with `scifig` / Typst:** `scifig` (both matplotlib and Typst)
  outputs native `.svg` directly (with embedded sub-panels unpacked into live
  `<g>` groups). Inline structured `<svg>` panels directly in `.dc.html` when
  sub-elements should stay selectable in the DOM, or `upload` the `.svg` as an
  atomic `/_blob/<id>` asset when embedding a finished quantitative plot intact.

## Visual restraint & symbols

- Prefer white backgrounds, near-black text, and 1–2 distinguishable accents
  (e.g., calm blue `#1A5FA0` for standard stages, warm orange `#CF5B2A` for the
  proposed module). Never encode meaning by hue alone or add mockup chrome.
- Never fabricate data or photorealistic "results". Import supplied plots/images
  via `upload` (preferring `.svg` for plots/vectors, PNG/JPEG only for photos or
  micrographs) and record provenance beside the project. This skill is not a
  quantitative plotting pipeline (use `scifig` for data plots and pure-vector PDFs).
- Visually inspect Greek letters, italic variables, subscripts, superscripts,
  and units (e.g., `α`, `ΔG`, `k₁`, `f_θ(x)`) after export; browser font
  fallbacks can alter glyph metrics and spacing.
- Journal size and type-floor rules override `artifact-type/reference/print.md`
  letter/A4 margins and 12 pt body defaults.

## Physical size & connector verification

- Canvas frames use CSS px (`40–8000` per side), not native mm. Plan with
  `px = mm × 96 / 25.4` and `px = pt × 96 / 72`.
- **2× authoring scale:** authoring a `89 × 55 mm` single-column figure at
  `672 × 416 px` (`16–18 px` labels → `6–6.75 pt` at 50% placement) keeps editor
  handles comfortable. Always record the intended placement scale and measure
  exported PDF page boxes, PNG pixel dimensions, and effective DPI directly.
- Never silently rescale, crop, or post-process exports to claim native exact-mm
  or pure-vector compliance; disclose unmet requirements before switching tools.
- Arrows are manually anchored straight SVG segments — **not auto-routed graph
  edges**. Re-verify every touching connector after any node move or resize.
