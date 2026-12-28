# Proof Writing Guidelines

Rules for writing mathematical proofs in English prose. Adapted from John M. Lee's "Guidelines for Writing Proofs" (Math 300, Univ. of Washington).

**Load this file when**: drafting, editing, or translating a proof, writing theorem statements, calibrating proof detail, or checking formulas inside prose.

Every rule here admits exceptions in experienced hands—following them carefully prevents nearly all structural and grammatical errors in mathematical prose.

## Table of Contents

1. [General principles](#1-general-principles)
2. [Proof structure](#2-proof-structure)
3. [Precision: the two questions](#3-precision-the-two-questions)
4. [Detail and exposition](#4-detail-and-exposition)
5. [Formulas in prose](#5-formulas-in-prose)
6. [Symbols and logical notation](#6-symbols-and-logical-notation)
7. [Chained relations](#7-chained-relations)
8. [Worked before/after proof rewrite](#8-worked-beforeafter-proof-rewrite)

## 1. General principles

- **Identify the audience.** Calibrate detail to the intended reader (e.g., graduate student in the field vs. journal referee) and state non-obvious background assumptions explicitly.
- **Write in paragraph form.** Prose narrative communicates better than terse symbolic stacks or two-column derivations. Convert scratch symbolic chains into complete sentences organized into paragraphs.
- **Use proper English.** Mathematical prose follows standard grammar, punctuation, and spelling: period at every sentence end; no fragments, run-ons, or dangling modifiers; correct subject–verb agreement and parallel structure.
- **Write clearly and announce strategy.** For proofs longer than a few sentences, preview the plan, execute it, and confirm the conclusion. Always announce non-direct proof types upfront ("We prove the contrapositive," "We argue by contradiction," "We proceed by induction on $n$").
- **Include motivation.** For nontrivial steps, explain why a construction works or how a lemma feeds into the main theorem—placed before the statement, at the start of the proof, or at key transitions.
- **Use "I" sparingly.** Use "we" (writer and reader together): "We prove the theorem by induction on $n$." Reserve "I" for genuinely personal remarks.
- **Avoid blackboard abbreviations.** Do not write `s.t.`, `w.r.t.`, `w.l.o.g.`, or `iff` in formal text; spell out "such that", "with respect to", "without loss of generality", and "if and only if". Standard Latin abbreviations (`i.e.`, `e.g.`) are acceptable when punctuated properly.
- **Run a final verification pass.** Before returning a proof, verify mechanically: (1) every symbol and quantifier is introduced before or at first use; (2) every deduction cites or visibly follows from one of the six valid justifications below; (3) reading each sentence aloud with its formulas parses cleanly and every display ends with proper punctuation; (4) every relation chain is transitive in order.

## 2. Proof structure

- **State what you are proving.** Precede every proof with a precise, self-contained English statement rather than a prompt:

  > Prompt: *Prove that if $x$ is a real number, then $x^2 \ge 0$.*
  > Better opening: **Theorem.** *If $x$ is a real number, then $x^2 \ge 0$.*

- **Label results by role:**
  - **Theorem** — main result, important in its own right.
  - **Proposition** — interesting in its own right, less central than a theorem.
  - **Lemma** — auxiliary result used to prove a theorem.
  - **Corollary** — follows readily from an earlier result, usually the immediately preceding one.

  Typeset the label in boldface and the statement in italics.

- **Mark boundaries.** Open with `Proof.` and close with `∎` (or `□`).

## 3. Precision: the two questions

For every mathematical statement, verify:

### What does it mean?

Every term must be well defined and used strictly per its definition; every symbol must be defined or quantified before (or within the sentence of) first use. If you write "$f(a) > 0$", clarify whether it holds for **every** $a \in \mathbb{R}$, for **some** $a$, or for a **fixed** $a$ introduced earlier.

- **Standing setup & definitional `:=` (`\coloneqq`).** Group ambient spaces, norms, and standing defaults (*"Henceforth, observables are assumed traceless unless stated otherwise."*) in a compact opening Preliminaries paragraph so later theorems stay uncluttered. Use `\coloneqq` (`:=`) when defining a symbol and reserve `=` for equalities and deduced relations.
- **Tightness & optimality claims.** Whenever claiming a bound is tight or optimal (e.g., $\Theta(\cdot)$), explicitly pair the upper bound (sufficiency) with a matching lower bound or saturating family (necessity).

### Why is it true?

Every deduction in a proof must be justified by one of six sources:

1. an **axiom**;
2. a **previously proved theorem**;
3. a **definition**;
4. a **hypothesis** (including an inductive hypothesis or assumption for contradiction);
5. a **previous step** in the current proof;
6. the **rules of logic**.

Cite the reason explicitly whenever it is not immediately obvious ("By Theorem 3, $AB = AC$"). When editing someone else's draft, **never silently fill a genuine logical gap**—flag it explicitly instead.

## 4. Detail and exposition

- **Include more than just the logic.** Intersperse algebraic derivations with brief prose stating what is being computed and why each step follows.
- **Calibrate detail by checking every step.** Verify all intermediate algebra and edge cases before deciding what to omit. Keep every step needed for the assumed reader to see why the argument works, and omit only routine manipulations that are genuinely standard for that audience.
- **Separate formal from informal text.** Keep informal intuition and proof sketches clearly demarcated from formal definitions and logical deductions.
- **Local shorthand & deferred proofs.** Introduce temporary shorthand explicitly inside long multi-line chains (*"For brevity, set $\xi \coloneqq \dots$"*). When deferring a proof to an Appendix or Supplemental Material, keep the main-text theorem self-contained, follow it with 1–2 sentences stating the key proof ingredient plus an exact section pointer, and restate or cite the theorem number at the proof site.

## 5. Formulas in prose

Two placement modes:

- **In-line**: single symbols and short formulas inside a sentence ("If $x$ is a real number, then $x^2 \ge 0$.").
- **Displayed**: long, built-up, or key formulas centered on their own line. Number a displayed equation only if it is referenced later.

### Formulas are grammatical objects

Every formula functions inside its sentence as either:

1. a **noun** (an expression denoting a mathematical object), or
2. a **clause** (a complete symbolic statement with a relation verb).

> "If $x > 2$, we see that $x^2 + x$ must be greater than $6$."
> — "$x > 2$" is a clause (verb `>`); "$x^2 + x$" and "$6$" are nouns.

**Test: read aloud.** Substitute English readings for symbols (`=` → "equals" / "is equal to"). If the spoken sentence is grammatical, the written sentence is too.

### Punctuation

- **Punctuate displayed formulas.** If a display ends a sentence, follow it with a period; if the sentence continues, add a comma or semicolon as grammar requires.
- **Never begin a sentence with a symbol.** It obscures the sentence boundary. Rewrite `"$\ell$ and $m$ are parallel lines."` → `"The lines $\ell$ and $m$ are parallel."`
- **Never separate two inline formulas with only punctuation.** They blur into one expression: `"If $x \ne 0$, $x^2 > 0$."` → `"If $x \ne 0$, then $x^2 > 0$."`

## 6. Symbols and logical notation

- **Relation and operator symbols ($=, >, \in, \subseteq, +, -, \cap$) connect formulas only—never English words.**

  > If $x$ is a real number that is $> 2$, then $x^2 + x$ must be $> 6$. **(BAD)**
  > If $x$ is a real number such that $x > 2$, then $x^2 + x > 6$. **(GOOD)**
  > If $x$ is a real number greater than $2$, then $x^2 + x$ must be greater than $6$. **(GOOD)**

- **Logical symbols ($\exists, \forall, \wedge, \vee, \neg, \Rightarrow, \Leftrightarrow$) never replace English words** outside formal logic. Exception: $\Rightarrow$ and $\Leftrightarrow$ may link complete symbolic statements or statement labels:

  > The fact that $x$ is nonzero $\Rightarrow$ $x^2$ is positive. **(BAD)**
  > We prove $(a) \Leftrightarrow (b)$ by first showing $(a) \Rightarrow (b)$. **(GOOD)**
  > Therefore $x \ne 0 \Rightarrow x^2 > 0$. **(GOOD)**

- **Built-up expressions** (sums, integrals, matrices, tall fractions): display them, or use inline slash notation `$x/(y+2)$` (small numerical fractions like $\tfrac{1}{2}$ may stay inline).

## 7. Chained relations

A chain $a = b = c = d$ asserts each consecutive relation *in the order shown* and transitively yields $a = d$:

- Chain relations only when each pairwise step holds in that exact order.
- Transitive relations ($=, <, \le, >, \ge$) may be mixed when transitivity holds ($a \le b = c < d$).
- Never chain non-transitive pairs ($a \le b \ge c$) or anything containing $\ne$.
- Align relation operators vertically in displays:

$$
\begin{aligned}
(x+y)(x-y) &= x^2 - xy + yx - y^2 \\
           &= x^2 - y^2 \\
           &\le x^2.
\end{aligned}
$$

## 8. Worked before/after proof rewrite

**Before** (symbol-heavy draft with `∀`/`⇒`, blackboard abbreviations, unpunctuated display, symbol-initial sentence, and missing justification):

> **Prop.** $\forall n \in \mathbb{Z}$, $n^2$ is even $\Rightarrow$ $n$ is even.
> *Proof:* Assume $n$ odd. $\exists k$ s.t. $n = 2k+1$.
> $$n^2 = (2k+1)^2 = 4k^2 + 4k + 1 = 2(2k^2+2k)+1$$
> $n^2$ is odd. Contradiction.

**After** (clean paragraph prose with strategy announcement, explicit quantifiers, justifications, punctuated display, and `∎`):

> **Proposition.** *For every integer $n$, if $n^2$ is even, then $n$ is even.*
>
> *Proof.* We prove the contrapositive: if $n$ is odd, then $n^2$ is odd. Suppose that $n \in \mathbb{Z}$ is odd. By the definition of an odd integer, there exists an integer $k$ such that $n = 2k + 1$. Squaring both sides gives
> $$
> \begin{aligned}
> n^2 &= (2k+1)^2 \\
>     &= 4k^2 + 4k + 1 \\
>     &= 2(2k^2 + 2k) + 1.
> \end{aligned}
> $$
> Because $k$ is an integer, the quantity $m = 2k^2 + 2k$ is also an integer, and hence $n^2 = 2m + 1$ is odd by definition. This establishes the contrapositive, so the proposition holds. ∎

**What changed:** Replaced `∀`/`⇒`/`∃`/`s.t.` with prose; announced the contrapositive strategy (removing the mislabeled "Contradiction"); quantified $k \in \mathbb{Z}$; aligned and punctuated the display with a period; replaced symbol-initial `"$n^2$ is odd"` with a justified closing sentence; closed with `∎`.
