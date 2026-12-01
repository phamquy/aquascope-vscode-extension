---
id: T-079
title: "Probe test-mode runs"
status: review
priority: medium
feature: "014-test-module-analysis"
created: 2026-12-01
---

# T-079 Probe test-mode runs

Spec: [[specs/features/014-test-module-analysis/spec.md]]
Plan: [[specs/features/014-test-module-analysis/plan.md]]

## Done when

- [x] `spikes/014-test-mode/probe.sh` repeats the spec's Appendix A with the pinned fork and a `cargo` wrapper that adds `--profile test`: a library, a binary and a single-file crate, in both modes, and the alternating runs in one build folder
- [x] It records the first and later test-mode runs on a crate with dev-dependencies, against the usual 60-second limit (D3), and the cost of the second run for a cursor outside any function (D2)
- [x] It records what cargo and Aquascope report for a dev-dependency that resolves but is not downloaded, a library with `test = false`, and a test written with a dependency's attribute macro, if such a crate is in the cargo cache
- [x] The results are in the spec's Appendix B, and D2 and D3 are confirmed or revised there; if either is revised, `plan.md` and T-081's note are brought in line

## Notes

- Script: `bash spikes/014-test-mode/probe.sh` needs the development bundle (`npm run dev-bundle`) and, in the cargo cache, `serde_json`, `tokio` with its macros, and `itoa`. Each run works in a new folder under `spikes/014-test-mode/work/`, which git ignores, and prints `report.txt`. The fork has no test-mode option yet, so `cargo-shim.sh` stands in for `cargo` and adds `--profile test` to the fork's `cargo check`.
- Appendix A holds: the library, the binary and the single-file crate returned the same counts as the hand runs, and alternating the two modes in one build folder never returned a stale result.
- D2 confirmed and D3 settled, in the spec: a second run is 0.3 to 0.45 s once built; the first test-mode run on the crate with `serde_json` and `tokio` built 16 crates in 5.1 s. D3 is therefore the usual time limit with nothing special for the first run, and the plan's marker file and separate progress message are dropped. `plan.md`, `tasks.md` and T-081's note say so.
- The three untried cases: a dev-dependency never downloaded fails only the test-mode run, with an error the extension already reads as a missing dependency; a library with `test = false` is analysed in test mode anyway; a `#[tokio::test]` is found with an empty table.
- For T-081: with a type error inside the test module, the test-mode analysis exits 0 and returns a `BuildError` with the function's range and file, and `cargo check` names the error only with `--profile test`. That is the shape feature 008's compile-error path already handles.
- Not measured: a project with a much larger set of dev-dependencies, a slower machine, and Windows.
- This pull request also carries the feature's spec, plan, task list and task notes, which were written and approved before the branch existed.
- Checks: `npm run typecheck`, `npm run lint` and `npm test` pass against the development bundle, with 266 passing and 2 pending (the process-kill tests that do not run on macOS). The task changes no extension code.
