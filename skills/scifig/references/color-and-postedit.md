# Color System & Vector Post-Editing

## 1. Color System, Palettes & Colormaps

### Default palette `scifig`
Okabe–Ito hues (Nature's recommended color-blind-safe palette), slightly deepened and desaturated for print. Verified
minimum pairwise CIEDE2000: **25** normal, **14.1** protan, **13.5** deutan, **12.6** tritan (≥ 10 distinguishable for lines).

| Name | Hex | Default meaning |
|---|---|---|
| blue | `#1A5FA0` | baseline 1 / standard component (Typst tone `primary`) |
| orange (vermillion) | `#CF5B2A` | **our method** (`ACCENT`, Typst tone `accent`) |
| green | `#118C6E` | baseline 2 / secondary component (Typst tone `secondary`) |
| purple | `#C26FA3` | baseline 3 / losses & objectives (Typst tone `loss`) |
| amber | `#E1A02E` | baseline 4 |
| sky | `#5BADDF` | baseline 5 |
| grey | `#6E6E6E` + `NEUTRALS` ramp | reference lines, data, background elements |

Also built in: `okabe_ito`, `tol_bright`, `tol_vibrant`, `tol_muted`.

### Rules
1. **Define method → color once**: `colors = sf.method_colors(METHODS, highlight="Ours")` and reuse across every figure; Typst `accent` = Python `ACCENT` (`sf.accent`).
2. **Emphasis by contrast**: only "Ours" gets saturated vermillion + thicker line; with 4+ baselines use `scheme="gray"` (grey ramp + direct labels).
3. **≤ 6 hues**: for more categories, group by lightness ramp, facet into small multiples, or label directly.
4. **Never rely on color alone**: pair with width, linestyle, marker, or position; verify with `check.py --cvd` that conclusions survive grayscale and CVD.
5. **Text in ink**: avoid colored text (contrast > 4.5); direct labels auto-darken via `sf.readable(c)` and are lint-checked.
6. **Consistent semantics**: red/orange means either "ours" or "bad" (loss/error) — pick one per figure; never green = "good".

### Colormaps (continuous data)
| Data | Colormap | Notes |
|---|---|---|
| One-directional (accuracy, density, magnitude) | `sf.cmap("seq")` (light → blue), `seq_warm`, `viridis`, `cividis` | Perceptually uniform; lowest value is off-white so cells don't vanish |
| Meaningful center (delta, correlation, sign) | `sf.cmap("div")` (blue–white–orange), `heatmap(center=0)` | Symmetric colorbar around center |
| Background fields (loss landscapes) | `landscape`, `landscape_warm` | Very light so trajectories pop |
| Banned | `jet`, `rainbow`, `hsv`, `nipy_spectral` | Non-uniform, false boundaries; `sf.cmap` raises |

### Custom & brand colors
```python
sf.palette_report(["#1A5FA0", "#C0392B", "#2E8B57"])
# {'normal': {'min_dE': ...}, 'deutan': ..., 'protan': ..., 'tritan': ..., 'gray': ..., 'contrast_vs_bg': {...}}
```
Require `min_dE >= 10` under every vision type (or add a second encoding) and `contrast_vs_bg >= 4.5` for text. Sync
brand colors in both Python (`PALETTES` / `method_colors(..., accent="#...")`) and Typst (`palette` in `scripts/scifig.typ` or `tone: rgb("#...")`).

---

## 2. Post-Editing in Illustrator / Inkscape / Figma / PowerPoint

| Source | Editable master | Notes |
|---|---|---|
| matplotlib (`sf.save`) | `.svg` **or** `.pdf` | SVG text is `<text>`; PDF fonts are TrueType (Type 42) |
| Typst (`check.py fig.typ`, `sf.typst_figure`) | **`.pdf`** | Real text, fonts embedded; Typst SVG outlines glyphs (visually identical, not editable text) |

### Why matplotlib SVGs are post-edit ready
| Property | Effect |
|---|---|
| `<text>` with `Arial, Helvetica, Liberation Sans, Arimo, sans-serif` | Editable on open; matches preview metrics when Arial/Helvetica is installed |
| Meaningful ids (`panel-a`, `a-line-ours`, `a-band-ours`, `a-xaxis`, `a-legend`) | Easy layer/object selection in Illustrator/Inkscape |
| No clip groups on data lines | Select curves directly without ungrouping clip paths first |
| Merged mathtext `<tspan>`s | Formulas remain editable strings instead of loose single-glyph spans |
| Plain SVG (no Inkscape namespaces) in physical mm | Accepted by journals; exact physical dimensions in every app |
| Transparent SVG/PDF background | No opaque white plate blocking overlays or composition |

### Typst PDFs & per-app notes
- **Illustrator**: open `.svg` or `.pdf` directly (install Arial/Helvetica or Liberation Sans for Typst PDFs so text stays editable with identical metrics). Export `.ai`/`.eps`/`.pdf` with "Preserve editing capabilities" + font embedding; **never** "Create Outlines".
- **Inkscape**: open Typst PDFs via the **internal importer** (Poppler/Cairo outlines text) keeping text as text. Always export via **"Save As → Plain SVG"** (Nature rejects Inkscape SVG) or PDF with embedded fonts. To get an editable-text SVG from a Typst figure, import its PDF in Inkscape/Illustrator and save as plain SVG.
- **Figma**: SVG text is editable; install Arial or inspect substitutions before export.
- **PowerPoint / Keynote**: insert SVG ("Convert to Shape" to edit; Typst's outlined SVG renders identically everywhere). Use PNG only to preview.
- **Prefer editing `.typ` source** over manual nudges so lint re-verifies layout.

### Manual tweak workflow & format conversion
1. Change everything reproducible in code first; hand-edit only small visual nudges (e.g. moving a label 1 mm).
2. Re-audit after manual edits: `python <skill>/scripts/check.py edited.pdf` (or `edited.svg --pdf`).
3. Conversions: `sf.save` & `check.py fig.typ` emit PDF/SVG/PNG directly; external SVG → PDF via `python <skill>/scripts/check.py fig.svg --pdf` (cairo, selectable text); EPS via Illustrator/Inkscape or `pdftops -eps fig.pdf fig.eps`.
