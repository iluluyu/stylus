# Two-board scientific method overview showcase

Open with `node ../../scripts/design.mjs open . --json` from this directory, or pass
this folder's path from elsewhere. Files under `project/` are the editable
native canvas source (`canvas.json`, `Main.dc.html`, `VariantB.dc.html`).

## What this example demonstrates

- **2× authoring scale for a Nature single-column plate (`89 × 55 mm`):**
  both artboards are `672 × 416` CSS px (placed at 50% scale in print: `16 px`
  card text → `6 pt`, `13 px` labels → `4.9 pt` / verify against target journal).
- **Structural layout exploration across two boards (80 px apart):**
  - `Main.dc.html`: horizontal forward pipeline inside a subtle container band
    with a vertical focal branch for the proposed `Correction δ`.
  - `VariantB.dc.html`: genuinely different two-lane cyclic feedback
    architecture expressing the same five-node algorithm (`Input x` → `Encoder`
    → `Latent h`, `Correction δ` updating `Latent h`, `Latent h` → `Prediction y`).
- **Editable native diagram grammar:** every card uses `box-sizing: border-box`
  and one nested `<span>` wrapper; every connector is a separate straight-segment
  `<svg>` with unique marker IDs so each element selects and drags independently.

Schematic only — no empirical measurements. Use the bundled editor's **Export**
menu for PDF, PNG, or standalone HTML.
