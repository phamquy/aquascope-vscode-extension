---
id: 014-test-module-analysis
title: Analyse code inside a test module
status: implemented # draft | approved | implemented
---

# Analyse code inside a test module

## Why

The permissions view cannot show a function that is written inside a `#[cfg(test)]` module of a library or binary file. That is where Rust's own convention, and the Rust Book, put unit tests: a `mod tests` at the bottom of the file under test. A learner who puts the cursor in such a test, or in a helper function beside it, gets the message that there is no function at the cursor, although the cursor is plainly inside one. The message is wrong about the cause and gives the learner nothing to do.

The cause is how the crate is compiled, not a limit of Aquascope. The analysis asks cargo to check the file's library or binary as a normal build does, and a normal build leaves out everything under `#[cfg(test)]`, so those functions do not exist for the analysis. Feature 008 found this and left it for later (its D7, revised). Test code in a file under `tests/` is not affected, because cargo compiles such a file as a test target, and it has been analysed since feature 008. A file that belongs to no package has the same gap, because feature 003's temporary crate is checked the same way.

Cargo can check the same target in test mode instead, with `--profile test`, which compiles the code under `#[cfg(test)]` along with the rest. A probe with the pinned build of the fork showed that this is enough: in test mode the analysis returned the test module's helper function and its `#[test]` function in addition to the ordinary one, for a library, for a binary and for a single file in a temporary crate, with no extra results from the test harness that the compiler generates. The fork's analysis and the framework's filter that picks the crate needed no change. Appendix A has the runs.

The proposal is that when the usual run finds no function at the cursor, the extension runs the analysis once more with the crate checked in test mode, and shows the function if that run finds it. The usual run stays first because test mode is not a superset of a normal build: it also compiles the package's dev-dependencies, and it leaves out code marked `#[cfg(not(test))]`. Running in test mode needs a small new option in the fork of Aquascope (ADR 0004), because the fork builds cargo's command line and the extension cannot add to it from outside.

One thing was not known when the spec was approved and was left to the plan's probe to measure: what the second run costs on a crate with dev-dependencies, which the existing first-run build does not compile. The probe measured it and confirmed the decisions that depended on it (D2 and D3); Appendix B has the numbers.

## User stories

- As a Rust learner, I want to analyse a unit test in the `mod tests` at the bottom of my file, so that I can see ownership in the test I am writing.
- As a developer, I want to analyse a helper function that exists only for tests, so that the view works wherever my cursor is in the file.
- As a user whose cursor really is outside any function, I want the same message as today, so that the extension does not claim something it cannot show.

## Decisions

Recorded 2026-11-30. D1 was settled first; D2 to D5 were recorded when the draft was approved, and each takes the recommendation given for the open question it settles.

- D1 (was Q1): The test-mode run is a second run, made only when the usual run finds no function at the cursor; the usual run stays first and is not replaced. One run always in test mode would be simpler, and the probe shows it returns the ordinary functions too. But test mode compiles the package's dev-dependencies, which a normal check does not, so every user of a crate with dev-dependencies would pay for building them even to look at ordinary code, and code under `#[cfg(not(test))]` would stop being analysable. Choosing the mode from the file's text before the first run was considered and not taken: a module can be marked `#[cfg(test)]` in another file, where it is declared, so the text of the file at the cursor does not always say that it is test code. One thing the probe showed weakens the case a little: a dev-dependency that cargo cannot resolve offline already fails the usual run today, so test mode does not add that failure. Whether a dev-dependency that resolves but was never downloaded fails only test mode was not tried.

- D2 (was Q2): The second run happens whenever the usual run finds no function at the cursor, not only when the cursor looks like it is in test code. A cursor on a `struct` or between functions then costs a second run before the no-function message, about 0.3 seconds on the fixtures once built. Telling test code apart from the text is unreliable, for the reason D1 gives. The plan's probe measures the cost on a crate with dev-dependencies, and the spec is revised if it is too high.
- D3 (was Q3): The first test-mode run on a crate has to build its dev-dependencies, which feature 008's first-run build (`preload`) does not, so it may take longer than the usual time limit. The plan's probe measures it on a crate with a common dev-dependency. If it can pass the limit, the first test-mode run on a project runs with its own progress message and no time limit, cancellable, as feature 008 D6 does for the dependencies; if it cannot, the usual limit applies.
- D4 (was Q4): Neither the panel nor a notification says that the function was analysed in test mode. The function is the one at the cursor either way, and the output channel records it (R8).
- D5 (was Q5): The fork's option applies to the permissions analysis only, not to the interpreter command, since Show Stack and Heap for tests is out of scope.

Confirmed 2026-12-01 from T-079's probe (Appendix B).

- D2, confirmed: A second run took 0.3 to 0.45 seconds once the crate was built, in test mode as in the usual one. On a crate with dev-dependencies the first one took 5.1 seconds, which a cursor outside any function pays once per project.
- D3, settled: The second run has the usual time limit, and the first test-mode run on a project gets no special treatment. Building `serde_json` and `tokio` with its macros, 16 crates, took 5.1 seconds of the 60-second limit. A project whose dev-dependencies take longer than the limit gets the timeout message; cargo keeps the crates it finished, so running the command again continues from there, and the user can raise `aquascope.timeout`.

## Requirements

- R1: When the permissions command runs on a file that belongs to a Cargo package and the usual run finds no function body at the cursor, whatever the cursor is on (D1, D2), the extension runs the analysis once more on the same copy of the project and the same target, checked in test mode, and applies feature 008's selection (its R3) to that run's results.
- R2: The same holds for a file analysed alone, in feature 003's temporary crate, including when the user chose Analyze This File Alone.
- R3: A function found by the test-mode run is shown in the panel exactly as a function found by the usual run: the same view, the file's text as the editor has it, and the markers on the right lines.
- R4: When the test-mode run also finds no function at the cursor, the user gets today's no-function message. When it fails for a reason feature 008 already explains (a dependency missing from the cache, no linker, compile errors), the user gets that explanation; compile errors are the ones cargo reports for the target in test mode, so that an error inside the test module is named.
- R5: A function that the usual run finds is analysed and shown as today, with no second run.
- R6: The test-mode run keeps every promise of the usual run: it writes nothing in the project, uses the user's cargo cache and never the network (constitution 6), can be cancelled, and shows progress. Its time limit is the usual one (D3).
- R7: The fork gains an option that makes the crate be checked in test mode, for the permissions analysis only (D5), with and without `--crate-of`. Without the option the fork behaves as today. The change is recorded in ADR 0004 and gets a new tag, as every change to the fork does.
- R8: The Aquascope output channel says when a run was repeated in test mode, so that a slow or failed second run can be told from the first. Nothing in the panel or in a notification says so (D4).
- R9: Files under `tests/`, `examples/` and `benches/`, build scripts, and Show Stack and Heap behave as today.
- R10: The README says that functions in a test module are analysed, where it describes what can be analysed.

## Acceptance criteria

- [x] AC1: In the `targets` fixture, with the cursor in `only_in_tests`, a helper function inside the `#[cfg(test)]` module of `src/lib.rs`, the function is drawn in the panel with its markers on its own lines.
- [x] AC2: In the same fixture, with the cursor in the `#[test]` function `doubles`, the command gives a result for that function and not the no-function message.
- [x] AC3: In a fixture binary whose `src/main.rs` has a `#[cfg(test)]` module, a `#[test]` function made of ordinary statements (a `let`, a call and a borrow) is drawn with its steps.
- [x] AC4: A file that belongs to no package and has a `#[cfg(test)]` module gets a result for a function in that module.
- [x] AC5: With the cursor in `double`, outside the test module, the result is the same as before this feature and the output channel shows one analysis run.
- [x] AC6: With the cursor outside every function, in a file with a test module, the user gets today's no-function message.
- [x] AC7: With a compile error inside the test module and the cursor in a function of that module, the message names the file and the line of the error.
- [x] AC8: After the runs above, the fixture's project folder is unchanged, as feature 008 AC4 checks.
- [x] AC9: The fork's own tests cover the new option: with it, the analysis of a library with a test module returns the module's functions; without it, it does not.
- [x] AC10: `npm run typecheck && npm run lint && npm test` pass.

## Out of scope

- Show Stack and Heap for a test. It runs a program from `main`, and running one test as the program is a separate design.
- Steps for a test whose body is only `assert!` or `assert_eq!` calls, or that is rewritten by an attribute macro such as `#[tokio::test]`. Aquascope shows nothing for code that comes from a macro, so such a test is found but has an empty table (Appendices A and B), and feature 011's note says so.
- Code that is compiled only with a cargo feature, or under any `cfg` other than `test`. Choosing features stays out of scope, as in feature 008.
- Doc tests.
- Build scripts.
- A setting to turn the second run off, or to always analyse in test mode (D1).

## Open questions

None. Q1 to Q5 were settled on 2026-11-30 and are recorded as D1 to D5.

## Appendix A: probe on 2026-11-30

Run in this repository at `90721b3` with the development bundle, whose `cargo-aquascope` is the pinned fork `v0.4.0-vscode.15`, in the environment feature 003's runner sets. The fork has no test-mode option yet, so a wrapper named `cargo`, placed first on `PATH`, added `--profile test` to the `cargo check` that the fork starts. The crates were copies outside the repository; nothing here is checked in, and the plan's probe is to repeat these runs as a script.

| Crate and command | Usual check | With `--profile test` |
| --- | --- | --- |
| `targets` fixture, `--crate-of src/lib.rs permissions` (library) | 1 body: `double` | 3 bodies: `double`, `only_in_tests`, `doubles` |
| The same `lib.rs` as a single-file crate, `permissions` with no `--crate-of`, as feature 003 runs it | 1 body | 3 bodies |
| A binary package whose `src/main.rs` has `greet`, `main` and a `#[cfg(test)]` module with one `#[test]` function, `--crate-of src/main.rs permissions` | 2 bodies | 3 bodies; the test function has 4 steps |

Other observations from the same runs:

| Fact | Evidence |
| --- | --- |
| The test harness the compiler generates adds no result | Every test-mode run returned exactly the functions written in the file |
| The framework's crate filter accepts the test-mode compile unchanged | The library and the binary were both analysed; `rustc_plugin-0.15.2-nightly-2026-05-01/src/driver.rs:163-172` accepts a compile with no `--crate-type`, which is how cargo compiles in test mode |
| A `#[test]` function made only of `assert_eq!` calls is found but has no steps and no boundaries | `doubles` in the `targets` fixture: 0 steps, 0 boundaries; `only_in_tests` beside it: 2 steps |
| Cargo does not reuse a stale result when the two modes alternate in one build folder | Library runs in the order test, test, usual, test returned 3, 3, 1 and 3 bodies |
| Later runs take the same time in both modes on a crate with no dependencies | The binary package: 293 ms usual, 298 and 290 ms in test mode |
| A dev-dependency that cannot be resolved offline fails the usual run too | With `not-in-cache-zzz = "1"` under `[dev-dependencies]`, both modes stopped with `no matching package named` and exit code 101 |

Where the behaviour comes from, read at the same commit:

| Fact | Source |
| --- | --- |
| The fork's command line for one crate is `cargo check -p <package> --lib` or `--bin <name>`, built by rustc_plugin, and the fork can add arguments to it in `modify_cargo` | `rustc_plugin-0.15.2-nightly-2026-05-01/src/cli.rs:46-49`, `:105-246`; `vendor/aquascope/crates/aquascope_front/src/plugin.rs`, `modify_cargo` |
| Without `--crate-of`, the command is `cargo check --all` | the same `cli.rs:74-83` |
| The extension's whole-crate and single-file analyses, and the no-function message | `src/analysis/command.ts`, `analyzeCrate`, `analyzeFile` and `fromSelection` |
| Feature 008 recorded the gap and left it for later | `specs/features/008-whole-crate-analysis/spec.md`, D7 revised, and its Out of scope |

## Appendix B: probe results (T-079)

Run on 2026-12-01 with `bash spikes/014-test-mode/probe.sh` on darwin-arm64, with the development bundle's fork at `v0.4.0-vscode.15` and the same wrapper as Appendix A. Each run of the script works in a new folder, so first builds are cold. The fixtures are `src/test/fixtures/projects/targets` and the crates in `spikes/014-test-mode/fixtures/`. "Written" is the number of compiled crates the run wrote; none means everything was reused.

Appendix A repeated. Every count matches it.

| Case | Usual check | With `--profile test` |
| --- | --- | --- |
| `targets` library | 1 body, 0.3 s once built | 3 bodies, 0.34 to 0.36 s |
| The library in the order usual, test, test, usual, test | 1, then 1 | 3, 3, then 3: no stale result |
| `bin-tests`, a binary with a test module | 2 bodies, 0.30 s | 3 bodies, 0.27 to 0.28 s; the test has 4 steps and 3 boundaries |
| The library file as a single-file crate, no `--crate-of` | 1 body, 0.29 s | 3 bodies, 0.29 s |

Dev-dependencies (D2, D3). `dev-deps` has `serde_json` and `tokio` with `macros` and `rt` as dev-dependencies, from the cargo cache, and none otherwise. The runs are in the order a user's would take.

| Run | Time | Written | Bodies |
| --- | --- | --- | --- |
| `preload` | 0.37 s | 2 | |
| Usual | 0.28 s | 0 | 1 |
| Test mode, first | 5.1 s | 16 | 3 |
| Test mode, second | 0.45 s | 0 | 3 |
| Usual again | 0.32 s | 0 | 1 |

The three cases nobody had tried, and the compile error R4 depends on.

| Case | Result |
| --- | --- |
| A dev-dependency in the index but never downloaded (`dev-dep-small`, with a cargo home that links to every downloaded crate except `itoa`) | The usual run is unaffected: exit 0, 1 body. The test-mode run stops with exit 101 and ``error: failed to download `itoa v1.0.19` ``, which `crateBuildFailure` in `src/analysis/errors.ts` already reads as a missing dependency |
| A library with `test = false` in its manifest (`no-test-lib`) | Analysed in test mode like any other: 2 bodies, the test function with 2 steps. `cargo check --lib --profile test` does not honour the setting |
| A test under an attribute macro from a dependency (`#[tokio::test]` in `dev-deps`) | Found at its own line, with no steps and no boundaries, as an assert-only test is |
| A type error inside the test module (`broken-test`) | The usual run is unaffected. The test-mode run exits 0 and returns the ordinary function and a `BuildError` for the test function, with its range and `file_path`. `cargo check --message-format=json -p broken-test --lib` reports no error; with `--profile test` it reports the error at `src/lib.rs:10` and exits 101 |

What this settles. A second run costs 0.3 to 0.45 seconds once the crate is built, in either mode (D2). The first test-mode run built 16 crates, two of them proc macros and their dependencies, in 5.1 seconds, a twelfth of the 60-second limit (D3). Not measured: a project with a much larger set of dev-dependencies, a machine slower than this one, and Windows, where feature 012 found builds slower.
