---
feature: 014-test-module-analysis
---

# Plan

## Approach

The feature has three parts, built in this order: a probe that measures what the spec left unmeasured, a small option in the Aquascope fork, and the second run in the extension. The probe comes first because its numbers can revise two decisions (D2 and D3), and the extension's part is written to whatever they turn out to be.

**The probe.** The spec's Appendix A came from crates that were thrown away, so the probe repeats those runs as a script, `spikes/014-test-mode/probe.sh`, in the style of spike 008's. The pinned fork has no test-mode option yet, so the script puts a wrapper named `cargo` first on `PATH` that adds `--profile test` to the `cargo check` the fork starts, which is how Appendix A was made. Beyond repeating Appendix A, it measures what the decisions rest on: the first and later test-mode runs on a crate with dev-dependencies, against the usual time limit of 60 seconds (D3); the cost of the second run when the cursor is outside any function (D2); and three cases nobody has tried: a dev-dependency that resolves but was never downloaded, a library with `test = false`, and a test written with an attribute macro from a dependency. The results go into the spec as Appendix B, and D2 and D3 are confirmed or revised there before any code depends on them.

**The fork.** The `permissions` subcommand gains a flag, `--test-mode`, and `modify_cargo` adds `--profile test` to cargo's command when it is set. The flag is on the subcommand and not on the top-level arguments because the interpreter must not take it (D5). It works with and without `--crate-of`, since `modify_cargo` runs after rustc_plugin has built either command line (R7). Nothing else in the fork changes: the probe showed that the analysis, rustc_plugin's crate filter and its removal of a library's earlier build all behave correctly in test mode as they are. The change goes through the fork's usual steps: a branch from `vscode-v0.4.0`, Aquascope's own checks, tag `v0.4.0-vscode.16`, the submodule and `pin.env` moved to it, the development bundle rebuilt, and a section in ADR 0004.

**The extension.** In `src/analysis/command.ts`, the part of `analyzeCrate` that runs Aquascope and selects the function becomes a step that takes the mode, and so does the matching part of `analyzeFile`. Each is run in the usual mode first, exactly as today. Only when that run's outcome is the no-function result is the step run again in test mode (D1, D2); every other outcome, including a build failure of the usual run, is returned as it is, because a crate that does not build normally does not build in test mode either. The second run reuses what the first prepared: the same copy of the project, the same build folder and the same progress notification, whose message changes to say that the test code is being analysed. The output channel gets a line saying the run is being repeated in test mode (R8). In test mode the step passes `--test-mode` to Aquascope, and when it has to ask cargo for compile errors it adds `--profile test` to that `cargo check`, so that an error inside the test module is the one reported (R4).

The second run has the usual time limit, in both paths (D3). T-079's probe built a test-mode crate's dev-dependencies, 16 crates with two proc macros among them, in 5.1 seconds, so the first test-mode run on a project needs no step of its own, no marker file and no separate progress message. Where feature 008's preload failed and the usual run therefore has no limit, the second run has none either.

Alternatives considered. Analysing always in test mode, and choosing the mode from the file's text, were both rejected in the spec (D1). Adding `--profile test` from the extension, with no fork change, was rejected because the fork builds cargo's command line itself and runs `cargo` by name, so the only way in from outside is a wrapper on `PATH`; that is acceptable in a probe but not in the product, where it would put a script between the fork and the bundled cargo on every platform. Setting `--cfg test` through `RUSTFLAGS` was rejected because it reaches every dependency, forcing them to rebuild and to compile their own test-only code, and because without the compiler's `--test` flag a `#[test]` function is removed. Extending `preload` to build dev-dependencies for every project was rejected because most runs never need them.

## VS Code APIs and contribution points

- None. No command, setting or contribution is added: the second run is part of **Aquascope: Analyze Function at Cursor** and of Analyze This File Alone, and the existing `aquascope.timeout` setting governs it as it does the first.

## Files touched

- `spikes/014-test-mode/probe.sh`, its `cargo` wrapper and its fixture crates: the probe.
- `vendor/aquascope/crates/aquascope_front/src/plugin.rs`: the `--test-mode` flag and the argument added in `modify_cargo`, with a unit test.
- `vendor/aquascope/crates/aquascope/tests/analysis.rs`: a test that a source compiled as a test crate returns the bodies of its test module, and compiled as a library does not (AC9).
- `spikes/002-toolchain-bundling/pin.env`, the submodule's commit, and `docs/adr/0004-build-aquascope-from-a-fork.md`: the new tag.
- `src/analysis/command.ts`: the second run in both paths, the mode on the Aquascope and `cargo check` commands, and the progress and output-channel lines.
- `src/test/fixtures/projects/`: a small package whose `src/main.rs` has a test module (AC3); `src/test/fixtures/workspace/`: a single file with a test module (AC4). The `targets` fixture already has what AC1, AC2, AC5 and AC6 need.
- `src/test/suite/testModule.test.ts` (new) and `src/test/suite/analyze.test.ts`: the end-to-end tests. The feature has a suite of its own, because `crate.test.ts` ends with feature 008's check that its runs left the fixtures unchanged.
- `README.md`: the sentence that says functions in `#[cfg(test)]` modules cannot be analysed (R10).
- `specs/features/014-test-module-analysis/spec.md` (Appendix B, the criteria and the status), `tasks.md`, the task notes, and `specs/product.md`'s index.

## Risks

- The first test-mode run on a real crate may be slow, because dev-dependencies such as test frameworks can be large and nothing has built them. The probe's crate took 5.1 seconds (D3), but a project with many more, a slower machine or Windows could pass the limit. The user then gets the timeout message, and a second try continues from the crates cargo finished. T-081's hand check on a real project is the place this would show.
- A cursor outside any function now costs a second run before the no-function message (D2): 0.3 to 0.45 seconds in the probe, and on a crate with dev-dependencies the first such run also pays for building them, 5.1 seconds there.
- A dev-dependency that is resolved but not downloaded fails only the second run. The probe showed cargo's error is `failed to download`, which the extension already turns into feature 008's missing-dependency message, saying to run `cargo fetch`.
- A target with `test = false` in its manifest turned out not to be a risk: the probe showed `cargo check --lib --profile test` analyses it in test mode like any other.
- Tests written with an attribute macro from a dependency, such as an async runtime's, are rewritten by the macro. The probe's `#[tokio::test]` was found at its own line with an empty table, the same as an assert-only test. This is recorded as a limit, not fixed here.
- A test made only of assertions is found but has an empty table. The panel already says there is nothing to show in that case (feature 011), so the risk is only that users read it as a failure; the README sentence says what to expect.
- The submodule, the pin and the development bundle must move together, or `pin.test.ts` and the end-to-end tests fail. The fork task ends with the bundle rebuilt, so the extension task starts from a bundle that has the flag.
- Cargo keeps separate build records for the two modes in one build folder. The probe's alternating runs returned correct results, and the script repeats that check, because a stale result here would show the wrong functions with no error.

## Test strategy

- Fork: a unit test in `plugin.rs` that the flag adds `--profile test` to cargo's command and that its absence adds nothing, and that the interpreter cannot be given it; a test in `tests/analysis.rs` for AC9. `cargo fmt --check`, `cargo clippy -p aquascope -p aquascope_front -- -D warnings` and `cargo test -p aquascope -p aquascope_front` pass.
- End to end, on the development bundle, in `testModule.test.ts`: the helper function and the `#[test]` function of the `targets` fixture's test module are analysed (AC1, AC2); a `#[test]` function of ordinary statements in a binary's `main.rs` is drawn with steps (AC3); `double` is analysed as before (AC5); a cursor outside every function gets the no-function message (AC6); a compile error inside the test module, made with an unsaved edit as feature 008's AC9 test does, is reported with its file and line (AC7); and the fixture folders are unchanged afterwards, which the suite's existing snapshot check covers once the new fixture is added to it (AC8).
- End to end, in `analyze.test.ts`: a single file with a test module gets a result for a function in the module (AC4), and feature 003's tests pass unchanged.
- Whether a run was repeated is checked through the lines the run logs, not through timing: `double` logs one Aquascope run (AC5) and the test function two. If the suite cannot read those lines today, the step that decides on the second run is made a function that a unit test can call with a captured selection.
- `npm run typecheck && npm run lint && npm test` (AC10).
- By hand, recorded in the last task's note: a unit test in a real project with dev-dependencies, first run and second run, to see the progress messages and the time.
