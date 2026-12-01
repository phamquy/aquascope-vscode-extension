---
id: T-081
title: "Analyse again in test mode when no function is found"
status: todo
priority: medium
feature: "014-test-module-analysis"
created: 2026-12-01
---

# T-081 Analyse again in test mode when no function is found

Spec: [[specs/features/014-test-module-analysis/spec.md]]
Plan: [[specs/features/014-test-module-analysis/plan.md]]

## Done when

- [ ] For a file in a package, a no-function result of the usual run is followed by one run with `--test-mode` on the same copy and target, and the function it finds is shown as any other; every other outcome of the usual run is returned unchanged, with no second run (R1, R3, R5, D1, D2)
- [ ] The same for a file analysed alone, including through Analyze This File Alone (R2)
- [ ] When the second run finds nothing, the message is today's no-function one; its failures get feature 008's messages, with compile errors taken from `cargo check --profile test` (R4)
- [ ] The second run has the usual time limit, it can be cancelled and shows its own progress message, and the output channel says the run was repeated in test mode; the panel and notifications do not (R6, R8, D3, D4)
- [ ] End-to-end tests cover AC1 to AC8, with a new fixture package whose `src/main.rs` has a test module and a new single-file fixture; feature 003's and 008's suites pass unchanged
- [ ] The README says that functions in a test module are analysed and what a test made only of assertions shows (R10)
- [ ] Checked by hand and recorded here: a unit test in a real project with dev-dependencies, on its first and on a later run
- [ ] The spec's criteria are ticked, and feature 014 is `implemented` in the spec and in `specs/product.md`
- [ ] `npm run typecheck && npm run lint && npm test` pass (AC10)

## Notes
