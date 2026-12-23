---
id: T-083
title: "Open the feature 003 test files in column one"
status: done
priority: medium
feature: "003-run-analysis-at-cursor"
created: 2026-12-23
---

# T-083 Open the feature 003 test files in column one

Spec: [[specs/features/003-run-analysis-at-cursor/spec.md]]

## Done when

- [x] The cause of feature 003 AC5's "Illegal argument: TextEditor" is found and reproduced on demand (issue #37)
- [x] `analyze.test.ts` opens its fixtures in column one, as every other end-to-end suite does, and AC5 passes with the Aquascope panel's group active, where it failed before
- [x] `npm run typecheck && npm run lint && npm test` pass

## Notes

- Issue #37, its second half; T-059 fixed the first (feature 006 AC2 and D4).
- Cause: `analyze.test.ts` was the only end-to-end suite that opened its files with `showTextDocument(uri)` and no view column, which opens them in the active group. The suite keeps the Aquascope panel open in column two from AC1 on. When that group is the active one, the fixture opens as a tab in the panel's group. The next run reveals the panel in that group, the panel replaces the fixture as the group's visible editor, and VS Code drops the fixture's text editor. AC5 is the only test of the suite that uses its editor after a run, for `editor.edit()`, so it is the only one that fails: the edit reaches VS Code after the reveal and is refused with "Illegal argument: TextEditor(…)". The other tests pass either way, because their run has returned its result by then.
- What makes the panel's group active in a real run: a click on the panel, for example to bring the test window to the front, which is what #37 advised while the title-button tests still needed OS focus. That matches AC5 failing once, during a package run, and never in a run left alone.
- Reproduced on demand: with a temporary `workbench.action.focusSecondEditorGroup` before AC5 opened its file, the fixture opened in column two and the edit failed with `Illegal argument: TextEditor(vs.editor.ICodeEditor:3,$model7)` from `$tryApplyEdits`, the error of #37's Appendix A. With the fix and the same step, the fixture opened in column one and AC5 passed. The step is not kept in the test.
- Change: a helper `open` in `analyze.test.ts` shows a fixture in `ViewColumn.One`; `analyzeAt` and AC5 use it. AC5 also shows its file again before `revertAndCloseActiveEditor`, as `stackHeap.test.ts` and `visualization.test.ts` do, so the revert is of that file whichever group is active.
- Checks on 2026-12-23: typecheck and lint pass. `npm test`, run from the agent's shell: 275 passing, 2 pending, 3 failing. The three are `runner.test.ts`'s cancel and timeout tests, which this change does not touch; each stopped at `spawnSync ps EPERM`, because that shell's sandbox refuses `ps`. The user then ran `npm test` in their own terminal on 2026-12-23, and every test passed.
- Not changed: the extension. A user who opens a Rust file in the panel's own group and runs the command there has the panel shown over the file; that is the panel's documented "update it where it is" (feature 004, R4), and it is left as it is.
