# AGENTS.md

Generated text (docs, issues, commits, code) is written in US English.

## Architecture rules

- Gantry is a client only; it never installs or manages a runtime ([ADR 0001](docs/adr/0001-scope-and-stack.md)).
- **`crates/gantry-core`** has no Tauri or UI dependency, so it is tested without system libraries. New logic belongs here.
- **`src-tauri`** (crate `gantry-app`) is a thin shell: a command converts arguments, calls the core and maps errors.
- **`src`** (Angular): calls to Tauri commands live in `src/app/core`.
- **Endpoints are explicit:** every core operation takes the endpoint it acts on; there is no hidden global connection.
- **No secrets in plain files:** SSH keys stay with the user's SSH agent and config; Gantry stores no passwords.
- **Tests never need a running engine** unless marked `#[ignore]` with the reason; use `bollard` mocks or fixtures.

## UI style guide

Before changing UI, read the base guide `node_modules/@gravionlabs/helix-ui/styleguide/STYLEGUIDE.md`, then [`docs/STYLEGUIDE.md`](docs/STYLEGUIDE.md), which lists this project's rules and deviations; read a deep-dive file of either when its condition applies. Both are binding: a deviation needs a reason in the PR description.

## Verification

```sh
pnpm lint && pnpm format:check && pnpm test && pnpm build
pnpm test:contrast
cargo fmt --all --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
```

`cargo clippy`/`cargo test` of `gantry-app` need the Tauri system libraries (`libwebkit2gtk-4.1-dev` and friends) and a built frontend (`pnpm build`).

Fix a lint finding; an exception is an entry in `scripts/lint/helix-allow.json`. `@gravionlabs/helix-lint`, `stylelint`, `postcss-angular`, `postcss-scss`, `eslint`, `angular-eslint`, `@angular-eslint/template-parser` and `typescript-eslint` are pinned exactly; raise them together.

## Issues, branches and pull requests

- One branch and one PR per PBI.
- Work is integrated on `release/next`; `main` only receives a finished release branch.
- Decisions get the `needs-decision` label and an ADR; wait for the owner to accept it.
