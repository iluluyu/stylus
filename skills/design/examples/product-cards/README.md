# General Visual Design Showcase — Product & Workspace Cards

Open with `node ../../scripts/design.mjs open . --json` from this directory, or pass this folder's path from elsewhere. Files under `project/` are the native editable canvas (`canvas.json`, `Main.dc.html`, `CompactCard.dc.html`).

## What this example demonstrates

- **Multi-board general UI/card exploration (80 px apart):**
  - `Main.dc.html` (`960 × 600`): Desktop workspace overview using CSS Grid (`repeat(3, minmax(0, 1fr))`), flex stacks, semantic `<button>` controls with `style-hover`, and clean visual hierarchy.
  - `CompactCard.dc.html` (`360 × 520`): Companion narrow/sidebar summary card sharing the same design language and accent lever.
- **Modular inline SVG icons & offline self-containment:** Every icon is a crisp inline stroke `<svg>` (`aria-hidden="true"`) with zero external network dependencies.
- **Cross-cutting tweak lever (`data-props`):** Both artboards expose an `accent` color swatch picker while keeping all headings and descriptions literal so you can double-click and retype them directly on canvas.
