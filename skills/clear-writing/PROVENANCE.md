# Provenance and Licensing

## Lineage

The English workflow and `references/asd-ste100.md` are adapted from
[ashryaagr/karpathy-output-style](https://github.com/ashryaagr/karpathy-output-style)
(`skills/clear-writing`), commit
[`4f6c5e974ad8a41fb2ffd628de2ed5271f0b5d88`](https://github.com/ashryaagr/karpathy-output-style/tree/4f6c5e974ad8a41fb2ffd628de2ed5271f0b5d88/skills/clear-writing)
(2026-10-02).

## Karpathy's post and reference image

The upstream inspiration came from Andrej Karpathy's
[post](https://x.com/karpathy/status/2105819303471976479) proposing to ask an LLM
to explain concepts in ASD-STE100, softened to *"80% of the way to ASD-STE100"*
(a style preference for ordinary explanations, not a measured compliance score).

The bundled visual reference [karpathy-asd-ste100.png](references/karpathy-asd-ste100.png)
([original image](https://pbs.twimg.com/media/HTlaHqgbwAAS1lv.png?name=orig))
illustrates document structure, short sentences, dictionary entries, and examples.
It is a historical reference only, not an authoritative copy of Issue 9—note two
errata relative to the official standard:

- The image marks `"approximately"` as unapproved and recommends `"about"`. Official
  **Issue 9** approves **APPROXIMATELY** as an adverb, whereas **ABOUT** is a
  preposition meaning *"concerned with"* (Part 2, pages **2-1-A2** and **2-1-A18**;
  [official FAQ](https://www.asd-ste100.org/STE_faq.html#collapse6_5)).
- The image uses older terms (*"technical names"*, *"noun clusters"*); Issue 9 uses
  **technical nouns** and **multi-word nouns**.

Always follow the official Issue 9 standard where the image and standard differ.

## Local additions

- Bilingual `SKILL.md` frontmatter, scope boundaries, and Chinese default writing
  workflow (adapting ASD-STE100 clarity principles to Simplified Chinese).
- `references/chinese-clear-writing.md`: Chinese narrative skeleton, STE-to-Chinese
  syntax mapping, nominalization/AI-filler cleanup tables, and zero-fabrication
  before/after examples (technical, incident report, and Chinese academic prose).

## Licensing

| Material | Rights / license |
| --- | --- |
| Upstream `skills/clear-writing` prompts and `references/asd-ste100.md` | MIT (per `ashryaagr/karpathy-output-style`) |
| Stylus bilingual additions (`SKILL.md`, `references/chinese-clear-writing.md`, `PROVENANCE.md`) | MIT (per repository [LICENSE](../../LICENSE)) |
| `references/karpathy-asd-ste100.png` | Third-party material (from Andrej Karpathy's post); **excluded from MIT**. Retained as a visual reference with original ownership intact; no endorsement by Karpathy, ASD, or STEMG is implied. |
