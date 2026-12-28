# Local export

Run all commands below from the **slides skill directory** (the directory
containing `SKILL.md`), unless noted. Node >=22.18 and npm are needed for the
TypeScript test suite; current Node LTS is recommended. No design installation,
React, CDN, model service, or hosted export tool is required.

## Install and build

```sh
npm ci --prefix agents/gen-pptx
npm exec --prefix agents/gen-pptx -- playwright install chromium
npm run build
```

On Linux, missing browser system libraries may require Playwright's OS
dependency install. Network access is needed only for initial npm/Chromium
downloads; deck viewing and exports run offline afterwards.

## Preview

```sh
npm run serve                                    # serves this skill on http://127.0.0.1:4311
node scripts/serve.mjs /abs/project/path 4312    # serves another project directory
```

Open `http://127.0.0.1:4311/examples/research-deck/index.html` for the bundled
example. Bind is loopback-only; reuse an existing server when possible.

## Editable PowerPoint (default)

```sh
node agents/gen-pptx/dist/cli.mjs \
  --url http://127.0.0.1:4311/examples/research-deck/index.html \
  --config examples/research-deck/pptx.json --out artifacts
```

`pptx.json` contract:

```json
{
  "mode": "editable",
  "width": 1920,
  "height": 1080,
  "resetTransformSelector": "deck-stage",
  "filename": "research-deck",
  "slides": [
    { "showJs": "document.querySelector('deck-stage').goTo(0)", "selector": "deck-stage > [data-deck-active]" },
    { "showJs": "document.querySelector('deck-stage').goTo(1)", "selector": "deck-stage > [data-deck-active]" }
  ]
}
```

- List one entry per desired slide in order with zero-based `goTo(N)` and match `width`/`height` to the authored canvas.
- `resetTransformSelector` sets `noscale` so measurement runs at 1:1 CSS px. `showJs` is synchronous trusted code (no `await`); optional `delay` ms defaults to `600`.
- `--config -` reads JSON from stdin; `--out` defaults to `.`. The CLI writes `<out>/<filename>.pptx` and prints `{ok, file, slides, animations, bytes, flags, warnings, speakerNotes}` (exit `0` even with warnings, `64` usage/config error, `1` runtime failure). Always check `ok`, `warnings`, and `flags`.
- Images, complex SVG, and gradients become raster media; CSS filters/clipping may differ. Simplify unsupported constructs and inspect output. Only discrete fixed-size slides are supported.

## Screenshot PowerPoint (explicit request only)

Use `"mode": "screenshots"` (or `examples/research-deck/pptx-screenshots.json`):

```sh
node agents/gen-pptx/dist/cli.mjs \
  --url http://127.0.0.1:4311/examples/research-deck/index.html \
  --config examples/research-deck/pptx-screenshots.json --out artifacts
```

Each slide becomes a full-bleed raster image (notes still export; `data-anim`
builds are ignored with `animations_ignored_screenshots`). For custom stages,
provide `hideSelectors` and final-state setup in `showJs`; `selector` remains
schema-required.

## PDF and standalone HTML

Browser Print → Save as PDF (background graphics on, zero margins, default page
size) uses the stage's CSS `@page` dimensions and hides chrome. For reproducible
local exports while the preview server is running:

```sh
node scripts/export-pdf.mjs \
  http://127.0.0.1:4311/examples/research-deck/index.html artifacts/research-deck.pdf
npm run standalone
```

`export-pdf.mjs` waits for `deck-stage` and fonts, then prints with
`preferCSSPageSize: true` and `printBackground: true`. `npm run standalone`
inlines `deck-stage.js` into `artifacts/research-deck.html` (asset-free example).

## Fonts and notes

Keep installed fonts when practical; an explicit CJK stack avoids tofu, and the
exporter populates PowerPoint's East-Asian `a:ea` slot. Fonts are not embedded
in PPTX — verify line breaks on the target machine. Optional `fontSwaps`
(`[{"from":"BrandSans","to":"Arial"}]`) reflows before capture; avoid
`googleFontImports` for offline work.

Per-section `data-speaker-notes` is authoritative (legacy JSON notes are a
fallback) and follows document order. See [notes](notes-and-animations.md)
before exporting a subset or reordered config.

## Read diagnostics

- `duplicate_adjacent` / `duplicate_majority`: navigation failed; verify `showJs` and `delay`.
- `slide_size_mismatch` / `reset_selector_miss`: wrong `selector` or missing `resetTransformSelector`.
- `fonts_timeout` / `font_swap_failed`: check installed fonts and reflow.
- `images_failed`: missing or undecodable image assets; fix before delivery.
- `notes_count_mismatch` / `notes_uniform_nonempty`: align and review notes (`no_speaker_notes` is expected when notes were not requested).
- `animation_invalid` / `animation_hidden_target` / `animation_nested`: fix invalid `data-anim` markup.
- `animations_ignored_screenshots`: expected only for intentional screenshot PPTX.

Fix real defects and re-export; explain any remaining limitations in plain
language. The local CLI closes its own browser and never touches the user's browser.
