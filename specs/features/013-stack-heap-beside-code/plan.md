---
feature: 013-stack-heap-beside-code
---

# Plan

## Approach

The change is made in the panel's own stylesheet, `media/panel.css`, with a small addition to the page's report so that tests can see the layout. Nothing in the extension host, the analysis or the Aquascope fork changes.

The renderer puts the code and the diagrams in two sibling elements under the embed's root, so the stylesheet makes that root a row for the stack and heap view: the code's element on the left, at its natural width up to half the panel (D3), and the diagrams' element taking the rest. The rules are scoped to the page's `trace` kind, which `media/panel.js` already reads from the body, so the permissions view keeps its page (R7).

The code is kept in view by pinning it, not by giving the diagrams their own scrolling region. The code's element is made sticky at the top of the panel, with its height limited to the panel's and its own scrolling when it is taller (R2, D4). The panel as a whole stays the thing that scrolls through the diagrams, exactly as today. That choice is made for the pointer arrows. The renderer places each arrow from its step's position on the page plus the window's scroll, and checks for a change only every 300 ms; with the window still doing the scrolling those values do not change, so the arrows move with their diagrams as they do now. A diagrams column that scrolled on its own would change them on every scroll, and the arrows would trail the diagrams by up to 300 ms. Appendix A has the code this rests on.

The narrow fallback (D1, R5) is a media query on the panel's width: the row layout and the pinning apply only at or above a threshold, and below it no new rule applies, so the page is today's. A webview's viewport is the panel, so the layout follows the panel as it is resized with no new run and no script. The threshold cannot be read off the code; it depends on how wide the fixtures' diagrams draw. The task starts at 700 px, tries the fixtures at widths around it, and records the chosen value in the spec's D1 before the stylesheet is final, so that the spec and the code agree.

For tests, the trace report that `media/panel.js` posts gains the measurements AC1 needs: the panel's width, and the bounding boxes of the code's element and the diagrams' element. A test then asserts the side-by-side relation when the reported width is at or above the threshold and the stacked relation below it, so it does not depend on how wide the test window happens to be. The test drives both widths if the window allows it, by showing the panel in its own editor group and then alone; if a width cannot be reached from a test, that half of AC4 is checked by hand.

Alternatives considered. The renderer's `horizontal` option was rejected because it only lays the diagrams in a row among themselves, still under the code. A diagrams column with its own scrolling was rejected for the arrows, as above. Changing the fork to render the two side by side was rejected because the stylesheet can do it, and every fork change costs a tag, a pin and a rebuilt bundle (ADR 0004).

## VS Code APIs and contribution points

- None. No command, setting or contribution is added (R6, D2). The webview's content security policy is unchanged: the new rules are in the stylesheet the page already loads.

## Files touched

- `media/panel.css`: the row layout, the pinned code and the width threshold, scoped to the stack and heap view.
- `media/panel.js`: the layout measurements in the trace report.
- `src/visualization/panel.ts`: the new fields on the `trace` kind of `PanelReport`.
- `src/test/suite/stackHeap.test.ts`: AC1 and AC4 from the report, and AC5 beside the existing undefined-behaviour test.
- `src/test/suite/page.test.ts`: only if it compares anything this changes; the page's HTML should not change (AC7).
- `README.md`: the stack and heap section, where it describes the layout (R8).
- `specs/features/013-stack-heap-beside-code/spec.md`: the measured width in D1; `tasks.md`, the task note, and `specs/product.md`'s index, which becomes `implemented`.

## Risks

- The code's editor draws markers only for the lines in view (found in T-077: a 41-line program showed 13 of 17 markers in the test window). Limiting the code's height to the panel's keeps that limit where it is today, but must not make it worse; the existing tests' marker counts (AC6) are the check. If they drop, the height limit applies only when the code is taller than the panel, or the pinning is done another way.
- A sticky element stops being pinned if an element above it scrolls or clips. The embed's root and the body must not get `overflow` rules; the renderer's own `.interpreter` container has `overflow-x: auto`, which is on the diagrams' side and does not affect the code.
- The arrows are the part most likely to be wrong and the hardest to test automatically, so AC3 is a hand check in both themes, after scrolling the panel and after scrolling a tall code column.
- The renderer's stylesheet may change the embed's layout at its own widths (it has an 800 px rule for the permissions view's tables). The task reads the vendored stylesheet's rules for the interpreter view before choosing the threshold.
- The embed renames its root element's class when it starts (`aquascope-embed` to `aquascope`), so the rules must select what is there after rendering.
- A very wide diagram with a narrow code column could push the page wider than the panel. The diagrams' element is given a minimum width of zero so that it scrolls sideways inside its own room (R4) and not the page.

## Test strategy

- End to end, on the development bundle: for `01_move_string` the report's boxes show the diagrams to the right of the code and not below it when the panel is at or above the threshold, and under the code when it is below (AC1, AC4); `i4_use_after_free` still reports a failed last step and its note (AC5); the existing stack and heap tests and feature 009's pass with their step and marker counts unchanged (AC6).
- Page: the permissions view's page for a fixture is unchanged, which the existing page tests cover since `page.ts` is not edited (AC7).
- By hand, recorded in the task note: with a program of more steps than the panel shows, the code's first line stays visible at the last diagram (AC2); arrows start and end in the right places after scrolling, in Dark Modern and Light Modern (AC3); resizing the panel across the threshold switches the layout without a new run, if the test could not reach both widths (AC4); a program taller than the panel scrolls its code separately (D4).
- `npm run typecheck && npm run lint && npm test` (AC8).

## Appendix A: evidence

In the submodule `vendor/aquascope`, under `frontend/packages`, at the pinned commit.

| Fact | Source |
| --- | --- |
| The code's element and the diagrams' element are appended to the embed's root as siblings | `aquascope-editor/src/lib.tsx:162-177` |
| The embed replaces its root's class `aquascope-embed` with `aquascope` | `aquascope-embed/src/main.tsx:182-183` |
| Each step's arrows are moved into that step's own container, and placed from the step's box plus the window's scroll and the `.interpreter` container's scroll | `aquascope-editor/src/editor-utils/interpreter.tsx:613-643` |
| The placement is checked again every 300 ms, and only then | `interpreter.tsx:650-656` |
| `.interpreter` is a wrapping flex container with `overflow-x: auto` | `aquascope-editor/src/styles.scss:516-525` |
| The page's kind is on the body, and the trace report is built in one place | `media/panel.js:26`, `:36-49` |
