# 0004. Build Aquascope from a fork that keeps permission boundaries

- Status: accepted
- Date: 2026-11-08

## Context

Issue #31 reports that the permissions view fails on the Rust Book's minigrep `Config::parse`, a function that does nothing unusual. Aquascope v0.4.0, the release this extension pins and still the tip of upstream's `main`, gives up on any function that leaves early, with `return`, `?` or `let … else`, and then reaches another `if` or `match`. Two `?` in a row are enough. Code like this is everyday Rust, so the extension refuses many of the functions learners write.

The cause is in Aquascope's permission stepper, the part that computes how permissions change after each line. It assumes the branches of every `if` and `match` meet again. An arm that returns never meets the others, so the stepper finds nowhere to attach the next branch and returns an error. `AquascopeAnalysis::run` then returns that error for the whole function and discards the permission boundaries it has already computed, although the boundaries do not depend on the steps. Upstream issue cognitive-engineering-lab/aquascope#157 has reported the same failure since April 2025, on an older version.

The extension cannot recover this on its own side, because for such a function Aquascope's output holds only the error message: no boundaries and no range.

## Decision

The extension builds Aquascope from the owner's fork, [phamquy/aquascope](https://github.com/phamquy/aquascope), at tag `v0.4.0-vscode.1`. That tag is upstream v0.4.0 plus one commit, `27ad0b3`. When the steps cannot be computed, the commit returns the function with its boundaries and no steps, and logs the stepper's error. Functions the stepper handles give the same output as before. The commit adds a test to Aquascope's own suite and was offered upstream as cognitive-engineering-lab/aquascope#199.

`spikes/002-toolchain-bundling/pin.env` names the fork's repository, tag and commit, which the packaging script and spike 002's build use as before. It also names the upstream release the fork is based on. The embed frontend still comes from the `mdbook-aquascope` crate published for that release, and the TypeScript bindings are unchanged, because the fix touches neither.

When an upstream release includes the fix, the pin returns to that release and the fork is no longer needed.

Alternatives considered:

- **A patch file in this repository, applied by the packaging script before it builds.** This keeps upstream as the only source, but the change would live outside Aquascope's history and tests, and every build would depend on it applying cleanly. The fork keeps the change as one reviewable commit, tested with Aquascope's own suite, and the upstream pull request carries the same commit.
- **Wait for upstream.** The issue has been open for over a year, and the extension would keep failing on common code until a release.
- **Fix the stepper so these functions also get their steps.** That is the real fix, but it is design work on Aquascope's handling of control flow. It belongs upstream in #157 and is not attempted here.

## Consequences

- Functions that return early and then branch again are now drawn with their permission markers but without the per-line tables. The panel does not say why the tables are missing; the README describes the limit.
- The binaries come from the owner's fork, not from upstream. The licence is unchanged (MIT), and the fork is upstream v0.4.0 plus one public commit.
- Every Aquascope upgrade means rebasing the commit onto the new release and tagging it in the fork, unless the release already includes the fix.
- Changing the pin means deleting `build/aquascope-src` so the packaging script clones the new tag, and moving spike 002's checkout to the new tag before rebuilding the development bundle. Since ADR 0005, the fork is the submodule `vendor/aquascope`, and changing the pin means committing the submodule at the new commit with the new tag and commit in `pin.env`.
- The captured fixture output in `src/test/fixtures/data/` stays valid. Appendix A compares the two versions.

## Revised 2026-11-09: three changes, tag `v0.4.0-vscode.2`

Feature 008, analysing a function with the rest of its crate, needs two more changes in Aquascope (its D2 and D3, measured by T-044's probe). The fork now carries three commits on top of upstream v0.4.0, and the pin names tag `v0.4.0-vscode.2`, commit `467a9ae`:

| Commit | Change | Offered upstream |
| --- | --- | --- |
| `27ad0b3` | Keep a body's permission boundaries when its permission steps fail (issue #31) | [#199](https://github.com/cognitive-engineering-lab/aquascope/pull/199) |
| `07bc660` | `--crate-of <file>`: analyse only the crate containing a file, through rustc_plugin's `CrateContainingFile` filter | [#201](https://github.com/cognitive-engineering-lab/aquascope/pull/201) |
| `467a9ae` | `file_path` on each result and on each build error: the path of the body's file, as the compiler was given it | [#202](https://github.com/cognitive-engineering-lab/aquascope/pull/202) |

The tag is on the fork's branch `vscode-v0.4.0`, which is `v0.4.0-vscode.1` with the second and third commits applied. Each of those also has its own branch from upstream v0.4.0, `crate-of-option` and `file-paths`, which its pull request uses. The embed frontend and the upstream release the fork is based on are unchanged.

The pin returns to upstream only when a release holds all three changes, and until then every Aquascope upgrade means applying three commits instead of one. Without `--crate-of`, the fork runs exactly as before. Its output gains the `file_path` fields, which the extension's types now include. The captured fixtures made before this tag lack them, so the parser must not rely on the field for single-file runs.

The output of `cargo aquascope permissions` for each of the 17 programs in `src/test/fixtures/workspace/` (edition 2024, library crate), from v0.4.0 and from the fork:

| Programs | Result |
| --- | --- |
| 16 programs: `01` to `05`, `e1` to `e5`, `i1`, `i4`, `i6`, `i10`, `n1`, `n2` | Same content. The order of entries within `steps` varies between runs of the same binary, so they were compared with arrays sorted |
| `n3_early_return` (issue #31) | `Config::parse` was `AnalysisError: no open collection dominates root location bb11[1]`; it is now `Ok`, with 10 boundaries and no steps. The other five bodies are unchanged |

Variants of the failing shape, run with v0.4.0 and with the fork:

| Function | v0.4.0 | Fork |
| --- | --- | --- |
| Two `match`es, each with `None => return Err(..)` | error | 7 boundaries, no steps |
| Early-return `match`, then a `match` without return | error | 7 boundaries |
| Early-return `match`, then `if` | error | 4 boundaries |
| `if … { return … }`, then `match` | error | 4 boundaries |
| Two `?` in a row | error | 7 boundaries |
| `let … else { return … }`, then `match` | error (`opening a branch missed a step`) | 6 boundaries |
| One early-return `match`, then straight-line code | analysed | unchanged |
| Two `match`es without early return | analysed | unchanged |

In Aquascope's suite, the new `tests/analysis.rs` fails on v0.4.0 and passes on the fork. The rest of `cargo test -p aquascope` passes unchanged, as do `cargo fmt --check` and `cargo clippy -p aquascope -- -D warnings`.

## Revised 2026-11-09: nine changes, tag `v0.4.0-vscode.3`

Feature 009, showing the stack and heap of a program that is a whole crate, needs six more changes, all in the interpreter (its D3, D4 and D7, and the plan's one-crate build, measured by T-051's probe). The pin names tag `v0.4.0-vscode.3`, commit `0ae1372`, on the fork's branch `vscode-v0.4.0`, which now carries nine commits on upstream v0.4.0.

Five of the new changes are general and are offered upstream, each with its own branch. The arguments and error changes touch the same lines, so the error change's branch is stacked on the arguments branch. The frame paths reuse #202's helper, so that branch is stacked on #202's. The sixth change, running a binary as one crate with its library, exists to let the extension show a library's functions inside the program that calls them. It adds lines to the library's root file as the compiler reads it, so it stays in the fork; the extension is its only user. The pin therefore no longer returns to upstream when upstream takes the other eight changes, unless the extension finds another way to step through a library: teaching the interpreter to step through other crates' functions, which needs a different mapping from MIR to source.

Without the new options the interpreter runs as before, with three differences that every run sees:

- The program sees its crate's name as its first argument.
- When `MIRI_SYSROOT` is set, as the extension always sets it, every crate is built with Miri's standard library and `-Zalways-encode-mir` for the host target, in `target/<host>/` of the plugin's build folder.
- Programs holding a string literal, a `&str` into an array or a trait object now run instead of crashing; feature 007's single-file run gains this too.

The trace's frames gain `file_path`, which the extension's types now include.

| Commit | Change | Offered upstream |
| --- | --- | --- |
| `8d4b2f2` | The program's arguments (`interpreter -- <args>`), after the crate's name, and `--disable-isolation`, through a new `InterpretOptions` | [#203](https://github.com/cognitive-engineering-lab/aquascope/pull/203), branch `interpreter-args` |
| `47465c4` | When `MIRI_SYSROOT` is set, every crate is built as `cargo miri` does: `--sysroot`, `-Zalways-encode-mir` and `--target <host>` | [#205](https://github.com/cognitive-engineering-lab/aquascope/pull/205), branch `interpreter-miri-build` |
| `d56e7f1` | `file_path` on each frame of a trace | [#206](https://github.com/cognitive-engineering-lab/aquascope/pull/206), branch `frame-file-paths`, on #202 |
| `2bde423` | The reason a run ended without a trace goes to stderr; a crate with no entry point is an error, not a panic | [#204](https://github.com/cognitive-engineering-lab/aquascope/pull/204), branch `interpreter-errors`, on #203 |
| `6a06827` | String literals and `&str` into arrays are read as their characters, a literal's memory is shown with the heap, and trait objects are shown by their type (upstream issues #75 and #118) | [#207](https://github.com/cognitive-engineering-lab/aquascope/pull/207), branch `interpreter-string-literals` |
| `0ae1372` | `interpreter --bin-file <file>`: the binary is compiled as a module of its package's library, which is compiled as an executable with `no_main`, and the run starts at that module's `main` | Not offered: it serves the extension only |

On `vscode-v0.4.0`, `cargo fmt --check`, `cargo clippy -p aquascope -p aquascope_front -- -D warnings`, and `cargo test -p aquascope -p aquascope_front` pass. The tests are 72 unit tests, the new `interpreter_options.rs` and `one_crate.rs`, and the interpreter snapshots, which gain `file_path` and three new programs. Each upstream branch passes the same checks for the tests it touches.

## Revised 2026-11-09: ten changes, tag `v0.4.0-vscode.4`

The interpreted program saw no environment variables. Lifting isolation lets Miri forward the host environment, but only the snapshot in `MiriConfig::env`, which Miri's own driver fills and `v0.4.0-vscode.3` left empty. A todo CLI run from the extension therefore found no `HOME` and exited at once (T-057). The pin names tag `v0.4.0-vscode.4`, commit `edb5694`, which adds one commit to `vscode-v0.4.0`:

| Commit | Change | Offered upstream |
| --- | --- | --- |
| `edb5694` | The interpreter passes the host environment to Miri, which gives it to the program only when isolation is lifted | Added to [#203](https://github.com/cognitive-engineering-lab/aquascope/pull/203), branch `interpreter-args`, as `b5abc62` |

`tests/interpreter_options.rs` gains a test: with isolation lifted the program sees `PATH`, isolated it does not. On `vscode-v0.4.0`, `cargo fmt --check`, `cargo clippy -p aquascope -p aquascope_front -- -D warnings` and `cargo test -p aquascope -p aquascope_front` pass.


## Revised 2026-11-13: eleven changes, tag `v0.4.0-vscode.5`

Analysing a file whose function moves a field out of a recursive type, such as a linked stack's `pop` with `self.head = node.next`, failed with "Aquascope failed with exit code 101" (issue #61). Aquascope panicked with "Could not find path for place": the places it tracks stop expanding a recursive type, while the interior paths of a moved place keep going, so the lookup of an interior path failed. The pin names tag `v0.4.0-vscode.5`, commit `0bb6b88`, which adds one commit to `vscode-v0.4.0`:

| Commit | Change | Offered upstream |
| --- | --- | --- |
| `0bb6b88` | The move relation skips an interior path of a moved place that has no tracked place, instead of panicking | Not yet; branch `move-out-of-recursive` in the fork |

`tests/refinement/move_out_of_recursive.test` holds the case, and fails without the change. On `vscode-v0.4.0`, `cargo fmt --check`, `cargo clippy -p aquascope -p aquascope_front -- -D warnings` and `cargo test -p aquascope -p aquascope_front` pass.

## Revised 2026-11-13: twelve changes, tag `v0.4.0-vscode.6`

Analysing a file with a function that walks a recursive tree through a mutable reference, such as a binary search tree's `remove`, which descends with `while let Some(ref mut l) = min_ref.left`, failed with "Aquascope failed with exit code 101" (issue #64). It is the same cause as issue #61 at a second place: the places Aquascope tracks stop expanding a recursive type, and `path_to_perm_boundary` panicked in `place_to_path` for a place the function uses but the table lacks. Skipping the place, as the move relation now does, would have dropped the annotation at an expression the user wrote, so the change adds the place to the table instead. The pin names tag `v0.4.0-vscode.6`, commit `483957f`, which adds one commit to `vscode-v0.4.0`:

| Commit | Change | Offered upstream |
| --- | --- | --- |
| `50af5a4` | The table of tracked places also holds every place the MIR body mentions, so the permissions of an expression over a recursive type are derived like any other | Not yet; branch `place-table-used-places` in the fork |

`tests/boundaries/walk_recursive_box.test` holds the case, with its snapshot, and fails without the change. On `vscode-v0.4.0`, `cargo fmt --check`, `cargo clippy -p aquascope -p aquascope_front -- -D warnings` and `cargo test -p aquascope -p aquascope_front` pass. One thing the change does not touch: for a `while let Some(ref mut l) = place` scrutinee Aquascope expects read and drop but computes read and write, also for a non-recursive type, so the view may show a boundary there as violated.

## Revised 2026-11-13: thirteen changes, tag `v0.4.0-vscode.7`

Feature 010 gives step tables to functions that leave early and then branch again, such as `Config::parse` of issue #31, which until now had boundaries and no steps. The stepper closed every branch at the least post-dominator of its `switchInt`; when an arm returns, that point lies past the function's last statement, so the code after the branch could not be stepped and the fork's first change dropped the whole body's steps. The pin names tag `v0.4.0-vscode.7`, commit `23a8486`, which adds one commit to `vscode-v0.4.0`:

| Commit | Change | Offered upstream |
| --- | --- | --- |
| `23a8486` | A branch with an arm of type `!` and at least one arm that continues takes its join point from the continuing arms; the error path of `?` is left out of the tables, and the `val` it binds is not shown | Not yet; branch `step-diverging-arms` in the fork |

Two shapes still get no steps, as spec 010 decided (D2): an `if` chain where every arm returns with a `match` on a tuple inside, and `if … { break; }` in a `loop` followed by more code. `tests/analysis.rs` pins them as boundaries without steps. The change works around a bug in `CleanedBody::successors`, which keeps a `FalseEdge`'s imaginary target because it checks the target block's terminator instead of the source's; the fix at its source changes dominators everywhere and is left for upstream (D3).

`tests/steps/early_exit_*.test` hold eight cases with their snapshots, each checked by hand against the code; the 19 existing step snapshots are unchanged, and `tests/analysis.rs` gains a test that the early-exit shapes get steps. On `vscode-v0.4.0`, `cargo fmt --check`, `cargo clippy -p aquascope -p aquascope_front -- -D warnings` and `cargo test -p aquascope -p aquascope_front` pass. Across the extension's 20 fixture files, the step and boundary counts of every function are as on `v0.4.0-vscode.6` except `Config::parse` (0 to 10 steps) and the tree's `next` (0 to 20).

## Revised 2026-11-13: fourteen changes, tag `v0.4.0-vscode.8`

Feature 010's second task steps `let … else`. The stepper visited a `let` statement without opening a branch, so a `let … else` followed by another branch failed with "opening a branch missed a step" and the body lost its steps. The pin names tag `v0.4.0-vscode.8`, commit `baacb6c`, which adds one commit to `vscode-v0.4.0`:

| Commit | Change | Offered upstream |
| --- | --- | --- |
| `baacb6c` | A `let … else` is a branch on its pattern whose `else` block diverges, with a step for the bindings on the `let`'s line; the join point of a branch with diverging arms is the first location after it that every non-diverging path passes through; two fixes in the branch bookkeeping for patterns tested in several `switchInt`s | Not yet; branch `step-let-else` in the fork |

The join point's new definition gives the same location for every shape `v0.4.0-vscode.7` stepped, and its snapshots are unchanged; it also covers a nested pattern such as `let Some(Ok(x)) = e else`, whose `else` block is reached from both tests. The bookkeeping fixes are upstream bugs that the nested pattern reached: an implicit child of an implicit child branch looked up a span mapping only its ancestor had, and panicked (it now follows the ancestor, and returns an error if there is none), and `close_branch` compared against a branch's own table id instead of its union-find representative, so a branch unioned with an implicit child left its arms open.

`tests/steps/early_exit_let_else*.test` hold three cases (a simple pattern, a nested pattern followed by a second `let … else`, and a `let … else` on a plain place followed by `?`), each checked by hand; the existing snapshots are unchanged, and `tests/analysis.rs` adds `let … else` functions to the test that early exits get steps. On `vscode-v0.4.0`, `cargo fmt --check`, `cargo clippy -p aquascope -p aquascope_front -- -D warnings` and `cargo test -p aquascope -p aquascope_front` pass. Across the extension's 21 fixture files, only the new `n6_let_else.rs` changes, from 0 to 7 steps. Two `else` arms in the tests get no table on their line, because the step for their `return` falls in code shared with another exit or in a block reached from two tests; the tables shown are right, and the rest of each function is stepped.

## Revised 2026-11-13: fifteen changes, tag `v0.4.0-vscode.9`

Analysing a file with a plain `loop` that contains `if … { break; }` failed with "Aquascope failed with exit code 101" (issue #68). The stepper panicked with "index out of bounds" in `get_branch_scope`, and while the fork's first change turns a stepper error into a body with boundaries and no steps, a panic was not caught, so it aborted the analysis of every body in the crate. The pin names tag `v0.4.0-vscode.9`, commit `8bda2ab`, which adds one commit to `vscode-v0.4.0`:

| Commit | Change | Offered upstream |
| --- | --- | --- |
| `8bda2ab` | A panic in the permission steps is caught like the stepper's errors: it is logged, and the body keeps its boundaries with no steps | Not yet; branch `catch-stepper-panic` in the fork |

Spec 010 decided to fix the crash this way (D4) rather than the stepper's handling of that loop, which would also give such a loop its steps and is left for later. Catching is safe here because the panic happens in Aquascope's own code, outside any rustc query, and the stepper keeps no thread-local state that the unwinding could leave behind; the driver installs no compiler crash hook, so no crash report is written. `tests/analysis.rs` gains a test with the issue's program and a second function, which fails without the change with the issue's panic. On `vscode-v0.4.0`, `cargo fmt --check`, `cargo clippy -p aquascope -p aquascope_front -- -D warnings` and `cargo test -p aquascope -p aquascope_front` pass.

## Revised 2026-11-15: sixteen changes, tag `v0.4.0-vscode.10`

Analysing a file with a closure inside another closure, such as a `move` closure spawned inside the closure given to `std::thread::scope`, failed with "Aquascope failed with exit code 101" (T-065). rustc's borrow checker panicked with "no entry found for key". rustc_utils borrow-checks a closure through its immediate parent, which for a nested closure is the outer closure rather than the enclosing function, so rustc checked the outer closure as if it were the root, left out the inner one, and then found no result for it. The panic aborted the analysis of every body in the crate. The pin names tag `v0.4.0-vscode.10`, commit `b511bb9`, which adds one commit to `vscode-v0.4.0`:

| Commit | Change | Offered upstream |
| --- | --- | --- |
| `b511bb9` | Before fetching a closure's borrowck facts, Aquascope fetches those of its typeck root, whose borrow-check stores the facts of every body nested in it | Not yet; branch `nested-closure-borrowck` in the fork, [phamquy/aquascope#1](https://github.com/phamquy/aquascope/pull/1) |

Unlike the stepper panic that `v0.4.0-vscode.9` catches, this panic happens inside a rustc query, where unwinding could leave the compiler's state inconsistent, so the fork prevents it instead of catching it. The proper fix belongs in rustc_utils, which should borrow-check a closure's typeck root rather than its immediate parent; the fork's change can go once rustc_utils has it. `tests/analysis.rs` gains a test with a closure inside a closure, which fails without the change with the reported panic. On `vscode-v0.4.0`, `cargo fmt --check`, `cargo clippy -p aquascope -p aquascope_front -- -D warnings` and `cargo test -p aquascope -p aquascope_front` pass.

## Revised 2026-11-17: seventeen changes, tag `v0.4.0-vscode.11`

Neither view analysed a file of a binary whose name differs from its package's: a package's `src/bin/*.rs`, any `[[bin]]` with a `name` of its own, and every rustlings exercise, whose package is `exercises` (issue #81). Both commands exited 0 with no output, which the extension reported as unreadable output. For `--crate-of` on a binary, rustc_plugin 0.15.2 passes `--bin <name>` to Cargo but sets `SPECIFIC_CRATE`, the crate its driver analyses, to the package's name. rustc compiles a binary under the binary's own name, so no compile matched, and Cargo only checked the crate. A package's `src/main.rs` worked because its binary takes the package's name, and feature 009's one-crate build of a binary with its library was unaffected because it selects the library. The pin names tag `v0.4.0-vscode.11`, commit `4593db8`, which adds one commit to `vscode-v0.4.0`:

| Commit | Change | Offered upstream |
| --- | --- | --- |
| `4593db8` | The plugin's `modify_cargo`, which rustc_plugin calls after choosing the target, sets `SPECIFIC_CRATE` to the crate name of the binary that the Cargo command's `--bin` names | Not yet; branch `bin-crate-name` in the fork, [phamquy/aquascope#2](https://github.com/phamquy/aquascope/pull/2) |

The proper fix is one line in rustc_plugin's `only_run_on_file`, which should name a binary's crate after the target, as it already does for examples, tests and benches. The fork's change can go once rustc_plugin has that fix. A library whose `[lib] name` differs from its package has the same mismatch and is not covered by this change. `plugin.rs` gains a unit test of reading the binary's crate name, and the extension's fixture `named-bins` tests both views end to end. On branch `bin-crate-name`, `cargo fmt --check`, `cargo clippy -p aquascope -p aquascope_front -- -D warnings` and `cargo test -p aquascope -p aquascope_front` pass.

## Revised 2026-11-17: twenty changes, tag `v0.4.0-vscode.12`

The stack and heap view drew its diagrams and then removed them all, leaving only the code and its step markers, when a step held a slice whose position in its text the interpreter got wrong (issue #83). The embed's renderer draws a slice as an arrow from its first to its last element, and when it cannot find one of them it throws, which removes every diagram of the trace. Two interpreter bugs gave such positions. First, a `str` that a pointer reaches first, as the `&str` from `"  hello there ".trim()` is reached, was read from the pointer's address onwards, while the pointer's path counts from the allocation's start, so the slice of `"hello there"` ran to index 12 of an 11-character text. Second, a slice's last index was computed as its metadata divided by the element size, but a slice's metadata is its number of elements, so any slice of elements bigger than a byte got a wrong end. A slice shorter than one element's size in bytes, such as minigrep's three `String`s of `&args`, wrapped to `usize::MAX`. The pin names tag `v0.4.0-vscode.12`, commit `b14828d`, which adds three commits to `vscode-v0.4.0`:

| Commit | Change | Offered upstream |
| --- | --- | --- |
| `ec9c9ef` | A `str` is read from the start of its allocation: a global allocation, such as a literal's, whole, and any other to the end of the `str`, since a `String`'s bytes after its length may not be written | Not yet; branch `str-from-allocation-start` in the fork, [phamquy/aquascope#3](https://github.com/phamquy/aquascope/pull/3) |
| `8880ee5` | A slice's last index is its first index plus its length minus one, and an empty slice is located at its first element | Not yet; same branch |
| `b14828d` | The bytes before a `str` that were never written, as in the buffer `itoa` formats a number into, stay `Unallocated` when the `str` is read from its allocation's start, instead of failing the build | Not yet; same branch |

The interpreter shortens an array of more than 12 elements to its first 11 and its last, and the renderer labels that last one index 100, so a slice into the middle of a long text still has an end the renderer does not draw. The extension handles that case itself: before drawing, it points such a pointer at its slice's first element, without the slice's extent, or at the array as a whole (`src/visualization/traceInput.ts`). `tests/interpreter` gains `str-slice-inside.test` and `slice-of-values.test`, whose snapshots show the slices' positions in their whole text; the second panicked with an overflow before the change, and the first, with a `str` at the end of a partly written buffer, panicked on the first commit alone. With the changes, `cargo fmt --check`, `cargo clippy -p aquascope -p aquascope_front -- -D warnings` and `cargo test -p aquascope -p aquascope_front` pass.

## Revised 2026-11-17: twenty-one changes, tag `v0.4.0-vscode.13`

After one binary of a package had run alone, which feature 009 does when a binary cannot be built as one crate with its library, every later run of a binary built with that library printed nothing until the library's source changed (issue #85). Running a binary alone builds the library as an ordinary dependency, and Cargo then reuses that build instead of running the plugin on the library. rustc_plugin removes a library's earlier build before analysing it for exactly this reason, but from `debug/deps`, the folder of a build for no target, while the interpreter builds for the host triple and keeps the files under `<host>/debug/deps`. The pin names tag `v0.4.0-vscode.13`, commit `3d2df9a`, which adds one commit to `vscode-v0.4.0`:

| Commit | Change | Offered upstream |
| --- | --- | --- |
| `3d2df9a` | The interpreter's `modify_cargo` removes the library's files from the host's `debug/deps` before it adds `--target`, reading the folder, the package and `--lib` from rustc_plugin's command | Not yet; branch `forget-library-metadata` in the fork, [phamquy/aquascope#4](https://github.com/phamquy/aquascope/pull/4) |

The proper fix belongs in rustc_plugin, which should remove the files from the folder of whatever target the build is for; the fork's change can go once it does. The change also clears a stale library that an earlier version left behind, so a user's storage needs no cleaning. `plugin.rs` gains a unit test of finding the files, and the extension's fixture `lib-and-bins` tests the sequence end to end. With the change, `cargo fmt --check`, `cargo clippy -p aquascope -p aquascope_front -- -D warnings` and `cargo test -p aquascope -p aquascope_front` pass.

## Revised 2026-11-17: twenty-two changes, tag `v0.4.0-vscode.14`

The stack and heap view failed with exit code 101 on any program holding a reference into an enum's payload away from the enum's start, such as `p` in rustlings' `match &optional_point { Some(p) => … }`, where `Option<Point>` keeps its tag before the `Point` (issue #88). To draw a pointer, the interpreter's `AddressLocator` walks the type the pointer points into, to the field at its address, and an enum was `todo!()`. The same walk found a struct's or tuple's fields by adding up their sizes in declaration order, while rustc reorders and pads fields, so a reference to a field rustc moved could panic or name the wrong field. This is the first fork change made in the submodule `vendor/aquascope` (ADR 0005). The pin names tag `v0.4.0-vscode.14`, commit `7bad17e`, which adds one commit to `vscode-v0.4.0`:

| Commit | Change | Offered upstream |
| --- | --- | --- |
| `7bad17e` | The locator reads an enum's variant from its tag and walks that variant's fields, numbered as the interpreter reads the variant's value, and finds every field of a struct, tuple or variant at its offset in the layout | Not yet; branch `locate-in-enum` in the fork, [phamquy/aquascope#5](https://github.com/phamquy/aquascope/pull/5) |

The renderer labels a variant's fields by position, as it does a struct's, so a path into an enum needs no new kind of step. A pointer to a field at the very start of its value still points at the whole value, as before. `tests/interpreter` gains `enum-payload.test` and `struct-field-offsets.test`, which panic without the change, and the extension's fixture `l3_option_ref.rs` runs rustlings' program to its end. With the change, `cargo fmt --check`, `cargo clippy -p aquascope -p aquascope_front -- -D warnings` and `cargo test -p aquascope -p aquascope_front` pass, with no existing snapshot changed.

## Revised 2026-11-30: twenty-three changes, tag `v0.4.0-vscode.15`

The stack and heap view failed with exit code 101 on any program holding a slice of an array, `&[T]`, whether the array is a constant, as in `let chars_to_trim: &[char] = &[' ', ','];` of Rust by Example's strings program, a local, or in a `Box<[T]>` (issue #92). To draw a pointer, the interpreter reads the allocation it points into, and when no owner of that allocation was read before, it read the allocation as a value of the pointer's own target type. For a slice that type is `[T]`, which the reader has no case for, so it reached a `todo!()`. A slice of a `Vec` did not get there, because the `Vec` is read first as the owner of its buffer. The pin names tag `v0.4.0-vscode.15`, commit `5e79ace`, which adds one commit to `vscode-v0.4.0`:

| Commit | Change | Offered upstream |
| --- | --- | --- |
| `5e79ace` | The reader reads a slice's allocation as its elements from the allocation's start, laid out as one element, and does not read a stack slot through a slice; the locator names a slice of an array's elements as the range it covers | Not yet; branch `read-slice-of-array` in the fork, [phamquy/aquascope#6](https://github.com/phamquy/aquascope/pull/6) |

The elements are read from the allocation's start for the reason a `str`'s are: a slice can start partway in, as `&[1, 2, 3][1..]` does, and the pointer's path counts from the start. A constant array is drawn with the heap, as a string literal is, since that is the only place for memory outside the stack. A slice into a local array used to be named by the index of its first element, or by nothing when it started where the array does; it is now a range, so the renderer underlines it as it does a slice of a `Vec`. `tests/interpreter` gains `slice-of-array.test`, which panics without the change, and the extension's fixture `l4_array_slice.rs` runs the strings program to its end. With the change, `cargo fmt --check`, `cargo clippy -p aquascope -p aquascope_front -- -D warnings` and `cargo test -p aquascope -p aquascope_front` pass, with no existing snapshot changed.

## Revised 2026-12-01: twenty-four changes, tag `v0.4.0-vscode.16`

The permissions view gave the no-function message for any function inside a `#[cfg(test)]` module of a library or binary file, the `mod tests` where Rust's convention puts unit tests (feature 014). The analysis asks Cargo to check the file's target as a normal build does, and a normal build leaves that code out. The extension cannot change this from outside, because the fork builds Cargo's command line itself and runs `cargo` by name. The pin names tag `v0.4.0-vscode.16`, commit `abd796b`, which adds one commit to `vscode-v0.4.0`:

| Commit | Change | Offered upstream |
| --- | --- | --- |
| `abd796b` | `permissions --test-mode` adds `--profile test` to Cargo's command, with and without `--crate-of`, so the crate is checked in test mode and the functions of its test modules are analysed | Not yet; branch `test-mode` in the fork, [phamquy/aquascope#7](https://github.com/phamquy/aquascope/pull/7) |

It is an option and not the default because the test profile is not a superset of a normal build: it also compiles the package's dev-dependencies, and it leaves out code under `#[cfg(not(test))]`. The extension is to pass it only for a second run, when the usual one finds no function at the cursor (feature 014, D1); until T-081 nothing passes it, and the fork behaves as before. The flag is on the `permissions` subcommand, so the interpreter refuses it. Nothing else in the fork changed: feature 014's probe showed that the analysis, rustc_plugin's crate filter and its removal of a library's earlier build are correct in test mode as they are, and that the harness rustc generates adds no result. `plugin.rs` gains a unit test of the arguments, and `tests/analysis.rs` a test that a test module's functions are returned when the source is compiled with `--test` and not when it is compiled as a library. With the change, `cargo fmt --check`, `cargo clippy -p aquascope -p aquascope_front -- -D warnings` and `cargo test -p aquascope -p aquascope_front` pass, with no existing snapshot changed.
