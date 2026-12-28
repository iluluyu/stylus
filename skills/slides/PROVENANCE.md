# Provenance and Licenses

## Skill Files Bundled in `stylus` (MIT)

All files stored inside `skills/slides/` — `SKILL.md`, `references/*.md`, `scripts/slides.mjs`, `examples/`, and `test/contracts.test.mjs` — are original `stylus` skill authoring guidance, launcher tooling, illustrative examples, and contract tests licensed under [MIT](LICENSE).

No prebuilt editor bundle, third-party fonts, or non-MIT upstream runtime files are vendored in this repository.

## External Runtime Dependency (Apache-2.0)

`skills/slides/scripts/slides.mjs` delegates all interactive slide editor, static markup and layout checking (`check`), asset upload (`upload`/`delete-asset`), design-system sync (`ds-sync`), live viewport/selection (`context`), comment thread (`comments`/`comment-reply`/`comment-resolve`), inbox (`wait`), archive, history, LAN sharing, PDF/HTML/editable-PPTX/PNG export, and PPTX/PDF import runtime operations to the standalone external npm package:

- **Package:** [`@openartifactsai/cli`](https://www.npmjs.com/package/@openartifactsai/cli) (`open-artifacts`)
- **Upstream repository:** [`openartifactsai/open-artifacts`](https://github.com/openartifactsai/open-artifacts) (evolved from `baoyu-design`)
- **Upstream license:** Apache-2.0
- **Install:** `npm install -g @openartifactsai/cli` (requires Node.js 22.18+)

When installed, `@openartifactsai/cli` provides the Slides runtime at `vendor/artifact-types/slides/scripts/cli.mjs`, which `scripts/slides.mjs` resolves automatically.
