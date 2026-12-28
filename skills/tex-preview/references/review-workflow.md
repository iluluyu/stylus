# Worked TeXInk Review Session

This walkthrough shows a complete human-Agent review round on a multi-file LaTeX manuscript using the unified 3-state lifecycle (`open` → `replied` → `resolved`).

## 1. One-Command Detached Launch

Launch TeXInk and wait for the initial build in a single call:

```bash
texink paper/main.tex --detach --wait --engine xelatex
```

Example JSON output:

```json
{
  "url": "http://127.0.0.1:4322/",
  "pid": 48210,
  "main": "/abs/project/paper/main.tex",
  "stateDir": "/abs/project/designs/rev/tex/a9c1f2e0",
  "id": "build-001",
  "building": false,
  "error": ""
}
```

Share `url` with the reviewer and keep the process running.

## 2. Recover Session Context

In a later turn or new session, recover entry paths, flags, and linked canvases before editing:

```bash
texink review list
```

Also read `designs/ROADMAP.md` (if present) to map manuscript figures to their editable `designs/<slug>/` canvases or `scifig` source scripts.

## 3. Pull the Compact Open Queue

```bash
texink review annotations paper/main.tex --brief --status open --engine xelatex
```

Example 3-item queue covering a question, a prose/equation edit, and a figure sketch:

```json
[
  {
    "id": "ann-101",
    "status": "open",
    "kind": "text",
    "file": "sections/method.tex",
    "line": 42,
    "text": "Why do we need the damping term lambda*I here instead of plain H^{-1}?"
  },
  {
    "id": "ann-102",
    "status": "open",
    "kind": "text",
    "file": "sections/method.tex",
    "line": 88,
    "text": "Tighten this sentence and change Eq. (4) norm to the H-weighted norm."
  },
  {
    "id": "ann-103",
    "status": "open",
    "kind": "pen",
    "file": "sections/method.tex",
    "line": 65,
    "page": 3,
    "text": "Swap the two feedback arrows in Fig. 1 so correction feeds into latent h."
  }
]
```

## 4. Branch A: Explanatory Question (`ann-101` — Reply Only)

Inspect the local thread without touching `.tex` files:

```bash
texink review annotation paper/main.tex ann-101 --engine xelatex
texink review reply paper/main.tex ann-101 \
  'The damping term $\lambda I$ keeps $(H+\lambda I)$ invertible when $H$ is near-singular or noisy; as $\lambda \to 0$ it recovers Newton, and as $\lambda \to \infty$ it reduces to GD. If you want a one-sentence note added after line 42, reply here and I will insert: "Here $\lambda > 0$ regularizes small curvature directions."' \
  --engine xelatex
```

- The reply pushes live to the open browser tab via SSE and updates `ann-101` from `open` to `replied` (excluded from the next `--status open` pull).
- If the reviewer sends a follow-up message in the browser asking to insert that sentence, `ann-101` automatically reopens to `open`.

## 5. Branch B: Batch Source Edits & Figure Update (`ann-102`, `ann-103`)

1. **Read exact source context and pen strokes** before modifying anything:
   ```bash
   texink review source paper/main.tex sections/method.tex 60:95 --engine xelatex
   texink review annotation paper/main.tex ann-103 --full --engine xelatex
   ```
2. **Edit bottom-to-top** in `sections/method.tex` (line 88 first, then line 65 caption/figure reference if needed) so earlier line edits never shift later targets.
3. **Update the linked figure**: follow `designs/ROADMAP.md` to edit `designs/fig1-overview/project/` (or the `scifig` script), re-export `paper/figures/fig1.pdf`, and update `designs/ROADMAP.md` status.
4. **Verify clean auto-rebuild** before replying:
   ```bash
   curl -s http://127.0.0.1:4322/api/state
   # Confirm: "building": false, "error": ""
   ```
5. **Reply concisely** (leave as `replied` for reviewer confirmation, or pass `--resolve` only when the reviewer explicitly requested direct resolution):
   ```bash
   texink review reply paper/main.tex ann-102 \
     'Tightened the sentence at line 88 and updated Eq. (4) to $\|g_t\|_{(H+\lambda I)^{-1}}$. Clean xelatex build verified.' \
     --engine xelatex
   texink review reply paper/main.tex ann-103 \
     'Updated Fig. 1 in designs/fig1-overview so the correction arrow feeds into latent $h$, re-exported fig1.pdf, and verified clean rebuild.' \
     --engine xelatex
   ```
