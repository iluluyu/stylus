# ASD-STE100 Reference

Sources checked **2026-10-02**. This note paraphrases selected requirements and
provides original examples. It does not replace the official standard or dictionary.

## Which standard?

Use **ASD-STE100 Simplified Technical English, Issue 9 (2025-01-15)**.
The [official home page](https://www.asd-ste100.org/) and
[About STE](https://www.asd-ste100.org/about_STE.html) identify this as the current issue.
ASD owns the standard; the Simplified Technical English Maintenance Group (STEMG)
maintains it. It has two parts: 53 writing rules in nine sections, and a controlled
dictionary of roughly 900 approved words plus guidance for technical terms.

ASD-STE100 is a controlled language for technical documentation (originally aircraft
maintenance), not a file format or general writing certification. The
[official FAQ](https://www.asd-ste100.org/STE_faq.html#collapse2_4) supports adopting
its principles in other technical contexts. Issue 9 uses the term **standard** (formerly
*specification*). Obtain the official copy from the
[official downloads page](https://www.asd-ste100.org/STE_downloads.html#article02-2l)
or the [Issue 9 PDF](https://www.asd-ste100.org/assets/files/ASD-STE100_ISSUE9.pdf);
neither the standard nor the dictionary is redistributed in this skill.

## Selected rule map

Printed page identifiers refer to the Issue 9 PDF.

| Topic | Issue 9 reference | Practical effect |
| --- | --- | --- |
| Vocabulary | Rules 1.1–1.4, page 1-1-1 | Use approved words with their approved meaning, part of speech, and forms. |
| Technical terms | Rules 1.5–1.13, page 1-1-1 | Use permitted technical nouns and verbs; a difficult word is not automatically a technical term. |
| Consistent names | Rule 1.11, page 1-1-1 | Use the same technical noun for the same item. |
| Long noun groups | Rules 2.1–2.2, page 1-2-1 | Limit multi-word nouns to three words; clarify longer technical nouns with explicit phrasing. |
| Verb forms | Rules 3.1–3.5, page 1-3-1 | Use approved forms and simple tenses; restrict complex constructions and `-ing` verb forms. |
| Voice | Rule 3.6, page 1-3-1 | Use active voice; descriptive text permits passive voice when the agent is unknown. |
| Instructions | Rules 5.1–5.3, page 1-5-1 | Max 20 words per sentence; one instruction (except simultaneous actions); imperative verbs. |
| Conditions | Rule 5.4, page 1-5-1 | Put a condition the reader needs first before the command, separated by a comma. |
| Explanations | Rules 6.1–6.6, page 1-6-1 | Give information gradually; max 25 words per sentence; one topic and at most six sentences per paragraph. |
| Safety text | Section 7 | Preserve the hazard, consequence, and required action; put warnings/cautions before the step. |
| Counting words | Rule 8.6, section 8 | Use the standard's counting conventions; a whitespace counter is only a rough aid. |

Do not ban every word ending in `-ing`: the
[FAQ explains exceptions](https://www.asd-ste100.org/STE_faq.html#collapse1_5),
including permitted technical nouns and approved entries with other parts of speech.
For strict compliance, check every word in Part 2 and document approved technical
terminology.

## Concrete examples

Original examples illustrating individual rules (not a claim of full dictionary review):

### Sentence-level rewrites

| Before | After | Rule(s) applied |
| --- | --- | --- |
| The valve must be closed before operation. | Before you start the operation, close the valve. | Active imperative + condition first (Rules 3.6, 5.3–5.4). |
| Remove the cover and disconnect the cable. | Remove the cover. Disconnect the cable. | One instruction per sentence (Rule 5.2). |
| Commence the test. | Start the test. | Approved synonym (`start`, Rules 1.1–1.4). |
| Drain about 2 liters of fuel. | Drain approximately 2 liters of fuel. | `approximately` (adverb) vs `about` (preposition, Part 2). |
| Replace the hydraulic pressure sensor mounting bracket assembly. | Replace the mounting bracket for the hydraulic pressure sensor. | Break 6-word noun group into ≤3-word nouns (Rules 2.1–2.2). |
| Do not open the power supply casing while energized as fatal electric shock may occur. | **WARNING:** Before you open the power supply casing, disconnect the main power. High voltage inside the casing can cause fatal electric shock. | Preserve hazard, consequence, and required action; condition first (Section 7, Rule 5.4). |

### Paragraph-level technical explanation (Rules 6.1–6.6)

- **Before:** *"Because the distributed consensus protocol requires a quorum of nodes to persist log entries prior to client acknowledgment, network partitions that isolate the current leader from a majority of followers prevent write commits from completing, while read-only replicas in the minority partition might continue serving stale data unless linearizable read leases are configured."*
- **After:** *"The consensus protocol requires a quorum of nodes to save each write before the server replies to the client. If a network partition isolates the leader from the majority of followers, new writes cannot commit. During the partition, replicas in the minority group can still return stale data unless you enable linearizable read leases."*
- **What changed:** Split one 55-word sentence into three progressive sentences (≤25 words each), moving from core rule → failure condition → edge-case consequence without dropping any technical fact.

## Verification boundary

The [STEMG downloads page](https://www.asd-ste100.org/STE_downloads.html) explains
that plausible AI-generated STE does not establish verified compliance, and its
[FAQ on tools](https://www.asd-ste100.org/STE_faq.html#collapse1_8) states that no tool
replaces the standard or holds ASD/STEMG certification. Produce a draft and a
documented check list, and explicitly report what remains unverified.
