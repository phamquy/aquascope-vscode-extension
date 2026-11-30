---
feature: 013-stack-heap-beside-code
---

# Tasks

Each line maps to a note in `vault/tasks/`. Status lives in the note, not here.

- [x] T-078 Show the stack and heap beside the code (done when: at or above the measured width the stack and heap view draws the code on the left, pinned while the panel scrolls, and the diagrams on its right, and below that width it draws them under the code as before; the width is recorded in the spec's D1; the trace report carries the layout's measurements and end-to-end tests cover AC1, AC4 where the width can be driven, AC5 and AC6; AC2, AC3 and the rest of AC4 are checked by hand in both themes and recorded in the note; the README matches; and `npm run typecheck && npm run lint && npm test` pass)

The feature is one task: the stylesheet, the report's measurements and the tests that read them only make sense together, and splitting them would leave a layout on `main` that no test sees.
