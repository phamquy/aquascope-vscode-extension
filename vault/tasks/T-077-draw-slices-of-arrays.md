---
id: T-077
title: "Draw slices of arrays"
status: review
priority: medium
feature: "007-stack-heap-diagrams"
created: 2026-11-30
---

# T-077 Draw slices of arrays

Spec: [[specs/features/007-stack-heap-diagrams/spec.md]]

## Done when

- [x] The fork reads a slice's allocation as its elements from the allocation's start and names a slice of an array's elements as the range it covers, with a snapshot test that panics without the change, in tag `v0.4.0-vscode.15`, which is pushed
- [x] The submodule `vendor/aquascope` is at that commit, `pin.env` names the tag and commit, the development bundle is rebuilt, and ADR 0004 records the change
- [x] An end-to-end test with `l4_array_slice.rs`, Rust by Example's strings program, runs to its end with every step drawn; the program failed with exit code 101 with the previous bundle

## Notes

- Reported 2026-11-30 ([#92](https://github.com/phamquy/aquascope-vscode-extension/issues/92)): Show Stack and Heap on Rust by Example's strings program failed with exit code 101. The driver panicked at `mvalue.rs:636`, the final `todo!()` of `Reader::read`, on `[char]`: `chars_to_trim: &[char] = &[' ', ',']` is the first pointer to reach the constant array's memory, and `read_alloc` read that memory as a value of the slice's own type. A slice of a local array and of a `Box<[T]>` failed the same way; a slice of a `Vec` and a `&str` did not. The permissions view was unaffected.
- Fork: commit `5e79ace`, branch `read-slice-of-array`, [phamquy/aquascope#6](https://github.com/phamquy/aquascope/pull/6), open until this task is approved; the tag is on the branch's commit. `read_alloc` reads a slice's allocation as its elements from the allocation's start, as it does a `str`'s, and the allocation is laid out as one element. A stack slot is not read through a slice, since its value there was discarded. The locator names a slice of an array's elements as a `Subslice`, also when the slice starts where the array does, which before was an index or no path at all.
- Extension: the fixture is the program without its comments and blank lines. With them it has 41 lines, and the panel's editor draws markers only for the lines in view, so the test's count of markers stopped at 13 of 17 steps; at 24 lines all 17 are drawn. That limit is in the test's window, not in the fix.
- Not covered: a slice held inside a reference-counted allocation, such as `Rc<[T]>`, was not tried.
- Checks: `npm run typecheck`, `npm run lint` and `npm test` against the development bundle built from `5e79ace` by spike 002's `build.sh` pass, with 265 passing and 2 pending (the process-kill tests that do not run on macOS). Before the change the same program fails with exit code 101 on the bundle. In the fork, `cargo fmt --check`, `cargo clippy -p aquascope -p aquascope_front -- -D warnings` and `cargo test -p aquascope -p aquascope_front` pass, with no existing snapshot changed.
