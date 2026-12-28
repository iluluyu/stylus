# Citations, Labels, Cross-References & Floats

Load this file when cleaning up citations, BibTeX entries, typed labels, semantic ref macros, figures, tables, or optional algorithm blocks. Target journal conventions always take precedence.

## 1. Syntactic Citation Commands

Choose the citation command by its grammatical role in the sentence:

| Role in sentence | Command | Example |
| --- | --- | --- |
| Parenthetical support | `\cite{Key1,Key2}` | `Randomized measurements enable shadow estimation~\cite{HuangKP20,Zhu17}.` |
| Singular noun slot | `\rcite{Key}` (`Ref.~\cite{Key}`) | `The construction follows \rcite{Zhu17}.` |
| Plural noun slot | `\rscite{K1,K2}` (`Refs.~\cite{K1,K2}`) | `See \rscite{Zhu17,Webb16} for details.` |

- Never double-prefix (`Ref.~\rcite{Key}`), never hardcode bracketed numbers (`[1,2]`), and never emit undefined `\rcite`/`\rscite` macros—if the preamble lacks them, write `Ref.~\cite{Key}` or add the macro with permission.
- Prefer a nonbreaking space (`claim~\cite{Key}`) in new prose; place citations before or after punctuation according to the target journal.

## 2. Typed Labels & Sentence-Position Reference Macros

Use clean ASCII kebab-case describing mathematical meaning (not position) for new labels (`eq:shadow-norm`, `thm:sample-bound`). Preserve existing working labels rather than renaming them unnecessarily.

| Target | Prefix | Mid-sentence | Sentence-start |
| --- | --- | --- | --- |
| Equation | `eq:` | `\eref` → `Eq. (N)` | `\Eref` → `Equation (N)` |
| Two equations | `eq:` | `\eqsref{a}{b}` → `Eqs. (a) and (b)` | `Equations~\eqref{a} and~\eqref{b}` |
| Theorem | `thm:` | `\thref` → `Theorem N` | `\Thref` → `Theorem N` |
| Lemma | `lem:` | `\lref` → `Lemma N` | `\Lref` → `Lemma N` |
| Proposition | `pro:` | `\pref` → `Proposition N` | `\Pref` → `Proposition N` |
| Corollary | `cor:` | `\coref` → `Corollary N` | `Corollary~\ref{...}` |
| Figure | `fig:` | `\fref` → `Fig. N` | `\Fref` → `Figure N` |
| Table | `tab:` | `\tref` → `Table N` | `\Tref` → `Table N` |
| Section / SM sec. | `sec:` / `sup:` | `\sref` → `Sec. N` | `\Sref` → `Section N` |
| Algorithm | `alg:` | `Algorithm~\ref{...}` | `Algorithm~\ref{...}` |

- Verify plural-macro arity before use (`\eqsref{eq:a}{eq:b}` takes **two** arguments).
- Place `\label{sec:...}` only on numbered `\section` commands—unnumbered `\emph{Title}---` headings do not increment a section counter.

## 3. Float, Table & Algorithm Hygiene

- **Label placement**: Always put `\label{fig:...}` or `\label{tab:...}` **inside or immediately after** `\caption{...}` so it binds to the float counter.
- **Self-contained captions**: State (1) the plotted quantity, (2) axes and units, (3) state/observable/protocol and fixed parameters, (4) curve type (analytic, numerical, fit), and (5) error-bar or averaging meaning (only when statistical—never invent parameters).
- **Sizing**: Match readability, not rigid fractions—default to `width=\columnwidth` for single-column `figure` and `width=\textwidth` for two-column `figure*` (scaling down as needed). Ensure labels stay legible at print size and curves remain distinguishable in grayscale.
- **Tables**: Prefer clean `booktabs` (`\toprule`, `\midrule`, `\bottomrule`) without vertical rules; choose `table` vs `table*` by actual width, define abbreviations/units in the caption or footnotes, and leave already clean tables intact.
- **Algorithms**: Load `algorithm2e` only when the manuscript actually presents pseudocode; state inputs, outputs, sampling/loop bounds, and scaling parameters clearly.

## 4. Three-Layer BibTeX Discipline

Never conflate the three distinct layers of a bibliography entry:

1. **Citation key (source handle)**: Compact, readable `Surname + optional coauthor surname initials + YY` (e.g., `Zhu17`, `HuangKP20` where `K` = Kueng, `P` = Preskill; or concise `Elben20`). Pick concise or detailed style and keep new keys consistent; disambiguate same-author/same-year items with `a`/`b`. Key year need not equal final publication year—never infer metadata from a key.
2. **BibTeX metadata (`.bib` ground truth)**: Full verified names in `author = {Last, First and Last2, First2}` format (keep accents and hyphens); 4-digit `year = {2020}`; brace-protect proper nouns/acronyms in titles (`{Clifford}`, `{GHZ}`, `{SU}(d)`); uniform journal abbreviations (`Phys. Rev. Lett.`, `Phys. Rev. A`, `PRX Quantum`); full page ranges (`1050--1057`) or 6-digit APS article IDs preserving leading zeros (`062336`); update stale preprints to verified published records while keeping `eprint` when helpful.
3. **Rendered bibliography (`.bbl` output)**: Given-name initials (`H.-Y. Huang, R. Kueng, and J. Preskill`), bold volume, and truncation (`et al.`) belong to the bibliography style—never hand-abbreviate `author` fields or strip page ranges to mimic display output.

- Never fabricate entries, DOIs, or a placeholder `supp` entry when no Supplemental Material exists. Do not force physical sorting of `ref.bib`.
