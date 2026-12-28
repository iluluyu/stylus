# Canvas Format, Reactive Components, Prototypes & Design Systems

Read this reference when an artboard needs more than the static skeleton in `SKILL.md`: pages, notes, interactive state, tweaks, child components, multi-screen prototypes, locks, or design systems.

## 1. `project/canvas.json` Optional Fields

| Key | Purpose & exact shape |
|---|---|
| `pages` | `[{"id": "flow", "name": "Flow"}]` (≤40; `id` matches `[A-Za-z0-9_-]{1,40}`). Boards/notes without `page` land on the first page. |
| `launch` | `{"view": "canvas", "page": "<id>"}` (default) or `{"view": "focused", "file": "Main.dc.html"}` (single-artboard designs only). |
| `boards[path]` | Required: `x, y, w, h` (`40–8000` px, matching `$preview`). Optional: `title`, `page`, `is_interactive: true` (adds Play button), `expand: "fill"` (responsive web PAGE), `print: "flow"`, `paper: "letter" \| "a4"`, `radius` (e.g., `40` for phone screens), `guides` (up to 6 `{kind: "columns"\|"rows"\|"grid", count, gutter, margin}`), `frameless: true` (editor-created piece — keep), `locked: true` (human lock — keep). |
| `notes[id]` | Every note has `x, y`. `kind: "title1"` (section header over multiple boards, `maxW`, ≥223 px above row); omitted `kind` (sticky note with `w`, `text`, `fill`); `kind: "section"` (`name, w, h`, no `text`); `kind: "link"` (`href`, `linkKind`). Leave human-drawn `rect`/`oval`/`pen`/`line`/`arrow`/`image` notes intact. |
| `designSystems` | Installed copies: `[{"title", "namespace", "artifact", "version": null, "copiedAt": "<RFC3339>"}]`. |

**Responsive web PAGEs vs. fixed frames:** Posters, device mockups, cards, and scientific plates use fixed `w × h` roots. Web/landing pages and dashboards set `"expand": "fill"` with a fluid root (no fixed root px width, `max-width` inner container, `repeat(auto-fit, minmax(min(260px, 100%), 1fr))` card grids, wrapping nav/toolbars, `overflow-x: auto` wide tables). A companion phone artboard (`390 × 844`) is a fixed phone screen — never `"expand": "fill"`.

## 2. `.dc.html` Reactive State, Control Flow & Events

- **`renderVals()`**: Classic JS (`class Component extends DCLogic`, no `import`/`export`, no `render()`). Uses `this.props`, `this.state`, `this.setState(...)`, React class lifecycles, and `React.createRef()`. Return flat values, arrays, and event callbacks.
- **Holes (`{{...}}`)**: Dotted/indexed lookups (`{{ user.name }}`, `{{ items[active].label }}`, `{{ $index }}`) plus scalar literals, `!`, `()`, and `==`/`!=`/`===`/`!==`. Put arithmetic and formatting in `renderVals()`.
- **Control flow**: Always supply streaming placeholder hints:
  ```html
  <sc-if value="{{ showDetail }}" hint-placeholder-val="{{ true }}">…</sc-if>
  <sc-for list="{{ rows }}" as="row" hint-placeholder-count="3">
    <button onClick="{{ row.select }}">{{ row.label }}</button>
  </sc-for>
  ```
- **Events**: Whole-value JSX camelCase attributes (`onClick="{{ save }}"`, `onChange="{{ onInput }}"`). For per-item actions in `<sc-for>`, attach callbacks per item inside `renderVals()`. Never put `<script>` inside `<x-dc>`.
- **State styles & semantics**: Use real `<button>`, `<a href>`, and `<input>` + `<label>` (never click handlers on `<div>`/`<span>`). Put hover/focus/active looks in `style-hover`, `style-focus`, `style-focus-visible`, and `style-active` (plain CSS declarations only — no `{ }`, `< >`, or remote `url()`).
- **Picture slots**: Placeholder for user-supplied photos/logos: `<div data-picture-slot style="width: 100%; aspect-ratio: 3 / 2; background: #e8e6e1">Team photo</div>` (use `data-picture-slot="contain"` for logos/screenshots; keep out of `<sc-for>`).

## 3. Tweaks (`data-props` & `data-tools`)

- Single-quote `data-props='...'` on `<script type="text/x-dc" data-dc-script>`. HTML-escape only `&amp;`, `&#39;`, and JSON `\"`; UTF-8 characters are safe verbatim.
- Supported editors: `"color"` (optional 3–4 hex `options` swatches), `"enum"` (`options`), `"boolean"`, `"int"`, `"float"`, `"range"` (`min`, `max`, `step`, `unit`), `"text"` (pair `\n` with `white-space: pre-line`), or `null` (objects/callbacks). Always fall back with `this.props.x ?? defaultVal` in `renderVals()`.
- **Levers, not copy:** Declare tweaks only for cross-cutting design switches (accent color, theme toggle, density, variant). Keep headings and labels as literal markup so users can double-click and retype them directly on canvas.
- **Preserve `data-tools`:** The editor writes element-level tweaks into `data-tools="..."` attributes. Never strip or overwrite `data-tools` unless explicitly asked.

## 4. Child `<dc-import>` Components & Multi-Screen Prototypes

- **Mounting a sibling component**: `<dc-import name="Card" item="{{ row }}" on-pick="{{ pick }}" hint-size="320px,120px">Optional children</dc-import>`.
  - Kebab-case attributes become camelCase props (`on-pick` → `this.props.onPick`); spread multiple props via `dc-props="{{ extra }}"`; render slot content via `{{ children }}`. Never self-close `<dc-import>`.
  - Every `.dc.html` outside `project/ds/` appears on the canvas, including imported components: list it in `boards` and `order` (e.g., on a `Components` page) with its own `<head>` and fallback prop defaults so it renders cleanly alone.
- **Choosing a prototype architecture**:
  - **1 screen / tiny toggle:** Single `.dc.html` with `<sc-if>`.
  - **Stateless click-through:** Separate artboards linked via `<a href="Detail.dc.html">` (style the `<a>` directly; no `<button>` inside it).
  - **Shared state across screens (cart, form draft, wizard):** `Main.dc.html` (`is_interactive: true`) owns shared state and switches screens with `<sc-if>` + `<dc-import>`, passing state down and navigation callbacks back. Screens **never** import `Main.dc.html`.

## 5. Locks & Design Systems

- **Locks:** `locked: true` on a `canvas.json` board/note entry or `data-locked="true"` on an element is set by the human. Never move, resize, delete, or modify lock attributes unless asked.
- **Installing a design system:** Copy the system's files byte-for-byte into `<root>/project/ds/<folder>/` (including `tokens.json`, `tokens.css`, `README.md`, and referenced bundles — never upload them to `_blobs/`), record the entry in `canvas.json`'s `designSystems`, and link `ds/<folder>/...` right after `<script src="./support.js"></script>`.
- **Mounting real bundle components:** `<x-import component-from-global-scope="Acme.Button" variant="primary">Save</x-import>`.
- **Syncing:** Run `node <skill>/scripts/design.mjs ds-sync <root> [namespace] [--check] [--from <dir>]` to detect or apply upstream token/bundle updates without hand-editing `project/ds/`.
