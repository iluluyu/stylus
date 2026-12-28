# Python Data Plots: Catalog & Full API (`scifig`)

```python
import sys; sys.path.insert(0, "<skill>/scripts")   # bundled standalone script needs no path
import scifig as sf
```
Modules: `style` (profiles, sizes, panel labels) · `palette`/`color` · `plots` · `export` (save) · `lint` (matplotlib) ·
`pdflint` · `typstbuild` · `svgtools` · `bundle`. Every chart draws into an existing `ax` and returns its artists so
you can keep layering. Typst twin: `scripts/scifig.typ` (`typst-schematics.md`).

## 1. Quick Chooser

| Reader compares | First choice | Alternative |
|---|---|---|
| Progress over time / iterations | `convergence` (with bands) | small multiples (one panel per task) |
| Overall performance over many problems | `performance_profile` | `cd_diagram` (many datasets), `heatmap` (dataset × method) |
| Two conflicting objectives | `pareto` / `tradeoff` | labeled scatter |
| Component contributions | `ablation` dot plot | table |
| Few methods on few datasets | gain-over-baseline `grouped_bars` | dot plot + CI |
| 2-D hyperparameter sweep | `heatmap` | contour |
| Intuitive behavioral difference | `landscape` + trajectories | schematic (`typst-schematics.md`) |
| Run-to-run variability | `dist` | `convergence` bands |
| Scaling laws / complexity | log-log plot + `slope_triangle` | `rate_guide` |

## 2. Core Setup, Layout, Color & Save API

### Style & Layout (`scifig.style`)
| Function | Description |
|---|---|
| `sf.use(journal="nature", font=None, **rc)` | Activate a journal profile (`nature`/`aps`[`prl`/`pra`–`pre`/`prx`/`prresearch`/`rmp`]/`science`/`cell`/`pnas`/`ieee`/`neurips`[`iclr`]/`icml`/`cvpr`[`iccv`/`eccv`]). Resets rcParams; sets font, sizes, line widths, palette, editable SVG export; keeps TeX sub/superscripts above journal min. Call once at script top. |
| `sf.journal()` | Active `Journal` (`.widths` mm, `.max_height`, `.font`, `.small`, `.min_font`, `.label`…). |
| `sf.figsize(width="single", height=None, aspect=None)` | Returns inches. `width`: `"single"`/`"onehalf"`/`"double"` or mm; `height` in mm. |
| `sf.subplots(nrows=1, ncols=1, width=..., height=..., **kw)` | `plt.subplots` at physical size + constrained layout. |
| `sf.mosaic("ab;cd", width="double", height=110, **kw)` | `plt.subplot_mosaic`, returns `(fig, {"a": ax, ...})`. `"aab;cde"` spans 2 cols; `gridspec_kw={"width_ratios": [...]}` for ratios. |
| `sf.panel_labels(fig, axes, labels=None)` | Bold a/b/c (uppercase for Science/Cell): left-aligned per column, top-aligned per row, then freezes layout. **Call after all plotting, before `save`.** `axes` may be the mosaic dict. |
| `sf.export_mplstyle(path, "nature")` | Write a `.mplstyle` for scripts outside scifig (`plt.style.use(path)`). |

### Color (`scifig.palette` — full palette table & CVD details in `color-and-postedit.md`)
| Function | Description |
|---|---|
| `sf.method_colors(names, highlight=None, scheme="accent")` | Method → color. `highlight` gets accent (vermillion `#CF5B2A`), others color-blind-safe; `scheme="gray"` makes baselines grey (pair with direct labels); `"categorical"` = no emphasis. **Call once per paper; reuse.** |
| `sf.palette(name="scifig", n=None)` | Palettes: `scifig` (default), `okabe_ito` (Nature's recommendation), `tol_bright`, `tol_vibrant`, `tol_muted`. |
| `sf.cmap(name)` | Colormaps: `seq`, `seq_warm`, `div` (centered), `landscape`, `landscape_warm`, `viridis`/`cividis`… Rejects `jet`/`rainbow`. |
| `sf.palette_report(colors)` | Min CIEDE2000 under normal/deutan/protan/tritan/grayscale + contrast on white. Validate custom colors with it. |
| `sf.tint(c, t)` / `sf.shade(c, t)` / `sf.mix(a, b, t)` / `sf.readable(c)` | Lighten, darken, mix, darken until text-readable (contrast ≥ 4.5). Constants: `sf.NEUTRALS["500"]`, `sf.INK`, `sf.ACCENT`. |

### Saving, Linting & Bundling (`export`, `lint`, `pdflint`, `bundle`)
| Function / Command | Description |
|---|---|
| `sf.save(fig, "out/fig2", formats=("svg","pdf","png"), png_dpi=300, lint=True)` | Assigns readable SVG ids (`panel-a`, `a-line-ours`, `a-band-ours`…), strips extra clip groups, keeps `<text>`, merges mathtext per-glyph tspans, transparent SVG/PDF, white PNG preview; prints lint. Returns `{"paths", "issues", "size_mm"}`. |
| `sf.lint_figure(fig)` → `[Issue]`; `sf.report(issues)` | Checks text overlap/clipping, font sizes (incl. sub/superscripts), text on lines/markers, legend/inset over data, default colors, raster heatmaps, column width, contrast, hue count, dense ticks. |
| `sf.lint_pdf("fig.pdf", journal="nature")` → `(issues, stats)` | Audits any finished PDF (width/height, fonts/sizes, clipping, text overlap, lines through text, contrast, hues, rasters; needs `pdfplumber`). |
| `python3 <skill>/scripts/check.py fig.{py,typ,pdf,svg} [--out DIR] [--strict] [--cvd] [--journal prl]` | Build/execute/render + audit any figure (auto-uses `uv run` for `.py` when needed; `--cvd` writes color-blind/grayscale preview). Exit code 1 on ERRORs (or WARNs with `--strict`). |
| `python <skill>/scripts/bundle.py fig2.py [-o out.py]` | Writes `standalone/fig2.py` with scifig modules (and `scifig.typ` if `typst_figure`/`compile_typst` used) embedded so the single script runs anywhere. |

*Mixed schematic + data figures*: see `sf.typst_figure`, `sf.compile_typst`, and `sf.library_source` in `layout-and-journals.md`.

### Typical Multi-Panel Skeleton
```python
sf.use("nature")
colors = sf.method_colors(METHODS, highlight="Ours")
fig, axd = sf.mosaic("abc;def", width="double", height=112)
sf.convergence(axd["a"], runs, x=t, colors=colors, highlight="Ours", logx=True)
...
sf.panel_labels(fig, axd)            # last layout step
sf.save(fig, "figures/fig2")         # read lint, then Read figures/fig2.png
```
Plain matplotlib calls work seamlessly after `sf.use()`. Always pull colors from `colors`, avoid hand-setting font sizes
(use rcParams defaults), and use `fontsize=sf.journal().small` for secondary annotations.

## 3. Chart Types & Exact Signatures (`scifig.plots`)

### 1. Convergence / training curves — `sf.convergence`
```python
sf.convergence(ax, data, x=None, *, colors, highlight, band="iqr"|"ci95"|"std"|"minmax"|None,
               center="median"|"mean", logy=True, logx=False, labels="direct"|"legend"|None,
               xlabel, ylabel, lw=1.0, lw_highlight=1.6, band_alpha=0.16, linestyles=None)
```
- **Use for** optimization error or train/val loss vs iterations, function evaluations, or wall-clock time.
- `data`: `{method: (n_seeds, n_steps)}`; `x` may be a dict (per-method wall-clock axis).
- `band="iqr"` (median + IQR) is most robust for heavy-tailed/log-scale curves; `band="ci95"` for mean + 95% CI. State `n` and band definition in the caption.
- Error quantities almost always need `logy=True`; add `logx=True` when steps span orders of magnitude.
- **Fair comparison**: when per-iteration cost differs (second-order, variance reduction), also plot vs wall-clock time or gradient evaluations.
- Method names sit at line ends (`labels="direct"`); highlight is bold and thicker. For noisy runs, EMA-smooth (and note in caption) or draw raw faint + smoothed solid.

### 2. Rate guides & scaling laws — `sf.rate_guide` / `sf.slope_triangle`
```python
sf.rate_guide(ax, order=1, x0=None, y0=None, x1=None, label=None, where="below"|"above")
sf.slope_triangle(ax, x0, y0, slope, width_dec=0.4, label=None, flip=False)
# Example: sf.rate_guide(ax, order=1, x0=2, x1=200, y0=0.3); sf.slope_triangle(ax, x0=20, y0=1e-3, slope=-2)
```
- **Use for** theoretical rates ($O(1/t)$, $O(1/t^2)$, linear) or log-log scaling laws (runtime vs size, error vs samples).
- Keep the guide below curves without crossing data (lint checks `text-on-data`); labels align along the slope. For discrete sizes, use `ax.plot(..., marker="o")` with `method_colors`.

### 3. Performance profile — `sf.performance_profile`
```python
sf.performance_profile(ax, T, names, *, tau_max=None, colors, highlight, labels="direct")
```
- **Use for** solver efficiency + robustness over benchmark suites (CUTEst, LIBSVM; Dolan & Moré 2002).
- `T`: `(n_problems, n_solvers)` cost (time/iters/evals); failures = `np.inf`. Uses a $\log_2$ x axis.
- Caption should explain both readouts: value at $\tau=1$ = fraction fastest (efficiency); right end = fraction solved (robustness). With < ~20 problems use a table or dot plot instead.

### 4. Pareto front & accuracy–cost trade-off — `sf.pareto` / `sf.tradeoff`
```python
sf.pareto(ax, points, *, minimize=(True, False), colors, highlight, fronts=True,
          show_dominated=True, labels="direct", xlabel, ylabel, better=True)
sf.tradeoff(ax, items, *, colors, highlight, logx=True, size_range=(12, 120), better="upper left",
            xlabel, ylabel, label_offsets=None, size_key=None)
```
- **Use for** multi-objective sweeps (`pareto`: step fronts, dominated points faded) or 1 point/method (`tradeoff`: `{"Ours": (x, y, size), ...}`, area = 3rd variable; always supply `size_key` legend).
- Place the "Better" arrow in empty space (lint checks point overlap).

### 5. Loss landscape + trajectories — `sf.landscape`
```python
sf.landscape(ax, f, xlim, ylim, trajectories=None, *, n=300, levels=14, log=True, cmap="landscape",
             lines=True, optimum=None, colors, highlight, markevery=None, arrows=2,
             legend="lower right"|"outside"|None, cbar=False, cbar_label=None, equal=True)
```
- **Use for** visualizing optimizer behavior (oscillation, overshoot, preconditioned straight paths) in Figure 1/2.
- `f(X, Y)` vectorized or `(X, Y, Z)` grid; `trajectories = {method: (steps, 2)}`. Vector contour polygons (no raster).
- Light `landscape` cmap lets colored paths pop; `log=True` exposes valleys. Good test functions: ill-conditioned rotated quadratic ($\kappa \in [10, 50]$, 30–40°), Rosenbrock, Beale, saddles.
- With `equal=True`, match `xlim`/`ylim` ratio to the panel aspect ratio to avoid shrinking and excess whitespace. Start = hollow circle, end = filled circle, optimum = star; put `legend` in an empty corner or `"outside"`.

### 6. Ablation — `sf.ablation`
```python
sf.ablation(ax, names, values, err=None, *, ref=0, delta=True, fmt="{:+.1f}", xlabel="Score")
```
- Horizontal dot plot with CIs, dashed reference at `names[ref]` (full model on top), and right-hand $\Delta$ column. Less ink than bars and needs no zero baseline. Order rows by $\Delta$ or logical group, baseline last.

### 7. Benchmark bars — `sf.grouped_bars`
```python
sf.grouped_bars(ax, categories, values, err=None, *, colors, highlight, ylabel, value_labels=False,
                fmt="{:.1f}", legend=True, ylim=None)   # bars start at 0, enforced
# Gain over baseline when absolute scores are close:
gain = {m: acc[m] - acc["SGD"] for m in methods if m != "SGD"}
sf.grouped_bars(ax, datasets, gain, err=err, colors=colors, highlight="Ours",
                ylabel="Gain over SGD (pp)", value_labels=True, fmt="{:+.1f}")
```
- Bars **must start at 0** (tool rejects `baseline != 0`). For tight scores (92.1 vs 92.9), plot gain over baseline or switch to a dot plot / table.
- ≤ 5 bars/group; > 6 datasets → heatmap or dot plot. Enable `value_labels` only when exact readout matters.

### 8. Hyperparameter sensitivity — `sf.heatmap`
```python
sf.heatmap(ax, M, xlabels, ylabels, *, cmap="seq", center=None, vmin, vmax, annotate=True,
           fmt="{:.2f}", best="max"|"min"|None, cbar=True, cbar_label=None, xlabel, ylabel, square=True)
```
- Vector `pcolormesh` cells with white separators and auto black/white text; `best` outlines the optimum cell.
- For signed values (delta vs baseline), pass `center=0` for the symmetric blue–white–orange diverging map.

### 9. Ranking across datasets — `sf.cd_diagram`
```python
ranks = dict(zip(methods, sf.average_ranks(scores, higher_is_better=True)))  # 1 = best
sf.cd_diagram(ax, ranks, n_datasets, *, alpha=0.05, highlight=None, show_values=True, valign="top")
sf.critical_difference(k, n_datasets, alpha=0.05)
```
- Friedman + Nemenyi CD diagram (Demšar 2006); thick bars join statistically indistinguishable methods. Needs ≳ 10 datasets; panel height ≈ `14 + 3.5 * ceil(k / 2)` mm.

### 10. Per-seed distributions — `sf.dist`
```python
sf.dist(ax, data, *, colors, highlight, jitter=0.13, box=True, ylabel=None, rotate=0)
```
- Box (median + IQR) + jittered raw points; for $n < 20$, raw points are far more honest than violins.

### 11. Zoomed inset — `sf.inset_zoom`
```python
axins = sf.inset_zoom(ax, xlim=(0, 12), ylim=(0.25, 2.6), bounds=(0.1, 0.06, 0.34, 0.3))
sf.convergence(axins, sub_runs, x=sub_x, colors=colors, labels=None, xlabel="", ylabel="")
```
- Place in empty space (lint checks `inset-on-data`); keep inset tick labels ≥ 6 pt so exponent superscripts stay ≥ 5 pt.

### 12. Layout & Annotation Helpers
```python
sf.direct_labels(ax, items=[(text, x, y, color), ...], side="right")         # collision-free end labels
sf.better_arrow(ax, "upper left"|"upper right"|"lower left"|"lower right", text="Better")
sf.tidy_log(ax)                                                               # remove minor-tick label clutter
```

## 4. Chart Don'ts
- Dual y axes (readers misread correlation) → use two stacked panels sharing x.
- Pie charts, 3D charts, radar charts (unless explicitly required by the venue).
- Color for > 6 categories; triple-encoding (color + linestyle + marker) of unrelated variables.
- Legends covering data; > 7 tick labels; scientific-notation offset text (`1e-3` at axis end) → rescale units or use log axis.
- Different colors for the same method across figures in the same paper.
