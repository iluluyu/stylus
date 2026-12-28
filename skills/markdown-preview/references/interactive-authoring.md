# Interactive & Visual Authoring Guide

Use this reference when turning dense papers, technical specs, proofs, or study notes into fast-to-understand visual canvases in `markdown-preview`. For a complete runnable file combining these primitives, see [../examples/showcase.md](../examples/showcase.md).

## Design Principles (Apple-Minimal · KISS · Scientific Honesty)

1. **Content first, chrome invisible**:
   - Let diagrams, formulas, and prose sit directly on a clean canvas with generous whitespace in both light and dark modes.
   - Prefer CSS theme tokens (`var(--text-main)`, `var(--text-muted)`, `var(--bg-widget)`, `var(--border-strong)`, `var(--accent-soft)`, `var(--accent)`) over hardcoded light-only hex fills in custom SVGs and Vue widgets.
   - Keep figures, HTML, and Vue aligned with the reading column by default, make controls wrap, use responsive SVG `viewBox`es, and avoid fixed minimum widths; add `wide-block` only when a dense visual genuinely needs extra width (e.g. `class="figure-block widget-frame wide-block"`).
   - Reserve subtle tinted containers (`widget-frame`) for truly interactive controls, pairing calm neutrals with one primary accent (`var(--accent)`).
2. **One model, one source of truth**: Interactive controls exist to teach *causality*. Derive every plotted trajectory, displayed metric, step count, and reactive formula from the **exact same calculation**—never hardcode independent heuristic curves that contradict the text. Explicitly label toy models so readers never mistake them for benchmark data.
3. **Choose the lightest tool that makes the concept click**:
   - Static comparison → booktabs three-line table or `> [!SUMMARY]` callout.
   - Structural / architectural flow → crisp ```` ```svg ```` diagram (explicit `viewBox` with ≥ 16px internal margin) or ```` ```mermaid ````.
   - Local interactive explainer (tabs, steppers, calculators) → isolated ```` ```vue ```` SFC fence (never alters `{{ }}` in surrounding prose).
   - Document-wide linked parameters (prose + SVG + `<katex-math>` updating together) → `<script setup>` in the Markdown document.
   - Heavy Canvas / WebGL / standalone demo → external `![[demo.html|Caption]]` (runs in an isolated `sandbox="allow-scripts"` iframe with automatic intrinsic-height resize and offline `srcdoc` export).
4. **Trust & offline boundaries**:
   - External `.html` embeds and `html-live sandbox` run in opaque-origin `sandbox="allow-scripts"` iframes and cannot access localhost `/_source` or `/_annotations`.
   - Vue SFC islands, document-level `<script setup>`, raw inline HTML/SVG, and non-sandbox `html-live` execute directly in the document—use only for trusted notes you author.
   - Static offline export (`markink build`) inlines local JS/CSS/images/fonts/SVG `<image>`/`@import` and emits warnings for missing, remote, or dynamic ES-module imports.

> **Vue import rule**: Inside an isolated ```` ```vue ```` SFC fence, explicitly write `import { ref, computed } from 'vue'`. Inside a document-level `<script setup>` block, `ref`, `computed`, and `watch` are auto-imported from the global Vue runtime (no import line needed).

---

## Pattern 1: Isolated ```` ```vue ```` Stepper Widget (Recommended Default)

Self-contained state and scoped CSS; does **not** activate Vue template compilation on surrounding Markdown prose. Always include explicit `import { ref, computed } from 'vue'` inside ```` ```vue ```` fences.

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

## Pattern 2: Built-in Expandable Formula Derivation (```` ```math-expand ```` / `<math-expand>`)

Keep the reading flow clean with the summary equation by default, and let readers expand step-by-step derivations, symbol breakdowns (`terms`), and optional deeper justifications (`why`) inline—or click **放大** / double-click to auto-expand inside the Lightbox.

- **Plain Markdown (zero JS)**: use a ```` ```math-expand ```` (or alias ```` ```derivation ````) JSON fence (`note`, `why`, `desc`, and `takeaway` all support inline `$...$` KaTeX math):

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

- **Reactive Vue document (`<script setup>` or ```` ```vue ````)**: use the globally registered `<math-expand>` component directly and bind `:tex`, `:steps`, `:terms`, and `takeaway` to live `computed(...)` values so intermediate numerical results track sliders.

---

## Pattern 3: Document-Wide Reactive Vue / MDX (`<script setup>`)

Use when prose numbers, SVG geometry, and reactive `<katex-math>` equations all reflect one live mathematical model. Unlike isolated ```` ```vue ```` fences, document-level `<script setup>` auto-imports `ref`, `computed`, and `watch` from the global Vue runtime. (For a full causal optimization comparison widget, see [../examples/showcase.md](../examples/showcase.md).)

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

## Pattern 4: Crisp Conceptual SVG Diagram (```` ```svg ````)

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

## Pattern 5: Sandboxed External HTML Demo (`![[...]]`)

For self-contained Canvas/WebGL demos or standalone HTML files in the same workspace, embed with wiki syntax (or inline with ```` ```html-live sandbox ````):

```markdown
![[demo-wave.html|相位差实时波动叠加演示]]
```

```markdown
```html-live sandbox
<div style="font: 14px/1.5 system-ui; padding: 12px;">
  <label>Phase <input id="p" type="range" min="0" max="360" value="45"> <span id="v">45°</span></label>
</div>
<script>
  const p = document.getElementById('p'), v = document.getElementById('v');
  p.oninput = () => { v.textContent = p.value + '°'; };
</script>
```
```

- Runs inside `sandbox="allow-scripts"` (opaque origin) with automatic intrinsic-height resize and `markink-theme` light/dark synchronization.
- Opening **放大** promotes the widget into the Top Layer without reloading the iframe—slider and Canvas state remain intact.
- Exports offline via `markink build` as `srcdoc` with local CSS/JS/images inlined.

---

## Pattern 6: Section-Targeted Bi-Directional Links & Callouts

When organizing a multi-file note directory, cross-link specific sections using `[[Note#Heading|Label]]` (for example, linking directly to a section in [../examples/showcase.md](../examples/showcase.md) as `[[showcase#3. 交互式曲率对比|曲率交互对比]]`). Hovering or focusing the link shows a peek card for that exact section, and the target document automatically gains a contextual Backlinks entry jumping straight back to the citing passage.
