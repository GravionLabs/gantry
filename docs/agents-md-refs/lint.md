# Lint

- Fix a finding. An exception is an entry in `scripts/lint/helix-allow.json` with one file, one rule and a concrete reason (no globs).
- An allowlist entry that suppresses nothing fails `src/testing/lint-probe.spec.ts`; remove it.
- Literal colors for tokens go in `src/tokens.css`.
- `@gravionlabs/helix-lint`, `stylelint`, `postcss-angular`, `postcss-scss`, `eslint`, `angular-eslint`, `@angular-eslint/template-parser` and `typescript-eslint` are pinned exactly; raise them together and run `src/testing/lint-probe.spec.ts`.
- Why oxlint, ESLint for templates only and Stylelint: [ADR 0006](../adr/0006-eslint-for-templates-and-helix-lint.md).
