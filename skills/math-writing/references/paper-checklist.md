# Full-Paper Mathematical Review Checklist

Pre-submission checklists for reviewing a complete mathematical manuscript (paper, thesis, or multi-section notes). Adapted from academic math/physics review standards.

**Load this file when**: performing a full-paper or multi-section mathematical review. For drafting or editing a single proof, use `proof-writing.md` and the compact Four-C template in `SKILL.md` directly.

Work through Checklists 1–4 in order, then group every unchecked item under the Four C's defined in `SKILL.md` (**Correct > Clear > Consistent > Concise**; list each issue once under its most fundamental cause). Under **Concise**, explicitly note the assumed reader background (e.g., graduate linear algebra and quantum information, or undergraduate real analysis) so trimming recommendations match the audience.

## Checklist 1: General

- [ ] Clear motivation, presentation, and logical progression between sections
- [ ] New results clearly distinguished from previously known results
- [ ] Active voice preferred, allowing passive voice when needed to maintain familiar-to-new topic flow
- [ ] No ambiguous referents or unstated assumptions
- [ ] Grammar, spelling, and typos checked
- [ ] Suitable paragraphing and punctuation (in both prose and equations)
- [ ] Every term and symbol defined before (or at latest within the sentence of) first use
- [ ] Abbreviations spelled out at first use; no abbreviation at the start of a sentence

## Checklist 2: Math

- [ ] Same font used for the same mathematical object throughout
- [ ] Built-in math functions use operator commands (`\sin`, `\cos`, `\exp`)
- [ ] Multi-letter math operators use `\operatorname{...}` or `\DeclareMathOperator` (e.g., `\operatorname{rank}`, `\operatorname{tr}`, `\operatorname{span}`), while upright descriptive labels, word subscripts, and differentials use `\mathrm{...}` (e.g., `$E_{\mathrm{gs}}$`, `$\mathrm{d}x$`)
- [ ] Suitable spacing around symbols and delimiters; distinct expressions in one display separated by `\quad`
- [ ] Long or built-up formulas displayed rather than cramped inline
- [ ] Delimiters sized appropriately (`\left...\right` with `mleftright`, or explicit `\bigl...\bigr`)
- [ ] No displayed equation overflows the page margin
- [ ] Equations numbered consistently and only when referenced
- [ ] Hypotheses and conclusions stated self-containedly inside lemmas and theorems
- [ ] Long proofs split into lemmas, cases, or clearly signposted steps

## Checklist 3: Figures and References

- [ ] Font and figure sizes readable at print scale
- [ ] Clear legend and self-contained caption for every figure
- [ ] Curves distinguishable in grayscale (line styles/markers, not color alone)
- [ ] References sufficient and accurately matched to claims
- [ ] Unified bibliographic format: complete metadata, consistent name/acronym capitalization (`{IEEE}`), arXiv preprints updated to published versions where available

## Checklist 4: LaTeX

- [ ] Suitable document class and packages (e.g., `mleftright` for auto-sized delimiters)
- [ ] Simple, unified macros defined for repeated constructs
- [ ] Clean spacing and alignment in displays (`aligned`, `align`)
- [ ] Readable citation keys (e.g., `Lee2018proofs`) and typed labels (`eq:`, `lem:`, `thm:`, `sec:`)
- [ ] Compile log free of undefined `?` references, errors, and unresolved warnings

## Worked Four-C Mini-Review

**Input snippet (unnumbered LaTeX passage):**

```latex
\textbf{Lemma.} For any matrix $A$, $rank(A^\dagger A) = tr(P_A)$.
\emph{Proof:} Since $A^\dagger A \ge 0$, $\forall v \in \ker(A)$, $A^\dagger A v = 0$ so
\[ \ker(A^\dagger A) = \ker(A) \]
Hence $rank(A^\dagger A) = rank(A)$. Notice that $tr(P_A) = \dim(\mathrm{im}(A))$, and since $\dim(\mathrm{im}(A)) = rank(A)$ we get $rank(A^\dagger A) = tr(P_A)$ where $P_A$ is the projector onto $\mathrm{im}(A)$.
```

**Four-C Review Report:**

```markdown
## Correct
- Sentence 2 (`"Since $A^\dagger A \ge 0$, $\forall v \in \ker(A)$, $A^\dagger A v = 0$ so \[ \ker(A^\dagger A) = \ker(A) \]"`):
  1. **Logical gap (inclusion only shown in one direction):** Showing $v \in \ker(A) \Rightarrow A^\dagger A v = 0$ proves only $\ker(A) \subseteq \ker(A^\dagger A)$. Add the reverse inclusion: if $A^\dagger A v = 0$, then $\|Av\|^2 = v^\dagger A^\dagger A v = 0$, so $Av = 0$. (Listed under **Correct**, not **Clear**, by `Correct > Clear` priority.)
  2. **Unpunctuated display & logical symbol in prose:** Replace `\forall` with `"for every"` and end the displayed equation with a period: `\[ \ker(A^\dagger A) = \ker(A). \]`

## Clear
- Lemma statement (`"For any matrix $A$, ... $tr(P_A)$"`): `$P_A$` is used before being defined (its definition appears only in the last sentence of the proof), and the field/dimensions of `$A$` are omitted. Revise the statement to: `"Let $A \in \mathbb{C}^{m \times n}$ and let $P_A$ be the orthogonal projector onto $\operatorname{im}(A)$. Then $\operatorname{rank}(A^\dagger A) = \operatorname{tr}(P_A)$."`
- Proof boundary: close the proof with `\qed` / `∎`.

## Consistent
- Throughout (`$rank(...)$`, `$tr(...)$`, `\mathrm{im}`): multi-letter operators are set in italic math variables (`rank`, `tr`) and mixed with `\mathrm{im}`. Declare or use operator commands consistently: `\operatorname{rank}`, `\operatorname{tr}`, and `\operatorname{im}` (via `\DeclareMathOperator`).

## Concise
- Last sentence (`"Notice that $tr(P_A) = \dim(\mathrm{im}(A))$, and since $\dim(\mathrm{im}(A)) = rank(A)$..."`): collapse the repeated `$\dim(\operatorname{im}(A))$` into a single chain: `"By the rank–nullity theorem, $\operatorname{rank}(A^\dagger A) = \operatorname{rank}(A) = \dim(\operatorname{im}(A)) = \operatorname{tr}(P_A)$."`
```
