---
id: T-078
title: "Show the stack and heap beside the code"
status: review
priority: medium
feature: "013-stack-heap-beside-code"
created: 2026-11-30
---

# T-078 Show the stack and heap beside the code

Spec: [[specs/features/013-stack-heap-beside-code/spec.md]]
Plan: [[specs/features/013-stack-heap-beside-code/plan.md]]

## Done when

- [x] At or above the measured panel width, the stack and heap view draws the code on the left, at its natural width up to half the panel, and the diagrams on its right; the code stays pinned while the panel scrolls, and code taller than the panel scrolls on its own (R1, R2, D3, D4)
- [x] Below that width the view is drawn as before, the diagrams under the code, and resizing the panel switches between the two without a new run; the width is recorded in the spec's D1 (R5, D1)
- [x] The trace report carries the panel's width and the boxes of the code and the diagrams, and end-to-end tests cover AC1, AC4 where the width can be driven from a test, AC5 and AC6
- [ ] Checked by hand in Dark Modern and Light Modern and recorded here: the code's first line stays visible at the last diagram of a long run (AC2), the pointer arrows start and end in the right places after scrolling (AC3), and whatever of AC4 the tests could not reach
- [x] The permissions view's page is unchanged (AC7) and the README's stack and heap section matches the layout (R8)
- [x] `npm run typecheck && npm run lint && npm test` pass (AC8)

## Notes

- Layout: rules in `media/panel.css` under `@media (min-width: 700px)`, scoped to `body[data-kind='trace']`. The embed's root is a row; the code's element is sticky at the top, at most half the panel wide and as tall as the panel, with its own scrolling; the diagrams' element takes the rest. The panel still scrolls as a whole, so the renderer places its pointer arrows as before. Nothing in `page.ts`, the extension host or the fork changed.
- Report: the trace report has `width`, `codeBox` and `diagramsBox`, and the page reports again 300 ms after a resize, with the same render id. That second report is what lets a test see the layout change without a new run.
- Test: one end-to-end test covers AC1 and AC4. It checks each report against the layout its own width calls for, then moves the panel across the threshold, by opening more editor groups when it started wide or closing the editor beside it when it started narrow, and requires both layouts to have been seen. A hidden test window gives the panel no width, and the test then skips and says so. Driving the width through `toggleMaximizeEditorGroup` was dropped: it depends on focus and did not always resize the panel.
- Width (D1): 700 px. Measured in the test window with the panel 393 px wide: the fixtures' diagrams are 335 to 480 px wide (`l4_array_slice` the widest) and the longest code lines 500 to 1,700 px. At 700 px the diagrams get at least 335 px, what they have today at 393 px. This is arithmetic, not a judgement by eye.
- Not checked: AC2 (the code's first line still visible at the last diagram) and AC3 (the arrows after scrolling, in Dark Modern and Light Modern) are by hand and have not been done; I cannot see the panel. The spec stays `approved` and the fourth box above stays open until they are.
- Checks: `npm run typecheck`, `npm run lint` and `npm test` pass against the development bundle, with 266 passing and 2 pending (the process-kill tests that do not run on macOS). The existing stack and heap tests' step and marker counts are unchanged (AC6).
