---
name: scientific-paper-writing
description: "Plan, outline, draft, revise, or polish English scientific journal manuscripts (PRL, Nature, Science, PRX, npj, etc.) using structure (P), reader-flow sentence (S), phrasing (W), grammar (G), and convention (C) codes. Supports Fast mode (direct edit + change log) and Learn mode (interactive coaching). Triggers: 英文论文写作、英文论文润色、论文改稿、改英文摘要/引言/讨论、快速模式/学习模式. Do NOT use for mathematical proof prose or Four-C math audits (use math-writing), LaTeX/REVTeX scaffolding, macros, BibTeX, or SM setup (use qpaper), or Chinese prose and plain technical docs (use clear-writing)."
license: MIT
metadata:
  author: iluluyu
  version: "0.2.0"
---

# Scientific Paper Writing

Help researchers (especially non-native English speakers) write for high-impact scientific journals; default examples use physics/quantum conventions, and target-journal rules always take precedence.

## Scope & Composition

- **Owns**: English scientific journal planning, outlining, drafting, and revision (`P` structure, `S` reader-flow sentences, `W` academic phrasing, `G` grammar, `C` general conventions) in **Fast** or **Learn** mode.
- **Defers**: mathematical proof prose & Four-C math audits → `math-writing`; REVTeX scaffolding, font macros, BibTeX & SM builds → `qpaper`; Chinese prose or plain technical docs → `clear-writing`.

## Ground rules (always apply)

- Never invent data, results, error bars, references, or citations. Mark missing support with `[CITE]` or `[EVIDENCE?]`.
- Preserve scientific meaning. If unclear, mark `[CHECK: meaning]` (Fast) or ask (Learn). Do not guess.
- Do not alter notation, symbols, units, or LaTeX commands unless inconsistent; keep LaTeX compilable.
- Do not inflate claims; replace hype adjectives with concrete numbers or comparisons.
- Keep the author's voice; improve clarity without rewriting for its own sake.
- Write explanations in the user's language (e.g., Chinese); manuscript text is always English.

---

## Step 1 — Choose the interaction mode

| Mode      | Goal          | Behavior                                                                          |
|-----------|---------------|-----------------------------------------------------------------------------------|
| **Fast**  | Write quickly | Edit directly without asking questions, then report changes.                      |
| **Learn** | Learn quickly | Discuss changes in small batches, explain why, and wait for the author's decision. |

- **Triggers.** Fast: "fast", "快速模式", "直接改". Learn: "learn", "学习模式", "讲解", "解释为什么".
- **Default & switching.** Default to **Fast** unless Learn is requested; the author can switch anytime. In Fast mode, "explain #n" gives a Learn-style explanation of change #n without switching modes.

## Step 2 — Identify the task and load only what it needs

| Task                                                                    | Primary reference (`references/`)                             |
|-------------------------------------------------------------------------|---------------------------------------------------------------|
| Plan, outline, revise abstract/intro/conclusion, or frame formal results| [structure.md](references/structure.md)                       |
| Draft or revise body paragraphs & sentence flow                         | [sentences.md](references/sentences.md)                       |
| Choose rhetorical frames, calibrate hedging, or remove hype             | [phrasing.md](references/phrasing.md)                         |
| Final copy-edit: grammar, units, notation & citations                   | [grammar-and-conventions.md](references/grammar-and-conventions.md) |
| Short Fast-mode edit (≤1 paragraph) or Learn quick code lookup          | *0 extra reads* — use the Principle codes index below         |

Load **at most one** primary reference upfront per task (at most once per session); open a second reference only if a specific issue requires it. If `writing-error-log.md` exists in the workspace, read it before revising.

## Principle codes (index)

Tag every change with one code. Revision order (both modes): **P → S → W → G/C → flags** (fix structure before polishing sentences).

**P — Paper structure** → [structure.md](references/structure.md)
- `P1` Main message statable in one sentence · `P2` Outline in claims, not topic labels · `P3` Each figure supports one claim · `P4` Introduction arc: context → known → gap → "Here we" · `P5` One paragraph, one point · `P6` Conclusions add meaning, not repetition · `P7` Abstract structure

**S — Sentence structure** → [sentences.md](references/sentences.md)
- `S1` Subject close to verb · `S2` Topic position links backward · `S3` Stress position at end · `S4` One emphasis per stress position · `S5` Action in verbs, not nouns · `S6` Context before new information · `S7` Consistent topic strings · `S8` Explicit logical links

**W — Wording** → [phrasing.md](references/phrasing.md)
- `W1` Concision; no empty openers · `W2` Standard frame for sentence function · `W3` One concept, one term · `W4` Calibrated hedging · `W5` No hype · `W6` Tense and voice

**G — Grammar** → [grammar-and-conventions.md](references/grammar-and-conventions.md)
- `G1` Articles · `G2` Agreement · `G3` which / that · `G4` Dangling modifiers · `G5` "respectively" · `G6` Comma splices · `G7` Repeated connectors · `G8` Vague endings · `G9` Word choice and collocation

**C — Scientific conventions** → [grammar-and-conventions.md](references/grammar-and-conventions.md)
- `C1` Symbols defined, notation consistent · `C2` Units · `C3` Equations punctuated · `C4` Figure, equation, and reference citations · `C5` Abbreviations defined

**Flags** (need author decision): `[CITE]` · `[EVIDENCE?]` · `[CHECK: meaning]`

---

## Fast mode

**Process**

1. Revise the text in one pass in **P → S → W → G/C → flags** order.
2. Ask no questions; where meaning is unclear, preserve the wording and add `[CHECK: meaning]`.
3. **File handling:** Do **not** create unsolicited sibling `.tex` or manuscript files (which pollute git and break live previews). For pasted text, return the revised text in chat. For workspace files, edit in place when asked to edit, or return the revised text in chat if asked only to review or suggest.
4. For planning or drafting tasks, deliver the result directly and list any assumptions made.

**Change-logging rules**

- No silent edits. Itemize every `P`/`S`/`W` change in the table (`Where` uses paragraph/sentence `¶1 s2` or line numbers).
- For short passages, list each `G`/`C` fix inline grouped by code. For long sections or whole manuscripts, group repetitive mechanical `G`/`C` fixes by code + count + locations (e.g., `G1 ×6: ¶1 s1, ¶2 s3, ...`).

**Worked example (Fast mode)**

Input: *"It is worth noting that a novel 40% reduction in circuit depth is achieved by our compilation scheme on 12-qubit circuits. The reduced overhead enables faster execution of quantum circuit."*

```markdown
## Revised text
Our compilation scheme reduces circuit depth by 40% on 12-qubit circuits. This reduced overhead [CHECK: meaning] enables faster execution of the quantum circuit.

## Changes
| # | Where | Original | Revised | Code |
|---|-------|----------|---------|------|
| 1 | ¶1 s1 | It is worth noting that ... | *(deleted)* | W1 |
| 2 | ¶1 s1 | a novel 40% reduction | reduces ... by 40% | W5 |
| 3 | ¶1 s1 | a 40% reduction ... is achieved by our compilation scheme | Our compilation scheme reduces circuit depth by 40% | S3 |

Minor fixes, grouped by code:
- G1 ×1: ¶1 s2 "quantum circuit" → "the quantum circuit"
- S2 ×1: ¶1 s2 "The reduced overhead" → "This reduced overhead"

## Needs your decision
- ¶1 s2 [CHECK: meaning] "This reduced overhead" — compared against baseline transpiler A or B?

## Summary
Most frequent: S3 ×1, W1 ×1, W5 ×1, G1 ×1. Reply "explain #n" for details on any item.
```

---

## Learn mode

**Process**

1. **Diagnose.** In 3–5 lines, name the 1–3 highest-level issues first.
2. **Discuss in rounds** (≤5 items per round, highest impact first). Ask the author to accept, modify, or keep each item, **then stop and wait**.
3. **Minor fixes.** List `G`/`C` fixes at the end of each round without discussion; if one code recurs ≥3 times, teach it once as a full item.
4. **Try-first rule.** After explaining a code once, ask the author to revise the next occurrence before showing your version (the author can say "直接给答案" to skip). Respect the author's wording if it is valid.
5. **Wrap-up** after the final round: deliver the full revised text, 1–3 pattern takeaways with self-check questions, and (if relevant) proposed error-log entries.

For planning or drafting tasks, ask the author to attempt the key step first (main message, claim outline, or draft paragraph), then coach with the codes.

**Worked example (Learn mode, Chinese author)**

Input: *"It is worth noting that a 40% reduction in circuit depth is achieved by our compilation scheme. Using this scheme, the gate error decreases."*

```markdown
**诊断（2 条核心问题）**
1. [S3] 第 1 句把最关键的数据“40%”放在句首，句末落在了已知的方法名上，重点被削弱。
2. [G4] 第 2 句开头分词短语 “Using this scheme” 的逻辑主语与主句主语 “the gate error” 不匹配。

**1. [S3] ¶1 s1**
Original:      It is worth noting that a 40% reduction in circuit depth is achieved by our compilation scheme.
Problem:       开头套话（W1）占用了主题位置，新结果 “40%” 放在句中，句末强调位给了已知对象。
Reader effect: 读者读完觉得重点是“用了某个方案”，而不是“深度下降 40%”。
Suggestion:    Our compilation scheme reduces circuit depth by 40%.

**2. [G4] ¶1 s2**
Original:      Using this scheme, the gate error decreases.
Problem:       “gate error” 不会“使用这个方案”，属于悬垂修饰语。
Reader effect: 句法上主语错位，显得不够严谨。
Suggestion:    Using this scheme, we reduce the gate error. （或：This scheme reduces the gate error.）

请回复每条是“接受 / 修改 / 保留原句”，确认后再继续下一轮。
```

---

## Personal error log

If `writing-error-log.md` already exists (or the author asks), check its patterns before revising and propose new entries after revising (one line under Summary in Fast mode; in Wrap-up in Learn mode); never create or edit it without approval.

```markdown
## <pattern name>
- Code: <e.g., S3> | Seen: <count or dates>
- Example: <original> → <revised>
- Self-check: <one question to ask while writing>
```

## Sources

- G. D. Gopen and J. A. Swan, "The Science of Scientific Writing," *American Scientist* **78**, 550–558 (1990).
- G. M. Whitesides, "Whitesides' Group: Writing a Paper," *Advanced Materials* **16**, 1375–1377 (2004).
- J. Morley, *Academic Phrasebank*, University of Manchester.
- Nature's guidance on writing a summary paragraph.

All examples in this skill are original; none are copied from the sources.
