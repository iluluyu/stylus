# Academic, Research & CJK Presentation Guide

Load this reference when building research group meetings, conference talks, thesis defenses, lab reviews, or bilingual/Chinese decks.

## 1. Academic Storytelling & Visual Restraint

- **Lead with the claim, not a generic label:** Replace vague titles (`Results`, `Method`) with scannable takeaway titles (`Sparse routing cuts p95 latency by 38% at equal accuracy` / `稀疏路由在同等精度下将 p95 延迟降低 38%`) while keeping one consistent grammatical style across the deck.
- **One cognitive unit per slide:** A research slide should carry one takeaway plus one primary evidence block (diagram, plot, table, or equation) and 1–3 concise callouts. Put detailed spoken explanations in `<aside>` speaker notes when the user asks for notes.
- **Calm, high-legibility palette:** Prefer off-white paper canvas (`#F8F9FA` or `#FBFBF8`), deep slate ink (`#17212B`), muted secondary copy (`#4A5568`), subtle structural borders (`#D6DEE8`), one primary domain tone (`#1A5FA0` steel blue), and one focal highlight (`#CF5B2A` warm terracotta/orange) for the proposed module or key delta. Avoid dark-mode neon glow, gratuitous gradients, emoji, and marketing hype ("revolutionary", "It's not X, it's Y").
- **Colorblind-safe encodings:** Distinguish series by lightness and label/shape, not hue alone; prefer blue/orange (`#1A5FA0` / `#CF5B2A`) over red/green. Pair colored deltas or statuses with explicit text (`+4.2%`, `Slower`, `Baseline`).

## 2. CJK & Bilingual Typography

- **Font stack & `faces` declaration:**
  - If a design system is installed, use its declared tokens and fonts first.
  - For online/cloud viewing with uniform typography across OSes, declare `Noto Sans SC` (or `Noto Serif SC`) paired with `Inter` / `IBM Plex Sans` in `project/deck.json` `faces` with explicit weights (`wght@400;600;700`) so the browser never synthesizes blurry faux bold:
    ```json
    "faces": {
      "inter": { "family": "Inter", "href": "https://fonts.googleapis.com/css2?family=Inter:wght@400;600&display=swap" },
      "noto-sans-sc": { "family": "Noto Sans SC", "href": "https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;600;700&display=swap" }
    }
    ```
  - For **100% offline / zero-network decks** (and as mandatory fallbacks in every CJK stack), end `font-family` with platform CJK basic faces before `sans-serif`:
    ```css
    font-family: 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans CJK SC', Arial, sans-serif;
    ```
    All of these are recognized basic faces in Slides and require no `faces` entry in `deck.json`.
- **Weight, leading & tracking:**
  - Use **`font-weight: 600`** for crisp CJK headings and emphasis (`700` can feel overly dense on many Han glyphs).
  - Use looser line-height for CJK than Latin: **`1.2–1.3`** for CJK headings (vs `1.05–1.15` Latin) and **`1.55–1.65`** for CJK body text (vs `1.4–1.5` Latin).
  - Keep **`letter-spacing: 0`** on Chinese text (negative tracking cramps Han glyphs). Reserve positive tracking (`+0.06em`) strictly for uppercase Latin eyebrows.
  - Enable `font-variant-numeric: lining-nums tabular-nums` on tables, metrics, and KPI numbers so digits align cleanly across rows. Slides enables `text-autospace: normal` by default for balanced CJK–Latin spacing.
- **Language attribute:** Set `lang="zh-CN"` (or `lang="zh-TW"`, `lang="ja"`, `lang="ko"`) on every CJK `<section>`; tag English-only paragraphs inside a Chinese deck with `lang="en"` when needed.

## 3. Data Honesty & Attribution

- **Never invent results:** Do not fabricate benchmark scores, ablation tables, error bars, confidence intervals, p-values, sample sizes, hardware specs, or citations.
- **Explicit placeholders & illustrative labels:**
  - When drafting slide structure before experiments complete, write bracketed placeholders (`[__%]`, `[n=__]`, `[Author et al., 2025]`) and list them clearly in your reply.
  - When building a template or worked example with synthetic numbers, mark the slide visibly and unambiguously (e.g., `示意数据 / ILLUSTRATIVE VALUES ONLY`) in both the chart/table caption and footer.
- **Separate schematic from measured:** Label conceptual architecture slides as `Schematic / 方法流程示意` so audiences never mistake diagrams for empirical traces.
- **Cite cleanly in the footer band:** Place paper citations, dataset versions, or figure credits in a single quiet 24 px footer at `bottom: 64px` (with `padding: 128px 128px 160px` on `<section>`).

## 4. Equation & Scientific Figure Strategy

Choose the right representation so formulas and plots stay crisp in the browser **and** clean in `.pptx`/`.pdf` export:

| Content | Recommended Slides Representation | Why |
|---|---|---|
| Inline variables, loss functions, 1–2 line equations | `<span data-words="math">…</span>` (UnicodeMath) | Renders via MathML in editor/HTML and exports as **native editable OMML equations** in PowerPoint `.pptx`. |
| Simple comparative bar/line/scatter summaries | `<x-chart>` with embedded `<table>` | Editable directly in Properties and exports with a **real PowerPoint workbook**. |
| Dense multi-line derivations, matrix alignments, LaTeX-heavy theorems | Compile via Typst/`scifig` to `.svg`, `upload`, embed as `<img src="/_blob/<id>">` | Preserves exact publication math typesetting without layout drift. |
| Quantitative `matplotlib` plots, error-bar/violin/ROC curves, multi-panel journal figures | Generate in `scifig` as `.svg`, `upload`, embed as `<img src="/_blob/<id>">` (`object-fit: contain`) | Crisp vector graphics with zero fabricated curves; overlay editable HTML callout badges on top if needed. |
| Architecture pipelines & conceptual flows | Native HTML cards + `data-group data-diagram` + `<x-connector>` | Every node and arrow stays clickable, retypable, and editable in Slides and PowerPoint. |

## 5. Slide Space Budgeting & Talk Pacing

- **Active safe area:**
  - 16:9 default (`1920 × 1080`, `padding: 128px`): **`1664 × 824 px`** (or `1664 × 792 px` with `padding: 128px 128px 160px` when a `bottom: 64px` footer band is present).
  - 4:3 venue projector (`"size": "4:3"`, `1440 × 1080`): **`1184 × 824 px`**.
- **Vertical budget math:**
  - Heading (`56–64 px`, 1–2 lines, `line-height: 1.2`) ≈ `72–150 px`
  - Section gap: `32–40 px`
  - Table row: `~2.1 × font-size` per wrapped line (`26 px` font → `~55 px`/row, max ~9–10 single-line rows under a heading)
  - Never fix card `height` smaller than `lines × font-size × line-height + vertical padding`; omit fixed height on flow cards so content never clips.
- **Horizontal & CJK width budgeting:**
  - Count Latin characters at `~0.6 × font-size` and **CJK ideographs at `~1.05 × font-size`** (about `1.5×` a Latin letter).
  - Keep prose columns `800–1000 px` wide (or split into balanced columns: e.g., `1.2fr 1fr` for figure + takeaways).
  - Keep table columns ≤ 6 on 16:9 (4–5 on 4:3) at `24–28 px` so headers and numbers never wrap awkwardly mid-word.
- **Recommended deck structure & pacing (~1–1.5 min/slide):**
  - **Group meeting (8–10 slides):** Problem & last-week blocker → Core idea / method schematic → Key ablation or failure mode → Next-week plan.
  - **Conference talk (12–15 slides):** Motivation & gap → Method intuition → Main result → Targeted ablation → Limitation & takeaway.
  - **Thesis defense (20–30 slides):** Context & contributions → 2–3 focused technical chapters → Unified discussion → Backup/appendix slides (`hidden` or final section) for Q&A.

## 6. Pre-Talk Verification Checklist

- Confirm every `<section>` in a Chinese or bilingual deck carries `lang="zh-CN"` (or appropriate BCP 47 tag) and has no dropped font warnings from `slides.mjs check`.
- Confirm every illustrative or unfinished slide carries an explicit `示意数据 / ILLUSTRATIVE VALUES ONLY` notice or `[__]` placeholder, with zero invented numbers or citations.
- Inspect every `<span data-words="math">` formula, `<x-chart>` label, and uploaded `scifig` `.svg` figure inside the live editor and Present mode before exporting `.pptx` or `.pdf`.
- When exporting to `.pptx` for conference AV machines that lack custom fonts, review the export conversion notes and either test the `.pptx` in PowerPoint/Keynote or carry the standalone `.pdf` / offline `.html` as backup.
