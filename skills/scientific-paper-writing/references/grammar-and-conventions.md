# Grammar and Scientific Conventions — codes G1–G9, C1–C5

These are usually minor fixes. In Fast mode, group them by code (itemized for short passages; code + count + locations for long manuscripts). In Learn mode, list them without discussion unless one code recurs three or more times—then teach it once as a full item.

---

## Grammar (common issues for non-native writers)

### G1 — Articles (a / an / the / none)

- A singular countable noun needs an article: *we prepare ~~quantum state~~* → *we prepare a quantum state*.
- **the**: specific, already mentioned, or unique (*the ground state*, *the Hamiltonian in Eq. (1)*, *the device used here*).
- **a / an**: one of many, or first mention (*a Hamiltonian of the form ...*, *an ancilla qubit*).
- **No article**: general plurals and uncountable nouns used generally (*Qubits decohere ...*, *Entanglement is a resource ...*, *quantum computing*).
- Self-check: *Is this noun singular and countable? Then it needs "a" or "the".*

### G2 — Agreement

- Subject and verb must agree, even when separated (see S1).
- *The number of qubits **is** ...*; *a number of qubits **are** ...*; *a set of circuits **is** ...*
- *data*: treat consistently; plural is standard in physical sciences (*the data show*).
- Self-check: *What is the head noun of the subject?*

### G3 — which / that

- **that** (no comma): restricts which one you mean. *The circuits that contain mid-circuit measurements fail.* (only those)
- **, which** (with comma): adds information about all of them. *The circuits, which contain mid-circuit measurements, fail.* (all of them)

### G4 — Dangling modifiers

The opening phrase must describe the subject that follows.

- Wrong: *Using zero-noise extrapolation, the energy error decreases.* (the error does not use ZNE)
- Right: *Using zero-noise extrapolation, we reduce the energy error.*

### G5 — "respectively"

Use only to pair two lists of equal length, in order.

- *The $T_1$ and $T_2$ times are 120 and 95 μs, respectively.*
- Do not use it with a single item, or when the pairing is already obvious.

### G6 — Comma splices

Two complete sentences cannot be joined by a comma alone.

- Wrong: *The gate fidelity is 99.7%, this exceeds the threshold.*
- Right: *... 99.7%, which exceeds the threshold.* / *... 99.7%; this exceeds ...* / two sentences.
- "however" is not a conjunction: *..., however, ...* joining two sentences → *...; however, ...* or a new sentence.

### G7 — Repeated connectors

Do not start consecutive sentences with *Moreover / Furthermore / In addition / Besides*. Usually the link is already clear from the topic position (S2), or a more specific connector fits better (*therefore*, *in contrast*).

- Before: *Moreover, the protocol needs no ancillas. Furthermore, it tolerates 1% readout noise.*
- After: *The protocol requires no ancillas and tolerates up to 1% readout noise.*

### G8 — Vague endings

Avoid *etc.*, *and so on*, or *...* in formal text. List all items, or use *such as* / *including* for examples.

- Before: *The method applies to superconducting qubits, trapped ions, neutral atoms, etc.*
- After: *The method applies to platforms including superconducting qubits, trapped ions, and neutral atoms.*

### G9 — Word choice and collocation (vs. S5)

**G9 vs. S5:** Use **G9** to fix unidiomatic English collocations or filler phrasing; use **S5** when a weak verb + nominalization hides the real action (prefer *we measured X* over *we performed a measurement of X*).

| Unidiomatic                          | Idiomatic                                   |
|--------------------------------------|---------------------------------------------|
| make an experiment                   | run an experiment / measure ... (S5)        |
| discuss about                        | discuss                                     |
| has a good agreement with            | agrees well with                            |
| the reason is because                | because / the reason is that                |
| comprise of                          | comprise / consist of                       |
| according to the results             | the results show                            |
| with the development of ...          | *(delete; start with the content)*          |
| In recent years, ... (as an opener)  | *(delete, or state the specific advance)*   |
| obviously / clearly                  | *(delete; if obvious, no need to say)*      |
| more and more                        | increasingly                                |

---

## Scientific conventions

Examples below use physics defaults; target-journal rules always take precedence.

### C1 — Symbols defined, notation consistent

- Define every symbol at first use, near its equation, and keep it consistent across text, figures, and Supplemental Material.
- Italic for variables; upright for labels, operators (`\exp`, `\operatorname{tr}`), and word subscripts.
- Before: *The ground energy $E_{gs}$ scales with $N$.* (undefined $N$, italic word subscript)
- After: *For $N$ qubits, the ground-state energy $E_{\mathrm{gs}}$ scales linearly with $N$.*

### C2 — Units

- Space between number and unit: *10 μs*, not *10μs*.
- Units in roman type (`\mathrm{}` or `siunitx` in LaTeX); no plural units (*5 ns*, not *5 nss*).
- Ranges use an en dash: *1–10 GHz*, not *1-10 GHz*.

### C3 — Equations punctuated

Display equations are part of the sentence: end them with a comma or period as grammar requires, and continue with lowercase *where* if the sentence continues.

- Before: *The energy is given by `\[ E = \langle \psi | H | \psi \rangle \]` Where $H$ is the Hamiltonian.*
- After: *The energy is given by `\[ E = \langle \psi | H | \psi \rangle, \]` where $H$ is the Hamiltonian.*

### C4 — Figure, equation, and reference citations

- Cite every figure in numerical order. Each caption should state the claim (P3), not only describe axes.
- APS style: *Fig. 1* mid-sentence, *Figure 1* at sentence start; *Eq. (1)* / *Equation (1)*; *Ref. [1]*.
- Before: *Fig. 2 shows the threshold, matching equation 3 and [12].*
- After: *Figure 2 shows the threshold, matching Eq. (3) and Ref. [12].*

### C5 — Abbreviations defined

- Define at first use, separately in the abstract and main text; do not define abbreviations used only once.
- Before: *We test QAOA on a 12-qubit chip. (QAOA never defined; later defines "single-shot readout (SSR)" and never uses SSR again.)*
- After: *We test the quantum approximate optimization algorithm (QAOA) on a 12-qubit chip ... single-shot readout ...*
