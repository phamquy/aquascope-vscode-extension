---
feature: 014-test-module-analysis
---

# Tasks

Each line maps to a note in `vault/tasks/`. Status lives in the note, not here.

- [x] T-079 Probe test-mode runs (done when: `spikes/014-test-mode/probe.sh` repeats the spec's Appendix A with the pinned fork and a `cargo` wrapper that adds `--profile test`, for a library, a binary and a single-file crate, including the alternating runs; it records the first and later test-mode runs on a crate with dev-dependencies against the 60-second limit, the cost of a second run for a cursor outside any function, and what happens for a dev-dependency that resolves but is not downloaded, a library with `test = false`, and a test written with a dependency's attribute macro; the results are in the spec's Appendix B, and D2 and D3 are confirmed or revised there)
- [ ] T-080 Add the test-mode option to the fork (done when: `permissions --test-mode` makes the fork check the crate with `--profile test`, with and without `--crate-of`, and the interpreter does not take the flag; `plugin.rs` has a unit test of the command and `tests/analysis.rs` a test that a test module's functions are returned only when the source is compiled as a test crate (AC9); `cargo fmt --check`, clippy and `cargo test -p aquascope -p aquascope_front` pass; tag `v0.4.0-vscode.16` is pushed; the submodule, `pin.env` and ADR 0004 follow and the development bundle is rebuilt; `npm test` passes on it; R7, D5)
- [ ] T-081 Analyse again in test mode when no function is found (done when: a no-function result of the usual run, for a file in a package and for a file alone, is followed by one run in test mode on the same copy and target, whose function is shown as any other; other outcomes are unchanged; the second run's compile errors come from `cargo check --profile test`; its time limit is the usual one (D3); the output channel says the run was repeated; end-to-end tests cover AC1 to AC8 with a new binary fixture and a new single-file fixture; the README says test modules are analysed and what an assert-only test shows; a run on a real project with dev-dependencies is checked by hand and recorded in the note; the spec's criteria are ticked and feature 014 is `implemented` in the spec and `specs/product.md`; `npm run typecheck && npm run lint && npm test` pass; R1 to R6, R8 to R10, D1 to D4)

T-079 comes first: its measurements can revise D2 and D3, and the spec is revised before T-081 if they do. T-080 needs nothing from T-079 and can run alongside it. T-081 needs both: the fork's flag in the development bundle, and the settled decisions.
