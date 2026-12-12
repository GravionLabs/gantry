# ADR 0006: ESLint for Angular templates and the Helix lint preset

- Status: Proposed
- Date: 2026-11-27
- Issues: #159, #195

## Context

[ADR 0004](0004-lint-and-format-with-oxlint-and-oxfmt.md) moved linting to oxlint and noted a gap: oxlint does not read Angular templates, and ESLint for templates only could be added back. The Helix lint preset (`@gravionlabs/helix-lint`) needs exactly that: its rule `helix/no-raw-control` is an ESLint template rule, and its Stylelint preset checks the component styles.

## Decision

`pnpm lint` runs `oxlint`, then ESLint and Stylelint. This follows ADR 0006 of GravionLabs/skills (oxlint and oxfmt everywhere, ESLint only for Angular templates).

- ESLint lints templates only: `.html` files and, through the `angular-eslint` inline-template processor, the inline templates in `.ts` files. It runs with `--max-warnings 0`. TypeScript stays with oxlint.
- Deviation from ADR 0006 of GravionLabs/skills, which names template files: the grid cell renderers (`src/app/grid/cells.ts`) keep inline templates, so the inline-template processor lints them too. A cell renderer is a few lines of markup next to its class; a separate `.html` file per renderer adds files without making the markup easier to read.
- Stylelint (`stylelint.config.mjs`) lints `src/**/*.css`, `src/styles.scss` (through `postcss-scss`) and the inline `styles` of components (through `postcss-angular`). It adds to the preset: a ban on native control type selectors, `.btn*` classes and px/rem sizes in the `font` shorthand; `hwb`, `lab`, `lch`, `oklab` and `oklch` next to the preset's `rgb` and `hsl`; and `no-unknown-custom-properties` against the Helix stylesheets and `src/tokens.css` (`referenceFiles`), so a mistyped token without a fallback fails.
- The Gantry color tokens are the only literal colors outside the log viewer and live in `src/tokens.css`, which has the one allowlist entry for them; `src/styles.scss` holds no literal color.
- Exceptions live in `scripts/lint/helix-allow.json`: one file and one rule per entry, each with a reason; `helixAllow` throws without one. An entry that suppresses no finding fails the probe spec.
- `src/testing/lint-probe/` holds deliberate violations; `src/testing/lint-probe.spec.ts` fails when a rule stops reporting.

## Consequences

- The template-rule gap of ADR 0004 is closed for the Helix rules; the other `angular-eslint` template rules are not enabled.
- Two more lint tools in the dev dependencies. `@gravionlabs/helix-lint`, `stylelint`, `postcss-angular`, `postcss-scss`, `eslint`, `angular-eslint` and `@angular-eslint/template-parser` are pinned exactly, because the probe spec expects exact rule ids.
- `no-unknown-custom-properties` skips a `var()` with a fallback, so `var(--x, 0)` is not checked. Custom properties set at runtime (`--hx-font-family`) are read with a fallback for that reason.
- The built-in Stylelint rule is used instead of the `stylelint-value-no-unknown-custom-properties` plugin, which points to it as its successor; no further dependency.

## Alternatives

- **Stay with oxlint only:** no raw-control check; a new raw control would pass.
- **A hand-written spec like the former `component-styles.spec.ts`:** covers styles only, not templates, and duplicates the preset.
