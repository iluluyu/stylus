# Native export and verification

Exports run from the browser editor's **Export → PDF / PNG / HTML** menu (there
is no `artifact.mjs export` subcommand). Native source stays in
`project/canvas.json` + `.dc.html`; standalone HTML is a viewing deliverable,
not an editable interchange format.

## Measured Export Support & Boundaries

Measured on `examples/research-canvas` (`688 × 360` CSS px fixed frame; 24 px
heading, 16 px labels, 14 px note) after a live WYSIWYG edit and reload:

| Output | Observed result & boundary |
|---|---|
| **PDF page box** | One page, **516 × 270 pt = 182.03 × 95.25 mm** (matches `96 px/in` planning math) |
| **PDF appearance** | **One full-frame raster image** (`1376 × 720` or `2064 × 1080` px across runs) + invisible selectable/tagged text (`3 Tr`, Glyphless font) — **not pure vector artwork** |
| **PDF text layer** | 18 / 12 / 10.5 pt decoded invisible text matching 24 / 16 / 14 px planning sizes; searchable, not editable vector curves |
| **PNG** | Observed **1376 × 720 px** (2×, **192 effective DPI** at measured PDF size); exact scale varies across runs and is not guaranteed |
| **Standalone HTML** | Opens offline via `file://` with locally generated `blob:` runtime and **zero external/server requests** |
| **Editor round-trip** | Separate HTML nodes/labels and SVG arrows load cleanly; WYSIWYG text edits persist to `.dc.html` and survive reload |

## What is not promised

- **Not pure vector PDF:** Native PDF does **not** satisfy a journal's
  vector-only figure requirement; use `scifig` when true vector PDFs are needed.
- **No fixed DPI or exact-mm guarantee:** Observed raster scale varies (e.g., 2×
  = 192 DPI, 3× = 288 DPI at the sample page size) and PDF/PNG need not match.
  When placing a 2× canvas at 50% width, effective DPI doubles while type size
  halves — verify both from the exported bytes (e.g., `pdfinfo`, `pdftoppm`).
- **No silent post-processing:** Do not rescale, rasterize, or swap exporters
  without telling the user. Report unmet publication requirements upfront.
- **Unqualified features:** Multi-board PDF flow pagination, custom/Google
  fonts, imported child components, external images, third-party app imports,
  and edit-back from standalone HTML were not qualified by the minimal smoke
  sample — test them explicitly when used.
- **Manual arrows & opaque SVG plots:** Moving a node never auto-routes
  connectors; an inline SVG plot is one selectable block, not editable data.
- A zero-problem `artifact.mjs check` never proves visual or runtime accuracy.
  Always inspect the live editor and exported files.

## Development & CI verification

Ordinary `open`/`check`/`upload`/`archive` needs **Node 20+ only**. From
`skills/design/`, optional automated checks (Playwright + `pdf-lib` devDeps):

```sh
npm ci && npx playwright install chromium
npm test               # structure, manifest hashes, negative-format checks
npm run test:smoke     # live WYSIWYG edit + PDF/PNG/HTML export verification
npm run test:pen       # Chromium pen/mouse/touch ink & eraser checks
npm run test:install   # isolated copy smoke (no sibling skills)
```

*Baseline note:* Validated on Linux with Node 26.12.1 and Chromium
156.0.8078.79 (`PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/sbin/chromium npm run
test:smoke`); optional PDF visual proof via `pdftoppm -png -scale-to 1376
artifacts/research-canvas.pdf artifacts/pdf-proof`. Evidence writes to ignored
`artifacts/` without modifying shipped examples.
