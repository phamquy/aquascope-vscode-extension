---
id: T-081
title: "Analyse again in test mode when no function is found"
status: review
priority: medium
feature: "014-test-module-analysis"
created: 2026-12-01
---

# T-081 Analyse again in test mode when no function is found

Spec: [[specs/features/014-test-module-analysis/spec.md]]
Plan: [[specs/features/014-test-module-analysis/plan.md]]

## Done when

- [x] For a file in a package, a no-function result of the usual run is followed by one run with `--test-mode` on the same copy and target, and the function it finds is shown as any other; every other outcome of the usual run is returned unchanged, with no second run (R1, R3, R5, D1, D2)
- [x] The same for a file analysed alone, including through Analyze This File Alone (R2)
- [x] When the second run finds nothing, the message is today's no-function one; its failures get feature 008's messages, with compile errors taken from `cargo check --profile test` (R4)
- [x] The second run has the usual time limit, it can be cancelled and shows its own progress message, and the output channel says the run was repeated in test mode; the panel and notifications do not (R6, R8, D3, D4)
- [x] End-to-end tests cover AC1 to AC8, with a new fixture package whose `src/main.rs` has a test module and a new single-file fixture; feature 003's and 008's suites pass unchanged
- [x] The README says that functions in a test module are analysed and what a test made only of assertions shows (R10)
- [ ] Checked by hand and recorded here: a unit test in a real project with dev-dependencies, on its first and on a later run
- [x] The spec's criteria are ticked, and feature 014 is `implemented` in the spec and in `specs/product.md`
- [x] `npm run typecheck && npm run lint && npm test` pass (AC10)

## Notes

- Change: in `src/analysis/command.ts`, the part of `analyzeCrate` and of `analyzeFile` that runs Aquascope and selects the function is a pass that takes the mode, and `withTestMode` runs it as usual and, only for a no-function result, once more with `--test-mode`. In test mode the `cargo check` that explains build errors gets `--profile test`. The second run reuses the first's copy, build folder, time limit and progress notification, whose line changes to "analysing the test code", and the output channel gets "no function at the cursor; analysing again in test mode". Nothing in the panel or the notifications says which mode found the function (D4).
- Tests: the feature has its own suite, `testModule.test.ts`, not a part of `crate.test.ts` as the plan had it, because that suite ends with feature 008's check that its own runs left the fixtures unchanged; `plan.md` says so now. It covers AC1 to AC3 and AC5 to AC8, and R2 through Analyze This File Alone; it counts the Aquascope runs of a command from the output channel, one for a function outside the module and two for one inside. AC4 is in `analyze.test.ts` with the new `t1_test_module.rs`. The new fixture package is `test-modules`.
- AC7's edit makes two compile errors, the assignment and the function's return, and the message names both lines.
- A cursor outside every function, in a crate whose test code has a compile error, now gets the compile-errors message and not the no-function one, since the second run meets the error. That is R4 as written; before this feature the test code was never compiled.
- Run through the command on a fresh copy of T-079's `dev-deps` crate (`serde_json` and `tokio` as dev-dependencies), timed from a temporary test that is not kept: an ordinary function on the first run 0.5 s; a `#[test]` function on the first test-mode run 3.8 s, of which the test-mode analysis was 3.4 s, with 4 steps and 3 boundaries; the same again 0.8 s; the `#[tokio::test]` function found with an empty table, 0.7 s; a cursor on a `struct` 0.7 s for the no-function message; the ordinary function again 0.4 s.
- Not checked, so the box above stays open: nobody has looked at the panel for a test function, or watched the progress line change, in a project of the user's own. I cannot see the panel. The run above is the probe's crate, driven from a test.
- Checks: `npm run typecheck`, `npm run lint` and `npm test` pass against the development bundle, with 274 passing and 3 pending: the two process-kill tests that do not run on macOS, and feature 013's layout test, which skips when the test window is hidden.
