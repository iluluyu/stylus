# Manuscript Layout, Supplemental Material & Build Verification

Load this file when structuring an APS/REVTeX Letter, configuring End Matter / Supplemental Material (SM), setting up cross-file `xr` builds, or running a pre-submission LaTeX review.

## 1. APS/REVTeX Letter Structure

- **Main-text flow**: `Abstract` → `\emph{Introduction}---` → core technical `\emph{...}---` topic paragraphs → `\emph{Summary and outlook}---` → `\emph{Acknowledgments}---` → `\bibliography{ref}` → optional End Matter / SM.
- **Main-text theorems & pointers**: State results crisply and unpack each theorem immediately in 1–3 physical or scaling sentences. Defer lengthy proofs via exact pointers (`see End Matter` or `Supplemental Material (SM), Sec.~S2`); spell out *Supplemental Material (SM)* at first mention.

## 2. Three Appendix & Supplement Layouts

Choose **one** layout matching the target journal; never duplicate the same material in both embedded and standalone SM.

### Option A — End Matter + Embedded `S`-Numbered SM (single `.tex` file)

All labels resolve in one pass. When the embedded SM prints `\tableofcontents`, wrap `\bibliography{ref}` to keep references out of the SM TOC, switch to `\onecolumngrid`, and call `\qpaperSupplementNumbering` (from [qpaper-preamble.tex](../assets/qpaper-preamble.tex)) so both visible `S` counters (`\the...`) and `hyperref` anchors (`\theH...`) reset cleanly while page numbers stay consecutive:

```latex
\let\origaddcontentsline\addcontentsline
\renewcommand{\addcontentsline}[3]{}
\bibliography{ref}
\let\addcontentsline\origaddcontentsline

\clearpage
\onecolumngrid
\qpaperSupplementNumbering
\begin{center}
  \textbf{\large Manuscript Title: Supplemental Material}
\end{center}
\tableofcontents
\section{Proof of Theorem~1}\label{sup:proof-thm1}
```

### Option B — Standalone `supplement.tex` (`xr` cross-file references)

Start from [template_supplement.tex](../assets/template_supplement.tex), which loads `\usepackage{xr}` and `\externaldocument[main-]{main}` so main-text targets are cited as `\eref{main-eq:example}` and `\thref{main-thm:projector}` without colliding with local SM labels. Compile `main.tex` first so `main.aux` exists (update the `\externaldocument` path if `main.tex` is renamed or `-outdir` is used):

```bash
latexmk -pdf -interaction=nonstopmode -halt-on-error main.tex
latexmk -pdf -interaction=nonstopmode -halt-on-error supplement.tex
```

Decide bibliography ownership explicitly: either share the main bibliography (add targeted `\nocite{Key1,Key2}` in `main.tex` for SM-only entries—never blind `\nocite{*}`) or compile a dedicated bibliography in `supplement.tex`.

### Option C — Standard `\appendix` (long articles)

For full-length articles (PRA, PRX, JMP), use native `\appendix` with `\section{...}` rather than manual `\emph{Appendix A}---` headings. If a journal requires manual `A`/`B` resets, reset both `\theequation` and `\theHequation` for each appendix to prevent duplicate `hyperref` destinations.

## 3. Pre-Submission LaTeX Build Checklist

Audit strictly LaTeX engineering in priority order **Correct > Clear > Consistent > Concise** (English prose belongs to `scientific-paper-writing`; proof rigor belongs to `math-writing`):

- **Correct**: Every macro is defined; zero `physics`/`mathtools` bra/ket mixing; labels are unique; float `\label` sits inside or after `\caption`; ref macros match target type and arity (`\eqsref{a}{b}`); every `\cite` key is verified in `.bib` with `{...}` title-case protection; standalone SM `.aux` resolves; TeX log shows 0 errors and no `Undefined control sequence`, undefined citations/references, `multiply-defined` labels, duplicate `hyperref` destinations, or severe `Overfull \hbox`. If TeX tools are unavailable, state explicitly that compilation was not verified.
- **Clear**: Preamble macros are grouped by font family with brief comments; SM is spelled out at first mention; figure file paths exist and captions match text symbols/units; SM build order and bibliography ownership are unambiguous.
- **Consistent**: Stable font-family mapping; upright operators and descriptive subscripts; syntactic `\cite` vs `\rcite`/`\rscite` with no `Ref.~\rcite`; typed prefixes and sentence-case `\Eref`/`\Fref` vs mid-sentence `\eref`/`\fref`; paired `S` counters and `\theH...` anchors.
- **Concise**: No unused packages, theorem environments, topic macros, or unnecessary TOC/layout workarounds; no duplicated embedded + standalone SM.

**Do not over-flag**: Valid journal choices (`\section`, plain `\cite`, `\langle`, varied figure widths, descriptive filenames, or unsorted `ref.bib`) are not errors.

**Report format** (in the user's language; omit empty headings for small reviews):

```text
Correct
- main.tex:42 [error] Undefined label `eq:bound`; add `\label{eq:bound}` or fix key.
Consistent
- main.tex:58 [suggestion] Duplicate prefix `Ref.~\rcite{Zhu17}`; change to `\rcite{Zhu17}`.
Verification
- `latexmk -pdf main.tex`: 0 errors, 0 undefined refs/cites, 0 duplicate hyperref anchors.
```
