---
id: T-082
title: "Highlight the syntax of the code in the panel"
status: review
priority: medium
feature: "015-syntax-highlighting"
created: 2026-12-01
---

# T-082 Highlight the syntax of the code in the panel

Spec: [[specs/features/015-syntax-highlighting/spec.md]]
Plan: [[specs/features/015-syntax-highlighting/plan.md]]

## Done when

- [x] The page's report carries, for the permissions view and the stack and heap view, the plain text colour and each token class's count and first colour (R8), and a first look at it for a fixture confirms that the embed marks keywords, strings, comments, types and the rest as the spec's Appendix A says; if it does not, the plan is revised before any colour is written
- [x] `media/panel.css` colours the embed's token classes with the Dark+ values under the page's `coal` class and the Light+ values under `light`, scoped to the embed's editor; operators and unmarked tokens keep the text colour (R1 to R5, D1, D4)
- [x] Page tests cover AC1 and AC4 for the permissions view, AC2 for the stack and heap view, and AC3 in Default Light Modern and Default Dark Modern
- [x] The existing suites pass unchanged in what they assert about the code, the markers and the tables (AC7)
- [x] The README says the code is highlighted with VS Code's default colours, which do not follow a custom theme (R10); the spec's Appendix B holds the verified values
- [ ] Checked by the user and recorded here: in Dark Modern and Light Modern the highlighted code is readable and the markers, tables, hover highlights and step markers are as readable as before (AC5); in a high contrast dark and a high contrast light theme the code is readable (AC6, D2). The spec stays `approved` until this is done
- [x] `npm run typecheck && npm run lint && npm test` pass (AC8)

## Notes

- First look, before any colour: the page's report showed the embed's classes on the tokens in both views, every one in the plain text colour, which is what the spec read from source. The spec's Appendix C has what was marked. One thing the source did not show: `String` in `String::from` is not marked as a type.
- Report: the `rendered` and `trace` reports have `highlight`, with the plain text colour and, for each class that occurs, its count, its distinct texts and the colour of the first token. The texts are what lets a test say that a variable or a call is not marked (AC4).
- Rules: in `media/panel.css`, under `html.coal` and `html.light`, scoped to `.aquascope .cm-editor`. The class for `self` is `hljs-variable.language`, with the dot escaped. Operators have no rule. Nothing in `page.ts`, the extension host, the fork or the vendored embed changed.
- Colours: read from VS Code 1.145.1's `dark_plus.json`, `light_plus.json` and the files they include; they are the values the spec's draft had from memory.
- Tests: three in `page.test.ts`. AC1 and AC4 draw `main` of `05_method_mut_borrow`, not `01_move_string` as the spec's draft said, because the page tests draw captured analyses and there is none for `01_move_string`; the spec's AC1 says so now. AC2 draws the captured trace of `01_move_string`. AC3 switches between Default Light Modern and Default Dark Modern and checks each kind's colour against its palette.
- Contrast, computed, not seen: against Dark Modern's background `#1F1F1F` the dark palette is between 4.7 (regular expressions) and 11.7; against high contrast dark's black, between 5.9 and 14.9. Against white, the light palette is between 4.6 (numbers and type names) and 9.5. High contrast themes aim for 7, which the light palette's comments (5.1), numbers and type names (4.6) and function names (6.1) do not reach, so high contrast light is where AC6 is most likely to fail; the plan's Appendix A has that theme's own colours for D2's fallback.
- Not checked, so the box above stays open and the spec stays `approved`: AC5 and AC6. Nobody has looked at the panel with the colours on. I cannot see it. To check: F5, run Analyze Function at Cursor and Show Stack and Heap on a file, in Dark Modern, Light Modern, Dark High Contrast and Light High Contrast, and hover a permission marker to see the borrowed and moved regions over the coloured text.
- Checks: `npm run typecheck`, `npm run lint` and `npm test` pass against the development bundle, with 278 passing and 2 pending (the process-kill tests that do not run on macOS).
