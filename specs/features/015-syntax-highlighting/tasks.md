---
feature: 015-syntax-highlighting
---

# Tasks

Each line maps to a note in `vault/tasks/`. Status lives in the note, not here.

- [x] T-082 Highlight the syntax of the code in the panel (done when: the page's report carries, for both views, the plain text colour and each token class's count and colour, and a first look at it confirms the embed marks the tokens as the spec says; `media/panel.css` colours the classes with the Dark+ and Light+ values of the plan's Appendix A, under the page's `coal` and `light` classes; page tests cover AC1 to AC4, with AC3 in Default Light Modern and Default Dark Modern; the existing suites pass unchanged (AC7); the README mentions the highlighting and that it does not follow a custom theme; the spec's Appendix B holds the verified values; AC5 and AC6 are checked by the user in dark, light and high contrast themes and recorded in the note, and the spec stays `approved` until they are; `npm run typecheck && npm run lint && npm test` pass)

The feature is one task: the stylesheet, the report's measurements and the tests that read them only make sense together, as in feature 013.
