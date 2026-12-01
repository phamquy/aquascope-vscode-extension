---
id: T-080
title: "Add the test-mode option to the fork"
status: todo
priority: medium
feature: "014-test-module-analysis"
created: 2026-12-01
---

# T-080 Add the test-mode option to the fork

Spec: [[specs/features/014-test-module-analysis/spec.md]]
Plan: [[specs/features/014-test-module-analysis/plan.md]]

## Done when

- [ ] In `vendor/aquascope`, on a branch from `vscode-v0.4.0`: `permissions --test-mode` makes `modify_cargo` add `--profile test` to cargo's command, with and without `--crate-of`; without the flag the command is as today; the interpreter does not take the flag (R7, D5)
- [ ] `plugin.rs` has a unit test of the command with and without the flag, and `tests/analysis.rs` a test that a test module's functions are returned when the source is compiled as a test crate and not when it is compiled as a library (AC9)
- [ ] `cargo fmt --check`, `cargo clippy -p aquascope -p aquascope_front -- -D warnings` and `cargo test -p aquascope -p aquascope_front` pass
- [ ] The branch is pushed with a pull request into `vscode-v0.4.0`, and tag `v0.4.0-vscode.16` is pushed
- [ ] The submodule and `pin.env` name the new commit and tag, ADR 0004 has a section for the change, and the development bundle is rebuilt
- [ ] `npm run typecheck && npm run lint && npm test` pass on the rebuilt bundle

## Notes
