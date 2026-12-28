# Scientific Figure Profile (Opt-In for Academic Figures)

Load this profile **only** when using `design` for academic papers, method overviews, mechanisms, graphical abstracts, or multi-panel figure layout studies. Its restraint overrides marketing/web styling habits.

## 1. Visual Restraint & Typography

- **Palette:** Calm pure white background (`#ffffff`), near-black ink (`#17212b`), muted slate structure (`#4a6075` / `#d5dfe9`), and **1 focal accent** (`#CF5B2A` warm orange for the proposed module/contribution), plus at most 1 quiet secondary tone (`#1A5FA0` steel blue for standard pipeline stages). Never rely on hue alone; never add decorative gradients, heavy drop shadows, or browser/device mockup chrome.
- **Scientific notation:** Keep Greek letters, italic variables, subscripts, superscripts, and units crisp (`<i>x</i> ∈ ℝ<sup><i>d</i></sup>`, `<i>k</i><sub>1</sub>`, `Δ<i>G</i>`, `<i>f</i><sub>θ</sub>(<i>x</i>)`). Visually inspect rendered glyphs after opening in the editor, since font fallbacks can alter spacing.
- **Structure over decoration:** When proposing two layout variants on side-by-side artboards (`80 px` apart), change the spatial information architecture (e.g., horizontal pipeline + vertical branch vs. two-lane iterative feedback, as in `examples/method-overview/`), never just colors.

## 2. Scientific Honesty

- **Never fabricate data:** Do not invent quantitative curves, metrics, error bars, p-values, micrographs, or performance claims.
- **Label schematics explicitly:** Include a quiet caption or footnote marking schematic/illustrative diagrams (`Schematic only — no empirical measurements`).
- **Distinguish edge semantics:** Separate data flow, causal activation (solid filled arrow), inhibition (blunt T-bar), and association/hypothesis (dashed edge), and explain non-obvious edge styles in a compact key.

## 3. Physical Sizing (`mm`/`pt` → CSS `px`) & 2× Scale

Canvas frames use CSS pixels (`40–8000` per side), not native millimeters. Plan using `96 px/in` and `72 pt/in`:

```text
px = mm × 96 / 25.4     |     px = pt × 96 / 72
```

- **2× authoring-scale pattern** (placed at 50% width in print so editor drag handles stay comfortable):
  - Nature single column (`89 × 55 mm`) → **`672 × 416 px`** (`16 px` → `6 pt`, `18.7 px` → `7 pt` final).
  - Nature double column (`183 × 95 mm`) → **`1384 × 718 px`** (`16–20 px` → `6–7.5 pt` final).
- Journal type floors (`5–7 pt`) override generic `12 pt` print/Letter defaults.
- Always record the intended target mm size and placement scale, and measure exported PNG pixels / PDF page boxes directly — never silently rescale or claim unverified exact-mm compliance.

## 4. `design` ↔ `scifig` Collaboration Workflow

1. **Sketch & align in `design`:** Explore panel arrangements, drag cards/arrows, compare multi-board variants, and collect live pin/drawn-mark comments (`comments` / `comment-reply`).
2. **Preview real plots via SVG:** Export data panels from `scifig` (`matplotlib` / Typst) as `.svg`, `upload` them to `<root>/_blobs/`, and compose them beside editable diagram callouts in `design`.
3. **Compile publication PDFs in `scifig`:** Because the browser editor's **Share → Export → PDF** outputs a raster appearance with invisible selectable text (not pure vector curves), port finalized journal plots, pure-vector schematics, and multi-panel figures to `scifig` (`matplotlib` + `Typst`) for submission-ready pure-vector PDFs and single-file reproducible code.
