<div align="right">

English | [简体中文](README.md)

</div>

# stylus

**Academic writing, scientific figures, presentations, and interactive review skills for AI coding agents** (9 orthogonal skills) — packaged as [Agent Skills](https://agentskills.io/specification) for Claude Code, Codex, Zed, dsh, zcode, opencode, pi, and other compatible environments.

stylus helps researchers **write clearly, draw clearly, present clearly, and review efficiently**. Every skill installs and runs independently: writing guides need zero runtime dependencies, scientific plotting pairs Python with Typst, native canvases ship a bundled local editor, slide decks export offline HTML and editable PPTX, and interactive preview & review run on standalone CLIs (MarkInk / TeXInk).

## Skills

| Skill | Description | Best For |
|---|---|---|
| [qpaper](skills/qpaper/) | LaTeX/REVTeX manuscript engineering: semantic macros & preambles, typed labels, `\cite`/`\rcite` usage, appendix/SM habits, and minimal templates. | Initializing quantum-info/physics LaTeX repos, auditing macro conflicts, labels, citations, and clean builds. |
| [scientific-paper-writing](skills/scientific-paper-writing/) | English journal writing: Whitesides structure, Gopen & Swan sentence flow, and Manchester Phrasebank, with Fast and Learn modes. | Planning, drafting, restructuring, or polishing high-impact journal manuscripts (PRL, Nature portfolio, PRX, etc.). |
| [math-writing](skills/math-writing/) | Mathematical writing standards: proof prose structure, equation grammar & punctuation, notation consistency, and Four-C review criteria. | Drafting, revising, translating, or reviewing mathematical theorems, proofs, derivations, and LaTeX math prose. |
| [clear-writing](skills/clear-writing/) | Clear English & Chinese writing: inspired by Karpathy's ASD-STE100 suggestion, covering concise sentences, active voice, consistent terms, and anti-AI-filler rules. | Writing or rewriting clear technical explanations, docs, tutorials, plain-language ZH/EN prose, or strict STE drafts. |
| [scifig](skills/scifig/) | Publication-grade vector figures: Python (`matplotlib`) for data plots, Typst for schematics and multi-panel composition, with automated linting and preview. | Creating journal-spec results plots, algorithm flowcharts, method overviews, and composite figures. |
| [design](skills/design/) | Native scientific composition canvas: based on claude-design (v2.12.1), authoring `canvas.json` and `.dc.html` with a bundled prebuilt local editor. | Collaboratively crafting paper Figure 1, architecture diagrams, mechanisms, and graphical abstracts. |
| [slides](skills/slides/) | Research speaker decks: narrative-driven 16:9 presentations using HTML `deck-stage`, with offline browser preview and export to PDF or editable PPTX. | Building lab meeting updates, conference talks, defense decks, and lecture slides. |
| [markdown-preview](skills/markdown-preview/) | Offline interactive Markdown visual canvas & review guide (powered by [MarkInk](https://github.com/iluluyu/markink)): Vue 3, `<math-expand>` derivations, theme-aware SVG, sandboxed HTML, bi-directional links, and multi-turn review. | Turning complex notes into readable interactive canvases, single-file offline HTML, or multi-turn browser review sessions. |
| [tex-preview](skills/tex-preview/) | Local LaTeX SyncTeX preview & review workflow (powered by [TeXInk](https://github.com/iluluyu/texink)): PDF↔TeX two-way jump, dark-paper mode, box/pen annotations, and live SSE replies. | Compiling, previewing, and running multi-turn collaborative reviews on single or multi-paper LaTeX projects (plus Markdown notes). |

## Skill Layering & Human-Agent Collaboration

### Zero-Conflict 3×3 Orthogonal Layering

- **Writing & Manuscript**: `qpaper` (LaTeX/REVTeX templates, macros & citations) · `scientific-paper-writing` (English journal narrative & Fast/Learn revision) · `math-writing` (proof prose & Four-C math review) · `clear-writing` (clear EN/ZH technical prose & anti-AI-filler)
- **Figures & Decks**: `scifig` (Python+Typst publication-grade vector plots & schematics) · `design` (native local-editor collaborative composition canvases) · `slides` (16:9 HTML speaker decks & editable PPTX)
- **Interactive Reading & Review Desk**: `markdown-preview` (MarkInk interactive visual explainers) · `tex-preview` (TeXInk PDF↔TeX SyncTeX review desk)

### Unified 3-State Review Loop & Shared Workspace

`design`, `markdown-preview`, and `tex-preview` share a project-local `designs/` directory for cross-session canvas lookup and symmetric **async + live SSE** human-Agent review:

```text
your-project/
├── paper/                 # LaTeX manuscript sources
├── notes/                 # Markdown notes and interactive canvases
└── designs/               # Maintained by Agent & tools (kept out of host README/docs)
    ├── ROADMAP.md         # Agent-maintained map: canvases ↔ manuscript sections, exports, status
    ├── fig1-overview/     # Native design canvas (project/canvas.json)
    └── rev/               # Shared MarkInk & TeXInk review state (auto-gitignored)
        ├── index.json     # Active entries, launch flags & open/replied/resolved counts
        ├── history.git/   # Local bare Git review history (one branch per TeX/MD doc)
        └── tex/           # PDF, SyncTeX, and source cache for review navigation
```

**Multi-paper & mixed desk**: pass multiple `.tex` main files and Markdown directories to one command, then switch entries from the top-left title in a single tab (other entries build on demand; runs fully offline once dependencies are installed):

```bash
texink paper-a/main.tex paper-b/main.tex notes/ --detach
```

**Unified 3-state lifecycle (`open` → `replied` → `resolved`)**:
1. **Open (`open`)**: Saving text, box, or pen annotations in the browser commits to `designs/rev/history.git` and updates `designs/rev/index.json`.
2. **Replied / Awaiting Confirmation (`replied`)**: The Agent recovers context via `markink/texink review list` and `designs/ROADMAP.md`, then pulls `review annotations --brief --status open`. Explanatory *"why?"* notes receive an in-thread answer without editing source prose; edit requests are batch-applied bottom-to-top, linked figures updated, previews/builds verified, and summarized via `review reply`. Replies push **instantly to open browser tabs via SSE** and drop out of the next `--status open` pull.
3. **Resolved (`resolved`) or Auto-Reopen**: Any reviewer follow-up in the browser automatically reopens the thread to `open`; when satisfied, the reviewer resolves it in the browser (or the Agent archives it via `review reply ... --resolve` / `review resolve`).

## Installation

Clone the repository once, then link or copy the desired skills into your agent's skills directory:

```bash
git clone https://github.com/iluluyu/stylus.git
cd stylus
```

### 1. Symlink to Agents (Recommended)

Using the standard shared directory `~/.agents/skills/` (supported by Codex, Zed, dsh):

```bash
mkdir -p ~/.agents/skills
ln -s "$(pwd)/skills/qpaper"                   ~/.agents/skills/
ln -s "$(pwd)/skills/scientific-paper-writing" ~/.agents/skills/
ln -s "$(pwd)/skills/math-writing"             ~/.agents/skills/
ln -s "$(pwd)/skills/clear-writing"            ~/.agents/skills/
ln -s "$(pwd)/skills/scifig"                   ~/.agents/skills/
ln -s "$(pwd)/skills/design"                   ~/.agents/skills/
ln -s "$(pwd)/skills/slides"                   ~/.agents/skills/
ln -s "$(pwd)/skills/markdown-preview"         ~/.agents/skills/
ln -s "$(pwd)/skills/tex-preview"              ~/.agents/skills/
```

### 2. Individual Skill Installation

To obtain a single skill without a full setup, copy directly or download via `npx degit`:

```bash
# Copy from a cloned repository
mkdir -p ~/.agents/skills
cp -r skills/math-writing ~/.agents/skills/

# Or fetch directly without cloning
mkdir -p ~/.agents/skills
npx degit iluluyu/stylus/skills/math-writing ~/.agents/skills/math-writing
```

### Common Agent Directories

| Agent | Skills Directory |
|---|---|
| Codex (OpenAI) / Zed / dsh | `~/.agents/skills/` |
| Claude Code | `~/.claude/skills/` |
| dsh (dedicated) | `~/.dsh/skills/` |
| zcode (Z.ai) | `~/.zcode/skills/` |
| opencode | `~/.config/opencode/skills/` |
| pi | `~/.pi/agent/skills/` |

## Dependencies & Quick Start

Each skill declares its own runtime requirements:

- **qpaper / scientific-paper-writing / math-writing / clear-writing**: Pure Markdown rules and reference checklists with no runtime dependencies; `qpaper` also bundles minimal starter `.tex`/`.bib` templates under [skills/qpaper/assets/](skills/qpaper/assets/) and uses your local TeX toolchain for optional build checks.
- **scifig**: Uses Python (`matplotlib`, `numpy` for data plots) and Typst (for schematics and multi-panel composition); validate an example figure:
  ```bash
  python skills/scifig/scripts/check.py skills/scifig/examples/fig_method.typ
  ```
  See [scifig SKILL.md](skills/scifig/SKILL.md) for full environment and font requirements.
- **design**: Requires Node.js 20+. Bundles the complete precompiled editor; no `npm install` needed:
  ```bash
  node skills/design/scripts/artifact.mjs open skills/design/examples/research-canvas
  ```
- **slides**: Requires Node.js 22.18+. Preview locally (open `http://127.0.0.1:4311/examples/research-deck/index.html`):
  ```bash
  node skills/slides/scripts/serve.mjs skills/slides 4311
  ```
  The PPTX export toolchain requires Chromium and Playwright; install dependencies before first export:
  ```bash
  npm ci --prefix skills/slides/agents/gen-pptx
  npm exec --prefix skills/slides/agents/gen-pptx -- playwright install chromium
  npm run build --prefix skills/slides/agents/gen-pptx
  ```
- **markdown-preview / tex-preview**: Lightweight authoring & review skills backed by standalone npm CLIs [MarkInk](https://github.com/iluluyu/markink) (`markink`, requires Node.js 22.18+; Git for persistent reviews) and [TeXInk](https://github.com/iluluyu/texink) (`texink`, also requires `latexmk`, `synctex`, and a TeX distribution):
  ```bash
  npm install -g markink texink
  markink notes/ --detach
  texink paper/main.tex --detach --wait
  ```
  Either CLI can also run without global installation via `npx -y markink` or `npx -y texink`. See [markdown-preview SKILL.md](skills/markdown-preview/SKILL.md) and [tex-preview SKILL.md](skills/tex-preview/SKILL.md) for all flags and review commands.

## Sources & Credits

- **qpaper**: Distilled from evidence-backed LaTeX conventions across the MQSECG paper and `arXiv:2606.20003v1`, plus minimal starter templates.
- **scientific-paper-writing**: Built on Gopen & Swan's *The Science of Scientific Writing*, Whitesides' *Whitesides' Group: Writing a Paper*, and the University of Manchester *Academic Phrasebank*.
- **math-writing**: Adapted from John M. Lee's *Guidelines for Writing Proofs* (University of Washington) and the Four-C academic review criteria.
- **clear-writing**: Adapted from [ashryaagr/karpathy-output-style](https://github.com/ashryaagr/karpathy-output-style/tree/main/skills/clear-writing) (inspired by Andrej Karpathy's ASD-STE100 suggestion), extended with Simplified Chinese clear-writing rules; see [clear-writing provenance](skills/clear-writing/PROVENANCE.md).
- **scifig**: Original Nature/Science/NeurIPS-style Python (`matplotlib`) + Typst (`@preview/fletcher`) scientific plotting system with automated lint scripts.
- **design**: Built on `claude-design` from [baoyu-design v2.12.1](https://github.com/JimLiu/baoyu-design/tree/7db9784ac4f4974d78ab166c7db1c706c0481c3d), retaining the native canvas format, local editor, and scientific constraints.
- **slides**: Built on the HTML `deck-stage` component and standalone PPTX export toolchain, informed by `claude-slides` presentation guidance from the same release.
- **markdown-preview / tex-preview**: Original human-Agent visual preview and 3-state review workflows paired with standalone open-source CLIs [MarkInk](https://github.com/iluluyu/markink) and [TeXInk](https://github.com/iluluyu/texink).

## License

Original content and integration tools are licensed under [MIT](LICENSE). Upstream components, editor snapshots, and third-party libraries retain their respective terms; see [design provenance](skills/design/PROVENANCE.md) and [slides provenance](skills/slides/PROVENANCE.md).
