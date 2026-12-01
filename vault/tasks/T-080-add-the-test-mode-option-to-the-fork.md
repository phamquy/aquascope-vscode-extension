---
id: T-080
title: "Add the test-mode option to the fork"
status: review
priority: medium
feature: "014-test-module-analysis"
created: 2026-12-01
---

# T-080 Add the test-mode option to the fork

Spec: [[specs/features/014-test-module-analysis/spec.md]]
Plan: [[specs/features/014-test-module-analysis/plan.md]]

## Done when

- [x] In `vendor/aquascope`, on a branch from `vscode-v0.4.0`: `permissions --test-mode` makes `modify_cargo` add `--profile test` to cargo's command, with and without `--crate-of`; without the flag the command is as today; the interpreter does not take the flag (R7, D5)
- [x] `plugin.rs` has a unit test of the command with and without the flag, and `tests/analysis.rs` a test that a test module's functions are returned when the source is compiled as a test crate and not when it is compiled as a library (AC9)
- [x] `cargo fmt --check`, `cargo clippy -p aquascope -p aquascope_front -- -D warnings` and `cargo test -p aquascope -p aquascope_front` pass
- [x] The branch is pushed with a pull request into `vscode-v0.4.0`, and tag `v0.4.0-vscode.16` is pushed
- [x] The submodule and `pin.env` name the new commit and tag, ADR 0004 has a section for the change, and the development bundle is rebuilt
- [x] `npm run typecheck && npm run lint && npm test` pass on the rebuilt bundle

## Notes

- Fork: branch `test-mode`, one commit `abd796b` on `vscode-v0.4.0`, tag `v0.4.0-vscode.16`, pull request [phamquy/aquascope#7](https://github.com/phamquy/aquascope/pull/7). The pull request is open, not merged: until it is, the pinned commit is one ahead of the tip of `vscode-v0.4.0`.
- Change: the `permissions` subcommand has `--test-mode`, and `modify_cargo` adds `--profile test` to cargo's command when it is set. The flag is on the subcommand, so `interpreter --test-mode` is refused (D5). Nothing else in the fork changed.
- Fork tests: `plugin.rs` checks the arguments with and without the flag, for `interpreter` and `preload`, and that the interpreter refuses it. `tests/analysis.rs` compiles one source as a library and with `--test` and gets 1 and 3 bodies, each with steps (AC9). `cargo fmt --check`, clippy with `-D warnings` and `cargo test -p aquascope -p aquascope_front` pass, with no snapshot changed.
- With the rebuilt bundle, by hand: the `targets` library returns 1 body, 3 with `--test-mode`, and 1 again in the same build folder; T-079's `bin-tests` returns 2 and 3; a single-file crate with no `--crate-of` returns 1 and 3. This is what T-079's probe got through its `cargo` wrapper, now from the flag itself.
- Extension: the submodule, `pin.env` and ADR 0004 name the new commit and tag. Nothing passes the flag yet, so the extension behaves as before; T-081 uses it. The TypeScript bindings are unchanged, since the output's types are.
- `pin.test.ts` reads the commit git has recorded for the submodule, so it fails until the submodule's new commit is staged.
- Checks: `npm run typecheck`, `npm run lint` and `npm test` pass against the rebuilt bundle, with 266 passing and 2 pending (the process-kill tests that do not run on macOS).
