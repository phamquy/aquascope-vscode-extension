---
id: 013-stack-heap-beside-code
title: Show the stack and heap beside the code
status: approved # draft | approved | implemented
---
# Show the stack and heap beside the code

## Why

The stack and heap view (feature 007) draws the program's code first and every step's memory diagram under it. Each diagram is tied to the code only by its label, L1, L2 and so on, which matches a marker at the end of the line the step ran. To read a diagram the learner has to find its marker in the code, and once the diagrams run past the bottom of the panel the code has scrolled away. The learner then scrolls up to find the line and back down to find the diagram, for every step. A program with a few function calls already has more diagrams than a panel shows at once: the fixtures need up to 11 steps, and the view draws up to 100.

The outcome we want is that the code and the diagrams are side by side, the code on the left and the diagrams on its right, and that the code stays in view while the learner moves through the diagrams. The second half matters as much as the first. Putting the two side by side without keeping the code in view would only move the problem, because the column of diagrams is usually taller than the code and scrolling down it would still carry the code off the top.

This looks like a change to the panel's page only. The renderer puts the code and the diagrams in two sibling elements, one after the other, and the panel's own stylesheet already overrides the renderer's layout for the permissions view, so the fork of Aquascope should not need to change. The renderer's `horizontal` option is not this feature: it lays the diagrams out in a row among themselves and leaves them under the code. Two things are not yet known and are left to the plan to check. The pointer arrows are drawn by a library that positions them on the page, so they may be misplaced if the diagrams scroll inside their own region. And the panel opens beside the editor, so it is often half a window wide, which may be too narrow for code and diagrams together. Appendix A has where each of these was read.

## User stories

- As a Rust learner, I want each step's diagram next to the code, so that I can match a diagram's label with its line without scrolling.
- As a learner whose program has many steps, I want the code to stay in view while I scroll through the diagrams, so that I never lose the line a diagram belongs to.

## Decisions

Recorded 2026-11-30 when the draft was approved. Each one takes the recommendation given for the open question it settles.

- D1 (was Q1): A panel too narrow for the code and the diagrams together falls back to today's layout, the diagrams under the code. The width is 700 px, set in T-078: there the diagrams get at least the 335 px they have today in a panel 393 px wide, the width of the panel beside an editor in the test window, where the fixtures' diagrams are 335 to 480 px wide and wider ones scroll sideways. It was not tuned by eye.
- D2 (was Q2): There is no setting for the layout. The new layout is the only one, and the decision is revisited if anyone asks for the old one; narrowing the panel gives it (D1).
- D3 (was Q3): The code takes its natural width, up to half the panel, and the diagrams take the rest. There is no divider to drag.
- D4 (was Q4): Code taller than the panel scrolls separately from the diagrams.

## Requirements

- R1: In the stack and heap view, the code is drawn on the left of the panel and the steps' diagrams on its right, instead of under it. Both stay in the single Aquascope panel, as today. The code takes its natural width, up to half the panel, and the diagrams take the rest (D3).
- R2: The code stays in view while the learner scrolls through the diagrams, as long as the code itself fits in the panel's height. Code taller than the panel scrolls separately from the diagrams, so any line can be brought into view beside any diagram (D4). How this is done (a pinned code column, or a diagrams column that scrolls on its own) is the plan's choice.
- R3: Everything the view draws today is still drawn and is correct in the new layout: the step markers in the code, every diagram up to the step limit, the pointer arrows at their sources and targets after any scrolling, the failed last step of a run that reached undefined behaviour, and the notes above the view (feature 007 R4, R5 and R8).
- R4: Neither the code nor a diagram is cut off. Whichever is wider than the room it has can be scrolled sideways.
- R5: Below a panel width of 700 px (D1), the view is laid out as it is today, the diagrams under the code, and it changes between the two layouts as the panel is resized, without a new run (D1).
- R6: There is no setting for the layout (D2).
- R7: The permissions view is unchanged.
- R8: The README's description of the stack and heap view matches the new layout, where it describes the layout.

## Acceptance criteria

- [x] AC1: For fixture `01_move_string`, the panel's page reports that the diagrams' left edge is at or past the code's right edge and that the first diagram's top is not below the code's bottom (checked through the panel's render report in an integration test).
- [ ] AC2: For a program with more steps than the panel's height shows (fixture `05_method_mut_borrow` or longer), after scrolling to the last diagram the code's first line is still visible in the panel (integration test or, if scrolling cannot be driven from the test, by hand and recorded in the task note).
- [ ] AC3: For fixture `01_move_string`, after scrolling through the diagrams, each pointer arrow still starts at its pointer and ends at its heap value (checked by hand in the Dark Modern and Light Modern themes, recorded in the task note).
- [x] AC4: With the panel narrower than R5's width, the diagrams are under the code, and widening the panel puts them beside it without a new run (integration test if the panel's width can be set from one, otherwise by hand and recorded in the task note).
- [x] AC5: For fixture `i4_use_after_free`, the last step is still marked as failed and the note above the view is still shown.
- [x] AC6: The existing stack and heap tests (feature 007 AC1, AC2, AC10 and AC11; feature 009's) pass unchanged in what they assert about steps and frames.
- [x] AC7: The permissions view's page for fixture `01_move_string` is the same as before this feature.
- [x] AC8: `npm run typecheck && npm run lint && npm test` pass.

## Out of scope

- Aligning each diagram vertically with the line of code it belongs to. Diagrams are much taller than a line, so this needs a different design.
- Highlighting a diagram's line when the diagram is hovered or selected, or the reverse.
- Showing one step at a time with next and previous controls.
- The permissions view, whose step tables already sit beside their lines.
- Changing where the panel opens in the window, or splitting the view over two tabs.
- A setting for the layout, and a divider to drag between the code and the diagrams (D2, D3).
- Changes to the Aquascope fork, unless the plan finds that R3's arrows cannot be kept correct without one; in that case the spec is revised first.

## Open questions

None. Q1 to Q4 were settled on 2026-11-30 and are recorded as D1 to D4.

## Appendix A: evidence

Read on 2026-11-30 in this repository at `70e6adc`; the renderer's sources are in the submodule `vendor/aquascope` under `frontend/packages/aquascope-editor/src`.

| Fact | Source |
| --- | --- |
| The renderer appends the code's element and then the diagrams' element to the embed's root, as siblings | `lib.tsx:162-177` |
| The diagrams are one flex container, `.interpreter`, a column by default that wraps and scrolls sideways | `editor-utils/interpreter.tsx:729-739`, `styles.scss:516-525` |
| `horizontal` only changes that container's direction from column to row; it does not move it beside the code | `editor-utils/interpreter.tsx:729-731` |
| Pointer arrows are drawn with the `leader-line` library and repositioned by the renderer's own code, with repositioning on window resize turned off | `editor-utils/interpreter.tsx:1-5`, `:435`, `:604-647` |
| The page passes the interpreter view an empty configuration | `src/visualization/page.ts:26-27` |
| The panel's stylesheet already overrides the renderer's layout, for the permissions view's step tables | `media/panel.css`, the `.perm-step-widget` rules |
| The page's render report already counts the drawn steps, so it can carry layout measurements for AC1 | `media/panel.js:42` |
| The panel opens beside the active editor | `src/visualization/panel.ts:71-75` |
| The view draws at most 100 steps; the fixtures need at most 11 | `src/visualization/traceInput.ts:12`, feature 007 D6 |
