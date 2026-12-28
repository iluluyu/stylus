---
name: clear-writing
description: "Write or revise clear, concise technical and explanatory prose in English or Chinese using ASD-STE100 clarity principles: technical docs, READMEs, tutorials, engineering reports, plain-language rewrites, Chinese technical/academic de-AI polishing, and strict ASD-STE100 drafts. Triggers: clear prose, plain-language explanation, rewrite README/docs, ASD-STE100 draft, 中文清晰写作、技术文档、方案汇报、通俗改写、中文论文去AI腔. Do NOT use for English scientific journal manuscripts (use scientific-paper-writing), mathematical proof rigor or Four-C math audits (use math-writing), or LaTeX/REVTeX scaffolding and macros (use qpaper)."
license: MIT
metadata:
  author: iluluyu
  version: "0.2.0"
---

# Clear Writing / 清晰写作

Explain the subject so the reader can understand it without decoding the prose, applying **ASD-STE100 (Issue 9, 2025-01-15)** clarity principles as a lightweight style guide.

## Scope & Composition

- **Owns**: clear technical & explanatory prose in English or Chinese (STE-inspired) — technical docs, READMEs, tutorials, engineering reports, plain-language explanations, Chinese technical/academic de-AI & de-jargon rewriting, and strict ASD-STE100 drafts.
- **Defers**: English scientific journal planning/drafting/revision → `scientific-paper-writing`; mathematical proof prose & Four-C math audits → `math-writing`; LaTeX/REVTeX scaffolding, macros & SM builds → `qpaper`.

Match the user's language (English or Chinese) unless another language is requested:
- **English**: read [references/asd-ste100.md](references/asd-ste100.md) for the Issue 9 rule map, examples, and strict-verification boundaries.
- **Chinese (中文)**: read [references/chinese-clear-writing.md](references/chinese-clear-writing.md) for Chinese narrative flow, nominalization/AI-filler tables, modifier splitting, and scenario examples.

## Default (English): readable, STE-inspired

1. Identify the reader's question and the facts that answer it.
2. Give the main idea first, then build the explanation in logical order.
3. Use common words, concrete subjects, and active verbs. Define necessary terms.
4. Keep one name for each concept; remove decorative synonyms and stock phrases.
5. Aim for ≤25 words per descriptive sentence and ≤20 per instruction. Keep one topic per paragraph (≤6 sentences).
6. Put one instruction per sentence, with prerequisites/conditions before the action. Break long noun groups into explicit phrases.
7. Cut needless words, then verify meaning. Preserve facts, units, uncertainty, exceptions, and the user's voice.

Return the requested text directly; explain edits only when helpful or requested.

## Default (中文): 借鉴 STE 原则的清晰叙述

用直白、克制、逻辑顺畅的现代汉语把事情讲清楚，让读者一眼看懂主干与因果，不必“解码”句子。

1. **先明问题，结论先行**：先锁定读者要解决的问题，用 1–2 句话给出核心结论或整体心智模型，再展开细节。
2. **由已知推未知，按序推进**：按“前提/原因 → 机制/动作 → 结果/影响”或“总览 → 分步”推进；每句尽量承接已知信息，把新信息放在句末。
3. **主语明确，动词直接**：谁做动作谁当主语，少用无主句和欧化“被”字句；把“进行检查”“加以优化”改回“检查”“优化”。必要术语首次出现时用一句话说清。
4. **控制句长，杜绝流水句**：说明句尽量 ≤35 字（不宜超过 45 字），指令句 ≤25 字；杜绝“一逗到底”。拆分超过两层的“的”字长定语；每段一个主题，超过 5–6 句时分段。
5. **一句一指令，条件前置**：操作步骤每句只写一个动作；条件、范围或例外放在动作之前，用逗号隔开。3 项以上并列要点改用列表。
6. **术语一致，去掉 AI 腔**：同一概念全篇固定一个名称；删去空泛起手式、元话语与虚假递进（如“值得注意的是”“综上所述”“这不仅是 A，更是 B”）。
7. **区分事实与推断，忠于原意**：绝不编造原文没有的数字、基线或结论；明确区分已验证事实、推断与未覆盖边界，保留数据、单位与例外条件。

直接输出改写或撰写后的文本；仅在有帮助或用户要求时补充修改说明。

## Strict ASD-STE100 requests

When strict compliance is requested, consult [references/asd-ste100.md](references/asd-ste100.md) and verify every word against an official copy of **ASD-STE100 Issue 9** (writing rules + controlled dictionary + approved technical nouns/verbs). If the official standard or glossary is unavailable, label the output as an **STE-inspired draft**, state which checks remain unverified, and never claim verified compliance. Note: ASD-STE100 is English-only; never claim ASD-STE100 compliance for Chinese text.

## Examples

### English

**Instruction**
- Before: *"It is imperative that the operator ensures the valve is closed prior to operation."*
- After: *"Before you start the operation, close the valve."*

**Technical explanation**
- Before: *"It should be noted that our caching layer utilizes an in-memory key-value store to perform deduplication of repeated database query requests, thereby facilitating a reduction in p95 latency."*
- After: *"The caching layer stores recent query results in memory. When a repeated request arrives, the service returns the cached value instead of querying the database, which lowers p95 latency."*

*(Illustrative style examples, not verified dictionary compliance.)*

### 中文

**操作指令**
- 改前：“操作人员在进行正式运行之前，务必要确保阀门处于关闭状态。”
- 改后：“开始运行前，先关闭阀门。”

**技术说明**
- 改前：“值得注意的是，该系统通过对高并发场景下的用户输入数据进行实时清洗处理，从而实现了响应速度的显著提升。”
- 改后：“该系统在高并发场景下实时清洗用户输入，因此响应更快。”
