# 预条件梯度下降与曲率直觉

> [!SUMMARY]
> 当目标函数在不同坐标方向上的曲率悬殊（条件数 $\kappa \gg 1$）时，普通梯度下降受最陡方向步长上限约束，只能在狭长山谷里来回锯齿振荡；引入阻尼预条件 $(H + \lambda I)^{-1}$ 后，等效坐标系被重新拉圆，更新方向直指极小值。

## 1. 为什么条件数 $\kappa$ 会拖慢收敛

考虑二维二次山谷 $f(\theta) = \frac{1}{2}\theta^\top H \theta$，其中 $H = \mathrm{diag}(1, \kappa)$ 且 $\kappa \ge 1$。普通梯度下降要求步长满足 $\eta < 2/\kappa$ 才能保持稳定，导致平坦方向每步仅收缩 $1 - \eta \approx 1 - \frac{2}{\kappa}$。展开下方推导查看阻尼预条件如何统一各向曲率：

```math-expand
{
  "title": "阻尼预条件更新的信任域推导",
  "tex": "\\Delta\\theta^\\star = -\\eta\\,(H + \\lambda I)^{-1} g_t",
  "terms": [
    { "symbol": "H", "name": "局部曲率矩阵", "desc": "二次模型中为 Hessian，在自然梯度中对应 Fisher 信息矩阵 $F(\\theta)$。" },
    { "symbol": "\\lambda I", "name": "Tikhonov 阻尼项", "desc": "在 $\\lambda \\to 0$ 时恢复纯牛顿步，在 $\\lambda \\to \\infty$ 时平滑退化为普通梯度下降。" },
    { "symbol": "g_t", "name": "当前梯度", "desc": "在 $\\theta_t$ 处的一阶梯度 $\\nabla f(\\theta_t) = H\\theta_t$。" }
  ],
  "steps": [
    {
      "title": "写下带二次阻尼的局部代理目标",
      "tag": "建模",
      "tex": "m_t(\\Delta\\theta) = f(\\theta_t) + g_t^\\top \\Delta\\theta + \\frac{1}{2}\\Delta\\theta^\\top (H + \\lambda I)\\Delta\\theta",
      "note": "加入 $\\frac{\\lambda}{2}\\|\\Delta\\theta\\|_2^2$ 相当于把单步位移限制在信任域内。",
      "why": "当 $H$ 含极小特征值或估计噪声时，未加阻尼的 $H^{-1}$ 会把噪声放大到发散。"
    },
    {
      "title": "对位移求一阶驻点",
      "tag": "求导",
      "tex": "\\nabla_{\\Delta\\theta} m_t(\\Delta\\theta) = g_t + (H + \\lambda I)\\Delta\\theta = 0 \\implies \\Delta\\theta^\\star = -(H + \\lambda I)^{-1} g_t",
      "note": "沿着第 $i$ 个特征方向，等效缩放因子变为 $\\frac{h_i}{h_i + \\lambda} \\in (0, 1)$。",
      "why": "当 $\\lambda \\ll 1$ 时各方向收缩率趋近一致，狭长山谷在预条件度量下变成近似圆形。"
    }
  ],
  "takeaway": "预条件的本质不是盲目放大步长，而是按局部曲率各向异性地重新校准尺度。"
}
```

## 2. 坐标度量变换流程

```svg
<svg viewBox="0 0 720 176" xmlns="http://www.w3.org/2000/svg" font-family="inherit">
  <defs>
    <marker id="sc-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 1 1.5 L 8.5 5 L 1 8.5" fill="none" stroke="var(--text-muted)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
    </marker>
  </defs>
  <rect x="20" y="42" width="184" height="92" rx="12" fill="var(--bg-widget)" stroke="var(--border-strong)"/>
  <text x="112" y="79" text-anchor="middle" font-size="14" font-weight="600" fill="var(--text-main)">各向异性山谷</text>
  <text x="112" y="103" text-anchor="middle" font-size="12" fill="var(--text-muted)">陡峭方向受 η &lt; 2/κ 限制</text>

  <line x1="204" y1="88" x2="262" y2="88" stroke="var(--text-muted)" stroke-width="1.6" marker-end="url(#sc-arr)"/>

  <rect x="270" y="34" width="184" height="108" rx="12" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.4"/>
  <text x="362" y="75" text-anchor="middle" font-size="14" font-weight="600" fill="var(--accent)">阻尼预条件</text>
  <text x="362" y="99" text-anchor="middle" font-size="12" fill="var(--text-main)">(H + λI)⁻¹ 校准曲率</text>
  <text x="362" y="120" text-anchor="middle" font-size="11" fill="var(--text-muted)">平衡收敛速度与稳定性</text>

  <line x1="454" y1="88" x2="512" y2="88" stroke="var(--text-muted)" stroke-width="1.6" marker-end="url(#sc-arr)"/>

  <rect x="520" y="42" width="180" height="92" rx="12" fill="var(--bg-widget)" stroke="var(--border-strong)"/>
  <text x="610" y="79" text-anchor="middle" font-size="14" font-weight="600" fill="var(--text-main)">近似各向同性步</text>
  <text x="610" y="103" text-anchor="middle" font-size="12" fill="var(--text-muted)">直接收敛至极小值</text>
</svg>
```

## 3. 交互式曲率对比

拖动条件数 $\kappa$ 与阻尼 $\lambda$，下方两条轨迹、到达阈值所需步数及末步残差均由**同一套二次型数值迭代**实时算出。

```vue
<template>
  <div class="sim-card">
    <div class="sim-head">
      <strong>2D 二次山谷轨迹对比：f(x, y) = ½(x² + κy²)</strong>
      <span class="badge">示意模型（非实验基准数据）</span>
    </div>
    <div class="controls">
      <label>条件数 κ = <b>{{ kappa }}</b>
        <input type="range" v-model.number="kappa" min="2" max="24" step="1" />
      </label>
      <label>阻尼 λ = <b>{{ damping.toFixed(2) }}</b>
        <input type="range" v-model.number="damping" min="0.05" max="4.0" step="0.05" />
      </label>
    </div>
    <svg viewBox="0 0 560 220" class="plot" role="img" aria-label="GD vs Preconditioned GD trajectory">
      <ellipse v-for="r in [0.45, 0.9, 1.35, 1.8]" :key="r"
        cx="280" cy="110" :rx="r * 120" :ry="(r * 120) / Math.sqrt(kappa)"
        fill="none" stroke="var(--border-strong)" stroke-dasharray="3 4" opacity="0.55" />
      <circle cx="280" cy="110" r="4" fill="var(--text-main)" />
      <polyline :points="sim.gdSvg" fill="none" stroke="var(--text-muted)" stroke-width="2" stroke-linejoin="round" />
      <polyline :points="sim.pgSvg" fill="none" stroke="var(--accent)" stroke-width="2.6" stroke-linejoin="round" />
      <circle :cx="sim.startSvg[0]" :cy="sim.startSvg[1]" r="4.5" fill="var(--accent)" />
    </svg>
    <div class="metrics">
      <span>普通 GD（最优步长 2/(κ+1)）：<b>{{ sim.gdSteps }}</b> 步达标，24 步残差 <b>{{ sim.gdLoss }}</b></span>
      <span class="accent-txt">预条件 GD：<b>{{ sim.pgSteps }}</b> 步达标，24 步残差 <b>{{ sim.pgLoss }}</b></span>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
const kappa = ref(12), damping = ref(0.35)
const sim = computed(() => {
  const k = kappa.value, lam = damping.value, maxIter = 24, tol = 1e-3, x0 = -1.65, y0 = 0.62
  const toSvg = (x, y) => [280 + x * 120, 110 - y * 120]
  const run = (stepFn) => {
    let x = x0, y = y0, reached = null
    const pts = [toSvg(x, y)]
    for (let t = 1; t <= maxIter; t++) {
      ;[x, y] = stepFn(x, y)
      pts.push(toSvg(x, y))
      if (reached === null && 0.5 * (x * x + k * y * y) < tol) reached = t
    }
    const loss = 0.5 * (x * x + k * y * y)
    return {
      svg: pts.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(' '),
      steps: reached === null ? `>${maxIter}` : String(reached),
      loss: loss < 1e-4 ? loss.toExponential(1) : loss.toFixed(4),
    }
  }
  const etaGd = 2 / (k + 1)
  const gd = run((x, y) => [x - etaGd * x, y - etaGd * k * y])
  const pg = run((x, y) => [x - x / (1 + lam), y - (k * y) / (k + lam)])
  return { startSvg: toSvg(x0, y0), gdSvg: gd.svg, gdSteps: gd.steps, gdLoss: gd.loss, pgSvg: pg.svg, pgSteps: pg.steps, pgLoss: pg.loss }
})
</script>

<style scoped>
.sim-card { padding: 14px 16px; border: 1px solid var(--border-strong); border-radius: 12px; background: var(--bg-widget); }
.sim-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; font-size: 0.92rem; }
.badge { font-size: 0.76rem; padding: 2px 8px; border-radius: 999px; background: var(--accent-soft); color: var(--accent); }
.controls { display: flex; gap: 20px; flex-wrap: wrap; font-size: 0.86rem; margin-bottom: 10px; }
.controls label { display: flex; align-items: center; gap: 8px; }
.plot { width: 100%; height: auto; display: block; border-radius: 8px; }
.metrics { display: flex; flex-direction: column; gap: 4px; margin-top: 8px; font-size: 0.85rem; color: var(--text-muted); }
.accent-txt { color: var(--accent); }
</style>
```

## 4. 方法特性对比（三线表）

| 方法 | 单步更新方向 | 梯度范数控制 | 适用条件数范围 |
|---|---|---|---|
| 普通梯度下降 (GD) | $-g_t$ | 依赖 $ \|g_t\|_2 $ 与全局步长 $\eta$ | $\kappa$ 接近 $1$ |
| 阻尼预条件 GD | $-(H + \lambda I)^{-1} g_t$ | 在曲率度量下归一化 $ \|g_t\|_{(H+\lambda I)^{-1}} $ | 中高条件数（$\kappa \gg 1$） |
| 纯牛顿法 ($\lambda = 0$) | $-H^{-1} g_t$ | 要求 $H \succ 0$ 且无噪声 | 局部强凸区域 |

<details>
<summary>展开注释：为什么上表在 GFM 中使用转义竖线</summary>

在 Markdown 表格单元格内书写范数符号时，未转义的 `|` 会被解析为列分隔符，因此需写成 `$\|g_t\|_2$` 以同时保证 GFM 表格与 KaTeX 正确渲染。

</details>
