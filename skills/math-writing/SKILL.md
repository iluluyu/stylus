---
name: math-writing
description: "Mathematical prose and proof rigor in English: draft, edit, translate, or audit theorems, lemmas, proofs, and derivations; enforce formula-in-sentence grammar, punctuation, symbol/quantifier discipline, and Four-C (Correct > Clear > Consistent > Concise) mathematical reviews. Triggers: polish this proof, help me write this theorem, check formula punctuation, audit this derivation, 数学证明写作与修改、定理表述、公式标点规范、数学推导四C审校. Do NOT use for general English paper narrative/structure or Fast/Learn coaching (use scientific-paper-writing), LaTeX/REVTeX scaffolding, macros, BibTeX, or SM setup (use qpaper), or plain technical docs and Chinese prose (use clear-writing)."
license: MIT
metadata:
  author: iluluyu
  version: "0.2.0"
---

# Mathematical Writing Standards

Load only the reference the task requires:

- **Drafting, editing, or translating proofs/derivations** → read [references/proof-writing.md](references/proof-writing.md).
- **Full-paper or multi-section mathematical manuscript review** → also read [references/paper-checklist.md](references/paper-checklist.md). For a short passage or single-paragraph proof check, the Four-C frame and compact review template below are sufficient—do not load `paper-checklist.md` unnecessarily.

## Scope & Composition

- **Owns**: mathematical prose & proof rigor — drafting, editing, translating, or auditing theorems, lemmas, proofs, and derivations; formula-in-sentence grammar & punctuation; Four-C (`Correct > Clear > Consistent > Concise`) mathematical review reports.
- **Defers**: English scientific narrative, structure & Fast/Learn coaching → `scientific-paper-writing`; LaTeX/REVTeX scaffolding, font macros, BibTeX & SM builds → `qpaper`; plain technical docs or Chinese prose → `clear-writing`.

## The Four-C Evaluation Frame

Priority order when a finding spans multiple categories: **Correct > Clear > Consistent > Concise** (list each finding once under its most fundamental cause—e.g., a sign error is **Correct**, even though it also hurts **Clear**).

- **Correct** — grammar, computation, quantifiers, and logical steps are free of errors.
- **Clear** — motivation, definitions, assumptions, proof structure, and conclusions are visible to the intended reader.
- **Consistent** — one notation and font per concept, matching field conventions throughout.
- **Concise** — no excess presentation, algebra, or detail beyond what the assumed reader needs.

## Always-On Rules

Full explanations and examples live in [references/proof-writing.md](references/proof-writing.md).

- Proofs are English prose in paragraphs—complete sentences, proper grammar, no naked symbol chains.
- Define every term and symbol before (or at latest within the sentence of) first use; make quantifiers explicit.
- Every formula plays a grammatical role (noun or clause) inside its sentence; read aloud to verify.
- Displayed formulas take sentence punctuation (periods, commas, semicolons) as grammar requires.
- Never begin a sentence with a symbol; never separate two inline formulas with only punctuation.
- Relation symbols connect formulas, not words ("greater than 2", not "> 2", in prose); logical symbols ($\forall, \exists, \Rightarrow$) never replace English words.
- Avoid blackboard abbreviations (`s.t.`, `w.r.t.`, `w.l.o.g.`, `iff`) in formal text; prefer "we" over "I"; spell out abbreviations at first use.
- Match result labels (`Theorem`/`Lemma`/`Proposition`/`Corollary`) to role; open proofs with `Proof` and close with `∎`.
- Justify every proof step by axiom, prior theorem, definition, hypothesis, earlier step, or logic.
- Prefer active voice, but allow passive voice when it maintains familiar-to-new topic flow. State non-direct proof types upfront (induction, contradiction, contrapositive).

## Workflows

### Drafting a proof

1. Identify (or state) the target reader's background to calibrate detail.
2. Write the labeled, self-contained theorem/lemma statement first.
3. Draft in complete paragraph prose following the always-on rules; announce non-direct proof strategies and interleave formulas with justifications.
4. Run a final verification pass: check every symbol's introduction, every step's justification, formula punctuation, and transitivity of chained relations.

### Editing or translating

1. Preserve the author's mathematical content and notation unless inconsistent or incorrect.
2. Convert symbol-heavy or blackboard drafts into grammatical prose and punctuate all displays.
3. **Never silently invent missing mathematical steps or unstated hypotheses.** If a logical gap or missing assumption appears, preserve the gap visibly with an explicit note (e.g., `[GAP: why does X hold?]` or an item under **Correct**) rather than guessing a proof step.

### Reviewing mathematical text

- For numbered documents, locate items by section/equation number; for unnumbered passages, quote the offending phrase or number the sentences.
- Report findings grouped by the Four C's (omit empty headings for short passages), each with location, reason, and concrete fix:

```markdown
## Correct
- §3.2, Eq. (14) (or quote `"..."`): sign error in the second term — replace `+\gamma` with `-\gamma`.

## Clear
- Sentence 2 (`"Then f(a) > 0"`): `a` is unquantified — specify `"for every a \in \mathbb{R}"`.

## Consistent
- §2 vs §4: Hamiltonian written as `$H$` in §2 and `$\mathcal{H}$` in §4 — standardize to `$H$`.

## Concise
- §5.1: Cases 2 and 3 are symmetric — prove Case 2 and note Case 3 follows by swapping `x` and `y`.
```

For full manuscripts, run the four checklists in [references/paper-checklist.md](references/paper-checklist.md) (General → Math → Figures & References → LaTeX) and report using this same Four-C structure.
