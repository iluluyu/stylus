---
name: slides
description: "Create research presentations as navigable 16:9 HTML slide decks with local PDF and editable PowerPoint (PPTX) export. Triggers: 科研幻灯片、组会汇报、学术报告、答辩演示、HTML演示文稿、可编辑PPTX, conference talks, lab meetings, thesis defenses, research proposals. Use for slide decks; use `scifig` for standalone journal figures, `design` for interactive WYSIWYG figure canvases, and `markdown-preview` for long-form document review. Not a general web-page-to-PowerPoint converter."
license: "Mixed: local tooling and prose are MIT; starter-components/deck-stage.js is not MIT. See LICENSE and PROVENANCE.md."
compatibility: "Node >= 22.18 and Chromium (via Playwright) for PDF/PPTX export; standalone HTML decks run offline in any modern browser"
metadata:
  author: iluluyu
  version: "0.2.0"
---

# Research slides

Build a presentation for a speaker, not a scrolling website.
Keep the argument clear, the evidence honest, and every slide readable from a distance.
This directory is self-contained; no external skill or hosted export tool is required.

## Reference routing

| Need | Read |
|---|---|
| Stage markup, `goTo(i)` API, layout & print CSS | [HTML format](references/html-format.md) |
| Speaker notes (`data-speaker-notes`) & native `data-anim` builds | [notes and animations](references/notes-and-animations.md) |
| Local setup, preview, PDF/PPTX CLI flags, font swaps & diagnostics | [export](references/export.md) |
| Automated contract, browser, and export checks | [testing](references/testing.md) |
| Fork lineage, licensing, and third-party notices | [provenance and licenses](PROVENANCE.md) |

## Establish the brief & plan the argument

- Use supplied papers, results, figures, and audience context first. Ask only
  questions that materially change the deck, in one short round.
- If reasonable defaults suffice, state them and start: a concise research talk,
  restrained light theme, 16:9, editable PPTX when PowerPoint is requested.
- Follow explicit slide-count, language, template, or venue constraints. Write
  inside the user's chosen project directory; never overwrite source data.
- Sequence the scientific story:
  1. State the research question and why the audience should care.
  2. Identify the gap, hypothesis, or decision the talk addresses.
  3. Explain only the methods needed to interpret the evidence.
  4. Show central findings with the appropriate baseline or comparison.
  5. Separate interpretation from observation; acknowledge limitations.
  6. Close with the answer, its scope, and the next experiment or decision.
- Adapt to talk length (do not force a full paper onto a 5-minute update; move
  secondary derivations to an appendix).
- Share the full title sequence before building; do not block on approval unless
  scope is ambiguous. Build slides in order, finishing each slide's message,
  evidence visual, and attribution before moving on.

## Protect the evidence

- Never invent measurements, error bars, sample sizes, citations, or statistical tests.
- Label hypothetical examples and simulated data visibly (`ILLUSTRATIVE VALUES ONLY`);
  never imply real findings.
- Preserve units, axis meanings, scales, uncertainty definitions, and comparison
  conditions; keep caveats near the relevant result, not hidden in notes.
- Distinguish correlation from causation and completed results from proposed work;
  attribute external figures, quotes, and claims.
- Prefer supplied plots and diagrams and verify label legibility at slide size.
  Flag missing inputs rather than fabricating polished visuals.

## Compose for projection

- Default canvas: **1920 × 1080 CSS px (16:9)**, one fixed-size `<section>` per
  slide. User-requested PowerPoint pt sizes map via `CSS px = pt × 96 / 72`.
- Use 4–5 type sizes: ~64 px titles (≥ 48 px), ~34 px body, ~28 px captions
  (≥ 24 px). Cut or split crowded slides rather than shrinking or clipping text.
- Choose few fonts and preserve an existing deck's typefaces. Use a Latin/CJK
  stack (`Arial, "Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC", sans-serif`)
  and verify weights, CJK, Greek, subscripts, and math. Fonts are not embedded in PPTX.
- Prefer left-aligned text, generous margins, varied layouts across slides,
  direct labels, and contrast/redundant encodings over color alone.
- Draw simple diagrams, callouts, bars, and tables in pure HTML/CSS so they
  export as editable PPTX shapes/text; keep plots/images uncropped and undistorted.
  Typeset complex equations reliably rather than faking them with Unicode.

## Build a real deck

Use `starter-components/deck-stage.js` (vanilla-JS custom element) and start from
`examples/research-deck/index.html`. Copy `deck-stage.js` beside your HTML when
relocating. Keep slides as static HTML; no React or CDN is needed.

```html
<deck-stage width="1920" height="1080" no-rail>
  <section data-label="Question"><div class="slide">...</div></section>
  <section data-label="Evidence"><div class="slide">...</div></section>
</deck-stage>
<script src="deck-stage.js"></script>
```

Do not size or position `<section>` directly; give `.slide`
`height: 100%; box-sizing: border-box`. Keep `<style>` and `<script>` outside
`<deck-stage>`. Use `no-rail` for standalone talks.

- **Revise with care:** reread affected slides before editing; change only what
  was requested, preserving unrelated layout, colors, order, identifiers, and notes.
- **Notes (opt-in):** add speaker notes only when the user explicitly requests
  them. Put plain escaped text in per-slide `data-speaker-notes` matching the
  slide's content and language (never generic placeholders or secrets).
- **Motion (opt-in):** default to no animation. Use `data-anim` (not arbitrary
  CSS animations) for native PowerPoint builds, and author the final visible
  state so print/PDF never loses unrevealed content.

## Quick commands & `pptx.json` contract

Run from this skill directory (see [export](references/export.md) for install/build steps):

```sh
node scripts/serve.mjs <project-dir> 4311            # or `npm run serve` for this skill
node scripts/export-pdf.mjs http://127.0.0.1:4311/<deck>.html out/deck.pdf
node agents/gen-pptx/dist/cli.mjs --url http://127.0.0.1:4311/<deck>.html --config pptx.json --out out
```

```json
{
  "mode": "editable",
  "width": 1920,
  "height": 1080,
  "resetTransformSelector": "deck-stage",
  "filename": "deck",
  "slides": [
    { "showJs": "document.querySelector('deck-stage').goTo(0)", "selector": "deck-stage > [data-deck-active]" }
  ]
}
```

## Deliver & verify before handoff

- **Formats:** HTML (navigable deck + local assets, or inlined single-file
  standalone), PDF (one 16:9 page per non-skipped slide, no chrome), and PPTX:
  **editable native text and shapes by default**; screenshot PPTX
  **only on explicit request** for flat non-editable image slides.
- Simplify unsupported CSS constructs and **never promise arbitrary HTML conversion**;
  reauthor dashboards or articles as discrete slides first.
- **Verification loop:**
  1. Preview over HTTP; verify zero console/network errors and inspect all
     slides at 1920×1080 and a small viewport for wrapping or clipping.
  2. Test keyboard navigation (`ArrowRight`/`ArrowLeft`/`Home`/`End`),
     click-gated `data-anim` builds, and print/PDF pagination + final-state text.
  3. Export PPTX and check JSON output (`ok`, `slides`, `animations`, `warnings`,
     `flags`, `speakerNotes`) and native XML or PowerPoint appearance.
  4. Re-export after edits; deliver HTML/assets, verified exports, and preview
     instructions without claiming unperformed checks or missing formats.
