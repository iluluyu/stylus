# Paper Structure (Whitesides) — codes P1–P7

**Core idea:** a paper presents ideas, not data. Data are the evidence for the ideas. Organize the paper as an outline of claims before writing prose, and fix structure before polishing sentences.

---

## P1 — Main message statable in one sentence

Before writing or revising, state the paper's main message in one or two sentences. If this is impossible, the problem is structural, not linguistic. Flag it before editing any sentences.

- Weak: *This paper studies noise-resilient shadow estimation on near-term processors.* (topic, not a claim)
- Strong: *Adding a single layer of twirled calibration circuits cuts shadow-estimation bias by 5× with 12% extra samples.*
- Self-check: *If a colleague reads only one sentence, which sentence should it be?*

## P2 — Outline in claims, not topic labels

Each outline line is a full sentence that asserts something.

- Label: *Error mitigation*
- Claim: *Zero-noise extrapolation reduces the energy bias of the 12-qubit VQE run by 60%.*

Start the outline early, ideally while the research is still running. Gaps in the outline reveal missing experiments, simulations, or controls.

- Self-check: *Does every outline line contain a verb and a claim someone could disagree with?*

## P3 — Each figure supports one claim

Decide the figures, tables, and key equations first. Write one sentence per figure stating what it shows.

- Weak caption lead: *Figure 2: Gate error rate as a function of pulse duration.* (axes only)
- Strong caption lead: *Figure 2: Echoed pulses suppress two-qubit crosstalk error below $10^{-3}$ across 20–60 ns durations.*
- A figure without a clear claim → move it to the Supplemental Material, or delete it.
- A claim without a figure or other evidence → `[EVIDENCE?]`.
- Self-check: *Can I state each figure's message in one sentence?*

## P4 — Introduction arc

1. **Context:** why the problem matters, in terms any scientist in the broad field can follow.
2. **Known:** what has been done, with references.
3. **Gap:** what remains unsolved, stated specifically.
4. **Contribution:** "Here we ..." plus the key result.

Micro-example:
- *Context:* Accurate estimation of many observables is essential for benchmarking quantum processors. *Known:* Classical shadows achieve logarithmic sample scaling using randomized measurements [refs]. *Gap:* However, hardware readout noise biases these estimates unless full calibration matrices are inverted. *Contribution:* Here we introduce a twirled shadow protocol that removes readout bias with $O(1)$ calibration overhead and reduces estimation error by 5× on a 16-qubit device.

Common faults: opening too broadly (*With the rapid development of...*), listing literature with no clear gap, or burying the contribution at the end of a long paragraph.

- **Sharp open-question pivot & concrete scale instantiation**: Crystallize the gap into one explicit open question immediately before the *"Here we..."* pivot (*"A key open question is whether..."* → *"Here we resolve this by..."*). When claiming an asymptotic scaling gain (e.g., $\Theta(d^2) \to \Theta(d)$), ground it with one concrete physical scale instance (*"reducing $10$-qubit measurement bases from ${\sim}10^6$ to ${\sim}10^3$"*) so the impact is immediately tangible.
- Self-check: *Can the reader find the gap and the "Here we" sentence in under ten seconds?*

## P5 — One paragraph, one point

The opening sentence states the issue; the closing sentence delivers the point. Do not end a paragraph on a side detail. For letters with tight length limits (e.g., PRL), outline at the paragraph level.

- Weak closing: *... This reduces sampling cost by 40%. All simulations were run on a 32-core node in Python.* (side detail steals stress)
- Strong closing: *... All simulations used identical noise models across protocols. Consequently, the adaptive schedule cuts sampling cost by 40% without increasing circuit depth.*
- **Result-unpacking sandwich (theory & Letter papers)**: Frame formal results in three beats—(1) 1–2 sentences motivating the quantity or regime → (2) clean Theorem / key equation → (3) 1–3 plain sentences immediately unpacking limiting cases, tightness, and practical takeaway while deferring heavy proofs via an exact pointer (`see Methods / End Matter / SM Sec.~S2`).
- Self-check: *If I keep only the first and last sentences, does the paragraph still make its point?*

## P6 — Conclusions add meaning, not repetition

State what was shown, what it means, the main limitations, and the outlook. Do not repeat the abstract, and do not introduce new results.

- Weak (abstract copy): *We presented a compiler that reduces circuit depth by 40% on 12 qubits.*
- Strong (meaning + limit + outlook): *By exploiting native entangling symmetries, our compiler cuts 12-qubit circuit depth by 40% without ancillas. While our cost model currently assumes uniform gate error rates, extending it to hardware-calibrated error maps provides a direct path to fault-tolerant routing.*
- Self-check: *Does the conclusion tell the reader something the abstract did not?*

## P7 — Abstract structure

Template (adapted from Nature's summary-paragraph guidance; compress for PRL):

1. Broad context (1 sentence)
2. Specific background (1–2)
3. Problem or gap (1)
4. Main result, starting "Here we show / demonstrate / report ..." (1)
5. What is new compared with prior work, with key numbers (1–2)
6. Broader implication (1)

Micro-example (compressed 4-sentence letter style):
- *(1–2)* Classical shadows predict many quantum properties from few measurements, yet coherent gate errors distort their reconstructions. *(3)* Existing mitigation methods either require exponential calibration or assume purely depolarizing noise. *(4–5)* Here we demonstrate a symmetry-verified shadow protocol that suppresses coherent bias by 82% on a 14-qubit processor while adding only 15% measurement overhead. *(6)* This overhead-light mitigation makes shadow tomography practical for mid-scale variational and benchmarking workloads.

Avoid citations and undefined abbreviations in the abstract. Check the target journal's length limits.

- Self-check: *Does the abstract contain at least one concrete number or result?*

---

## Standard skeleton

- **Title:** the specific finding or capability, not the general topic.
- **Abstract:** P7.
- **Introduction:** P4.
- **Results and discussion:** claims in logical order, each tied to a figure or table (P3).
- **Conclusions:** P6.
- **Methods / Supplemental Material:** everything needed to reproduce the work.

## Planning deliverable (task: Plan)

1. The main message in one sentence (P1)
2. The outline as claim sentences (P2)
3. A figure list, each with its one-sentence message (P3)
4. Gaps or missing evidence
