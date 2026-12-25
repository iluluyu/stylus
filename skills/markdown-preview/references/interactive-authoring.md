# Interactive & Visual Authoring Guide

Use this reference when turning dense papers, technical specs, proofs, or study notes into fast-to-understand visual canvases in `markdown-preview`.

## Design Principles (Apple-Minimal · KISS · Scientific Honesty)

1. **Content first, chrome invisible**: let diagrams, formulas, and prose sit directly on the clean canvas with generous whitespace in both light and dark modes (prefer CSS tokens like `var(--text-main)`, `var(--text-muted)`, `var(--border-light)`, `var(--bg-subtle)`, and `var(--accent)` over hardcoded light-only hex fills in custom SVGs and Vue widgets). Keep figures, HTML, and Vue aligned with prose by default. Make controls wrap, use responsive SVG viewBoxes, and avoid fixed minimum widths. Only for dense visuals that need extra room, add `wide-block` to the top-level figure’s class list (e.g. `class="figure-block widget-frame wide-block"`). Reserve subtle tinted boxes (`widget-frame`) for truly interactive controls. Use calm neutrals plus one primary accent (`var(--accent)`).
2. **One model, one source of truth**: interactive controls exist to teach *causality*. Derive every plotted trajectory, displayed metric, step count, and reactive formula from the **exact same calculation**—never hardcode independent heuristic curves that contradict the text. Explicitly label toy models so readers never mistake them for benchmark data.
3. **Choose the lightest tool that makes the concept click**:
   - Static comparison → booktabs three-line table or `> [!SUMMARY]` callout.
   - Structural / architectural flow → crisp ` ```svg ` diagram (explicit `viewBox` with ≥ 16px internal margin) or ` ```mermaid `.
   - Local interactive explainer (tabs, steppers, calculators) → isolated ` ```vue ` SFC fence (never alters `{{ }}` in the rest of your prose!).
   - Document-wide linked parameters (prose + SVG + `<katex-math>` updating together) → `<script setup>` in the Markdown document.
   - Heavy Canvas / WebGL / standalone demo → external `![[widgets/demo.html|Caption]]` (runs in an isolated `sandbox="allow-scripts"` iframe with automatic intrinsic-height resize and offline `srcdoc` export).
4. **Trust & offline boundaries**:
   - External `.html` embeds and `html-live sandbox` run in opaque-origin `sandbox="allow-scripts"` iframes and cannot access localhost `/_source` or `/_annotations`.
   - Vue SFC islands, document-level `<script setup>`, raw inline HTML/SVG, and non-sandbox `html-live` execute directly in the document—use only for trusted notes you author.
   - Static offline export inlines local JS/CSS/images/fonts/SVG `<image>`/`@import` and emits explicit warnings for missing, remote, or dynamic ES-module imports.

---

## Pattern 1: Isolated ```` ```vue ```` Stepper Widget (Recommended Default)

Self-contained state and scoped CSS; does **not** activate Vue template compilation on surrounding Markdown prose.

````markdown
```vue
<template>
  <div class="stepper">
    <div class="tabs">
      <button v-for="(s, i) in stages" :key="i" :class="{ active: step === i }" @click="step = i">
        {{ i + 1 }}. {{ s.name }}
      </button>
    </div>
    <p class="desc">{{ stages[step].desc }}</p>
  </div>
</template>

<script setup>
import { ref } from 'vue'
const step = ref(0)
const stages = [
  { name: '编码', desc: '将输入序列映射为连续隐状态表示。' },
  { name: '注意', desc: '通过点积相似度动态分配上下文权重。' },
  { name: '聚合', desc: '按权重线性组合 Value 向量并输出。' },
]
</script>

<style scoped>
.tabs { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; }
.desc { margin: 0; color: var(--text-muted); font-size: 0.94rem; }
</style>
```
````

---

## Pattern 1B: Built-in Expandable Formula Derivation (` ```math-expand ` / `<math-expand>`)

Use whenever a formula is complex: keep the reading flow clean with the summary equation by default, and let the reader expand step-by-step calculations, symbol definitions (`terms`), and optional deeper justifications (`why`) inline—or click **放大** / double-click to auto-expand the full derivation inside the Lightbox.

- **Plain Markdown (zero JS / no `<script setup>` needed)**: use a ```` ```math-expand ```` (or alias ```` ```derivation ````) JSON fence (`note`, `why`, `desc`, and `takeaway` all support inline `$...$` KaTeX math):

````markdown
```math-expand
{
  "title": "自然梯度信任域推导",
  "tex": "\\Delta\\theta^\\star = -\\eta\\,(F + \\lambda I)^{-1} g",
  "terms": [
    { "symbol": "F(\\theta)", "name": "Fisher 信息矩阵", "desc": "局部概率分布流形的二阶曲率度量。" },
    { "symbol": "\\lambda I", "name": "Tikhonov 阻尼", "desc": "防止矩阵奇异并稳定高噪声更新。" }
  ],
  "steps": [
    {
      "title": "二阶展开 KL 散度约束",
      "tag": "泰勒近似",
      "tex": "D_{\\mathrm{KL}}(p_\\theta \\parallel p_{\\theta+\\Delta\\theta}) \\approx \\frac{1}{2}\\Delta\\theta^\\top F(\\theta)\\Delta\\theta",
      "note": "在 $\\Delta\\theta = 0$ 处零阶项与一阶项均为 $0$，主导曲率即 Fisher 度量 $F(\\theta)$。",
      "why": "因为 $\\mathbb{E}[\\nabla \\log p_\\theta] = 0$，一阶项自动消去。"
    }
  ],
  "takeaway": "用 $(F+\\lambda I)^{-1}$ 预条件把各方向曲率拉齐后再更新。"
}
```
````

- **Reactive Vue document (`<script setup>` or ```` ```vue ````)**: drop the globally registered `<math-expand>` component directly and bind `:tex`, `:steps`, `:terms`, and `takeaway` to live `computed(...)` refs so intermediate numerical calculations update with sliders.

---

## Pattern 2: Document-Wide Reactive Vue / MDX (`<script setup>`)

Use when prose numbers, SVG geometry, and reactive `<katex-math>` equations all reflect one live mathematical model (see `examples/interactive-explainer.md` in the MarkInk repository for a complete 2D quadratic valley example comparing GD vs Natural Gradient from a single simulation).

```markdown
<script setup>
const freq = ref(2)
const amp = ref(1.0)
const curve = computed(() =>
  Array.from({ length: 61 }, (_, i) => {
    const x = 30 + i * 9
    const y = 90 - amp.value * 55 * Math.sin((i / 60) * Math.PI * 2 * freq.value)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  }).join(' ')
)
const tex = computed(() => `y(t) = ${amp.value.toFixed(1)} \\sin(${freq.value} \\cdot 2\\pi t)`)
</script>

当前波形振幅为 **{{ amp.toFixed(1) }}**，周期数为 **{{ freq }}**：

<katex-math :tex="tex" display />

<div class="figure-block widget-frame" data-visual="widget" data-zoomable="true">
  <div style="display:flex;gap:20px;flex-wrap:wrap;margin-bottom:10px;font-size:0.86rem">
    <label>振幅 {{ amp.toFixed(1) }} <input type="range" v-model.number="amp" min="0.2" max="1.2" step="0.1"></label>
    <label>频率 {{ freq }} <input type="range" v-model.number="freq" min="1" max="5" step="1"></label>
  </div>
  <svg viewBox="0 0 600 180" style="width:100%;height:auto">
    <line x1="30" y1="90" x2="570" y2="90" stroke="var(--border-strong)" />
    <polyline :points="curve" fill="none" stroke="var(--accent)" stroke-width="2.4" stroke-linecap="round" />
  </svg>
</div>
```

---

## Pattern 3: Crisp Conceptual SVG Diagram (` ```svg `)

````markdown
```svg
<svg viewBox="0 0 720 190" xmlns="http://www.w3.org/2000/svg" font-family="inherit">
  <defs>
    <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 1 1.5 L 8.5 5 L 1 8.5" fill="none" stroke="var(--text-faint)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
    </marker>
  </defs>
  <rect x="24" y="55" width="170" height="80" rx="12" fill="var(--bg-widget)" stroke="var(--border-strong)"/>
  <text x="109" y="91" text-anchor="middle" font-size="14" font-weight="600" fill="var(--text-main)">Markdown 骨架</text>
  <text x="109" y="113" text-anchor="middle" font-size="12" fill="var(--text-muted)">结构 · 公式 · 双链</text>

  <line x1="194" y1="95" x2="262" y2="95" stroke="var(--text-faint)" stroke-width="1.6" marker-end="url(#arr)"/>

  <rect x="270" y="47" width="180" height="96" rx="12" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.3"/>
  <text x="360" y="89" text-anchor="middle" font-size="14" font-weight="600" fill="var(--accent)">SVG · Vue · HTML</text>
  <text x="360" y="111" text-anchor="middle" font-size="12" fill="var(--text-main)">图解 · 交互滑块 · 沙箱</text>

  <line x1="450" y1="95" x2="518" y2="95" stroke="var(--text-faint)" stroke-width="1.6" marker-end="url(#arr)"/>

  <rect x="526" y="55" width="170" height="80" rx="12" fill="var(--bg-widget)" stroke="var(--border-strong)"/>
  <text x="611" y="91" text-anchor="middle" font-size="14" font-weight="600" fill="var(--text-main)">可读化画布</text>
  <text x="611" y="113" text-anchor="middle" font-size="12" fill="var(--text-muted)">无截断 · 独立放大</text>
</svg>
```
````

---

## Pattern 4: Sandboxed External HTML Demo

```markdown
![[widgets/wave-embed.html|相位差实时波动叠加演示]]
```

- Runs inside `sandbox="allow-scripts"` (opaque origin) with automatic intrinsic-height resize.
- Opening **放大** promotes the widget into the Top Layer without reloading the iframe—slider and Canvas state remain intact.
- Exports offline as `srcdoc` with local CSS/JS/images inlined.

---

## Pattern 5: Section-Targeted Bi-Directional Links & Callouts

Write focused notes and cross-link specific sections (`[[research-report#3. 主要指标对比（三线表）|实验结果]]`): hovering or focusing a link reveals that exact target section's summary, and the target page automatically gains a contextual Backlinks entry jumping straight back to the citing section.
