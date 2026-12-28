---
name: qpaper
description: 'LaTeX and REVTeX manuscript engineering for physics/quantum papers: initialize templates (main, preamble, standalone/embedded S-numbered Supplemental Material, BibTeX), enforce font-family macros (\bb*/\bf*/\ca*/\rm*/\scr*) and mathtools vs physics bra/ket checks, typed labels and ref macros (\eref/\Eref/\thref/\fref/\sref), syntactic \cite vs \rcite/\rscite, BibTeX metadata hygiene, and TeX build verification. Triggers: 初始化论文模板、REVTeX 导言区、符号宏、标签与交叉引用、BibTeX 与文献引用、附录与补充材料、LaTeX 编译检查. Do NOT use for English narrative/rhetoric revision (use scientific-paper-writing), mathematical proof prose or Four-C proof audits (use math-writing), or live SyncTeX PDF preview (use tex-preview).'
license: MIT
metadata:
  author: iluluyu
  version: "0.4.0"
---

# QPaper: LaTeX & REVTeX Manuscript Engineering

Standalone LaTeX/REVTeX scaffolding, notation/citation hygiene, and build verification for physics and quantum-information manuscripts.

## Scope & Rule Priority

- **Owns**: REVTeX/LaTeX starter templates (`assets/`), font-family macros (`\bb*`/`\bf*`/`\ca*`/`\rm*`/`\scr*`), `mathtools` vs `physics` bra/ket checks, typed labels & ref macros (`\eref`, `\Eref`, `\thref`, `\fref`, `\sref`), syntactic `\cite` vs `\rcite`/`\rscite`, BibTeX metadata hygiene, End Matter & `S`-numbered Supplemental Material (`xr` `\externaldocument`), and LaTeX build verification.
- **Defers**: English narrative, structure & Fast/Learn revision → `scientific-paper-writing`; mathematical proof prose, formula-in-sentence grammar & Four-C proof audits → `math-writing`; live PDF SyncTeX review → `tex-preview`.
- **Priority**: (1) Target journal & user project conventions > (2) Existing consistent manuscript notation & labels > (3) `qpaper` defaults below. Genuine compilation, undefined-macro, or broken-reference errors always get fixed.

## Workflow (1 Task → At Most 1 Reference)

1. Inspect the target project's `AGENTS.md`, preamble, existing macros, and `.bib` files first; infer the task (init, macro/citation cleanup, SM setup, or build review) without unnecessary questions.
2. For short macro or citation fixes, **Core Defaults + Worked Example below require 0 extra reads**. Otherwise load **at most one** task reference:
   - Preliminaries setup, font macros, `\coloneqq`, upright operators & bra/ket → [macros-and-notation.md](references/macros-and-notation.md)
   - Syntactic citations, typed labels, ref macros, floats/tables & BibTeX → [citations-and-refs.md](references/citations-and-refs.md)
   - Letter structure, End Matter, embedded/standalone SM & build checklist → [manuscript-and-sm.md](references/manuscript-and-sm.md)
3. Inventory existing symbol macros and package interfaces (`mathtools` vs `physics`) before editing. Never fabricate citations, DOIs, or metadata.
4. Edit only what the task requires. When TeX tools are available, compile and check the log for undefined refs/citations, duplicate `hyperref` destinations, and overfull boxes; if unavailable, state explicitly that compilation was not verified.

## Core Defaults

- **Font families & operators**: Standardize `\bb*` (`\mathbb`), `\bf*` (`\mathbf`, `\bm` for bold Greek), `\ca*` (`\mathcal`), `\rm*` (`\mathrm`), `\scr*` (`\mathscr`) without hardcoding domain meanings. Use `\coloneqq` (`mathtools`) for definitions, `\DeclareMathOperator` for operators (`\tr`, `\spa`, `\supp`, `\diag`, `\rank`), and upright descriptive subscripts (`\|O\|_{\mathrm{sh}}`, `\mathrm{Cl}_n`) vs italic indices (`U_j`).
- **Bra/ket interface**: Never mix `physics`-style 1-arg `\braket{a|b}` with `mathtools`-style 2-arg `\braket{a}{b}`; check the preamble first.
- **Syntactic citations**: Use `claim~\cite{Key}` for parenthetical support; use `\rcite{Key}` (`Ref.~\cite{Key}`) or `\rscite{K1,K2}` (`Refs.~\cite{K1,K2}`) only in noun slots. Never write `Ref.~\rcite{Key}` or undefined citation macros.
- **Typed labels & ref macros**: Prefix new labels by type (`eq:`, `thm:`, `lem:`, `pro:`, `cor:`, `fig:`, `tab:`, `sec:`, `sup:`, `alg:`) in ASCII kebab-case while preserving existing working labels. Use semantic ref macros (`\eref`/`\Eref`, `\eqsref{a}{b}`, `\thref`, `\fref`/`\Fref`, `\sref`/`\Sref`), full names at sentence starts, and place float `\label` inside or after `\caption`.
- **Layout & SM**: Main text may use `\emph{Title}---` headings while SM uses `\section` with `S`-numbered counters and distinct `\theH...` `hyperref` anchors; adapt to target journal rules.

## Worked Example

**Before** (using `qpaper-preamble.tex` with `mathtools` 2-arg `\braket`):

```latex
As shown in Ref.~\rcite{Zhu17}, the overlap $\braket{\psi|\phi}$ satisfies (1).
Eq.~\eqref{eq:overlap} implies $tr(U\rho U^\dagger)$ is invariant under $Cl_n$.
```

**After**:

```latex
As shown in \rcite{Zhu17}, the overlap $\braket{\psi}{\phi}$ satisfies \eref{eq:overlap}.
\Eref{eq:overlap} implies $\tr(U\rho U^\dagger)$ is invariant under $\mathrm{Cl}_n$.
```

Fixes: removed duplicate `Ref.~` before `\rcite`; matched 2-arg `mathtools` `\braket{\psi}{\phi}`; replaced hardcoded `(1)` with `\eref{eq:overlap}` and sentence-start `Eq.~\eqref{...}` with `\Eref{eq:overlap}`; replaced italic `$tr$` / `$Cl_n$` with `\tr` and upright `\mathrm{Cl}_n`.

## Initialization & Assets

Paths are relative to **this `SKILL.md`'s directory**. Starter files live in [assets/](assets/) (`template_main.tex`, `qpaper-preamble.tex`, `template_supplement.tex`, `ref.bib`):

```bash
# QPAPER_SKILL = parent directory of this SKILL.md; PAPER = target manuscript directory
mkdir -p "$PAPER"
cp -i "$QPAPER_SKILL/assets/template_main.tex" "$PAPER/main.tex"
cp -i "$QPAPER_SKILL/assets/qpaper-preamble.tex" "$PAPER/qpaper-preamble.tex"
cp -i "$QPAPER_SKILL/assets/ref.bib" "$PAPER/ref.bib"
# Copy only when using a standalone SM (\externaldocument[main-]{main})
cp -i "$QPAPER_SKILL/assets/template_supplement.tex" "$PAPER/supplement.tex"
```

Never overwrite existing manuscript files without confirmation. Adjust `documentclass` and packages to the target journal rather than loading unused packages, topic macros, or fixed figure widths. Do not force physical sorting of `ref.bib`.
