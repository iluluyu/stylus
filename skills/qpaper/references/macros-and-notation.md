# Macros, Notation & Preamble Setup

Load this file when setting up a preamble, auditing symbol macros, normalizing upright operators/subscripts, or checking Dirac bra/ket interfaces. Target journal rules and existing consistent project conventions always take precedence.

## 1. Compact Preliminaries Paragraph

Open the technical framework with one clean paragraph that establishes ambient spaces, operator classes, norms, and standing defaults so downstream theorems stay uncluttered:

> *Throughout, let $\caH = \bbC^d$ be a $d$-dimensional Hilbert space and $\caL(\caH)$ the space of linear operators on $\caH$, equipped with the Hilbert–Schmidt inner product $\langle A, B \rangle \coloneqq \tr(A^\dagger B)$. Henceforth, observables are assumed traceless unless stated otherwise.*

## 2. Definitional `\coloneqq` vs Propositional `=`

Load `mathtools` (included in [qpaper-preamble.tex](../assets/qpaper-preamble.tex)) and distinguish assignment from assertion:

- Use `\coloneqq` (`:=`) when introducing a symbol, norm, map, or local shorthand (`P \coloneqq \proj{\psi}`).
- Reserve `=` for identities, equations, and deduced relations (`P^2 = P`).

## 3. Font-Family Macro Convention

Before adding or editing macros, inventory the project's existing preamble into a small `Object -> Meaning -> Font -> Macro` table. Standardize **font families** without hardcoding domain-specific letter meanings:

| Prefix | Expansion | Typical roles | Notes |
| --- | --- | --- | --- |
| `\bb*` | `\mathbb` | Fields, number sets, expectation (`\bbC`, `\bbF`, `\bbN`, `\bbZ`, `\bbE`) | Define meaning in text on first use |
| `\bf*` | `\mathbf` | Upright bold vectors (`\bfx`, `\bfy`) | Use `\bm{...}` (`bm` pkg) for bold Greek |
| `\ca*` | `\mathcal` | Spaces, maps, ensembles, order (`\caH`, `\caM`, `\caE`, `\caO`) | Keep one letter per concept |
| `\rm*` | `\mathrm` | Upright constants & differentials (`\rmi`, `\rmd`, `\rme`) | Avoid redefining `\rme` inconsistently |
| `\scr*` | `\mathscr` | Secondary script classes (`\scrS`, `\scrT`) | Add `mathrsfs` only when actually used |
| `\fk*` | `\mathfrak` | Lie algebras / special families (`\fkA`, `\fkB`) | Add only if needed by the manuscript |

- Do not preload unused topic-specific macros (`\GHZ`, `\Stab`, `\Pauli`) into a generic preamble.
- Never silently change an existing macro's expansion (e.g., `\rk` expanding to `\mathrm{rk}` vs `rank`) without checking every call site.

## 4. Upright Operators & Descriptive Subscripts

- Declare multi-letter mathematical operators with `\DeclareMathOperator` so they render upright with proper spacing:

```latex
\DeclareMathOperator{\tr}{tr}
\DeclareMathOperator{\spa}{span}
\DeclareMathOperator{\supp}{supp}
\DeclareMathOperator{\diag}{diag}
\DeclareMathOperator{\rank}{rank}
```

- Check for collisions before adding operators (for example, `physics` already defines `\tr` and `\rank`).
- Typeset multi-letter named objects and descriptive labels/subscripts upright—never as italicized products of variables:
  - **Good**: `\|O\|_{\mathrm{sh}}`, `\caE_{\mathrm{SIC}}`, `\caL_0^{\mathrm{H}}`, `\mathrm{Cl}_n` (or a project macro `\Cl_n`).
  - **Bad**: `\|O\|_{sh}`, `\caE_{SIC}`, `$Cl_n$`.
- Keep running variable indices italic: `U_j`, `\phi_i`, `d_k`.

## 5. Dirac Bra/Ket & Operator Inner-Product Hygiene

Two common LaTeX interfaces are **mutually incompatible**—always inspect the preamble first and never mix them:

| Interface | Preamble | Syntax | Rule |
| --- | --- | --- | --- |
| `mathtools` paired delimiters (default in `qpaper-preamble.tex`) | `\DeclarePairedDelimiter`, `\DeclarePairedDelimiterX` | `\ket{\psi}`, `\bra{\psi}`, `\braket{\psi}{\phi}` (2 args), `\proj{\psi}` | Do **not** load `physics`; never write `\braket{a|b}` |
| `physics` package (existing project) | `\usepackage{physics}` | `\ket{\psi}`, `\bra{\psi}`, `\braket{a|b}` (1 arg with `|`) | Keep existing project syntax; do not overwrite with 2-arg `\braket` |

- Plain expectation values `\langle A \rangle` or `\langle A, B \rangle` remain valid under either interface.
- Define vectorized double-Dirac macros (`\dket{A}`, `\dbra{A}`, `\dbraket{A}{B}`) only when Liouville-space or superoperator calculations require them.
- Keep decorations (`\hat`, `\bar`, `\tilde`) on the object's original font and state each decoration's meaning at first use.
