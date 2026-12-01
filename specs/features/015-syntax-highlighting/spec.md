---
id: 015-syntax-highlighting
title: Highlight the syntax of the code in the panel
status: approved # draft | approved | implemented
---

# Highlight the syntax of the code in the panel

## Why

The code in the Aquascope panel is drawn in one colour. The same code in the editor beside it has its keywords, strings, types and comments coloured, and so does every Aquascope diagram in the Rust Book, which is where learners first meet these diagrams. A learner reading the panel has to find their way through plain text while also reading the permission markers and tables laid over it, and the panel looks less finished than both the editor and the book.

The highlighting is already half there. The renderer the panel uses, Aquascope's embed, parses the code as Rust and marks each token it recognises with a class name: one for keywords, one for strings, and so on. It leaves the colours to the page it is put in. In the Rust Book that page is mdBook's, whose highlight.js theme has a colour for each of those class names, which is why the embed uses highlight.js names. The extension's panel has no such stylesheet, so the tokens are marked and nothing colours them. Appendix A has where each of these facts was read.

The proposal is to give those class names colours in the panel's own stylesheet, a set for light themes and a set for dark ones, taken from VS Code's default themes. That makes this a change to one stylesheet, plus a small addition to what the page reports so that a test can see the colours. The Aquascope fork, the vendored embed and the extension host do not change, and both views get the highlighting, because the permissions view and the stack and heap view draw their code with the same editor.

Two limits come with this approach, and both are accepted here rather than solved. The highlighting is coarser than the editor's, because the embed marks fewer kinds of token: it does not mark variables, function calls or macros, so those stay in the plain text colour. And the colours do not follow a custom colour theme: VS Code gives a webview the workbench's colours, such as the editor's background, but not the colours a theme gives to syntax, so a user of a theme such as Solarized gets the default palette for light or dark. The alternatives that would lift the second limit were considered and are recorded with D1.

One thing has not been checked: nobody has looked at the rendered panel. Everything above comes from reading the embed's source and the shipped bundle. The plan starts by confirming on the page that the tokens carry the class names, and the feature ends with a check by eye in a light and a dark theme.

## User stories

- As a Rust learner, I want the code in the panel coloured like code, so that I can read it as easily as the editor beside it.
- As a learner coming from the Rust Book, I want the panel's diagrams to look like the book's, so that what I learnt to read there carries over.
- As a user of a dark theme, a light theme or a high contrast theme, I want the colours to be readable on my background.

## Decisions

Recorded 2026-12-01 when the draft was approved. Each one takes the recommendation given for the open question it settles.

- D1 (was Q1): The colours are fixed palettes taken from VS Code's default Dark+ and Light+ themes. It is a stylesheet change and looks right for anyone on a default theme. Two alternatives were considered and not taken. Borrowing theme colours that a webview does get, such as the ones for symbol icons and for values in the debugger, would follow the user's theme loosely, but those colours were chosen for icons and debugger values, not for code text, so some themes would look odd, and not every kind of token has one. Reading the active theme's syntax colours in the extension host and passing them to the page would match the editor exactly, but it means finding the theme's file among the installed extensions and parsing it with the files it includes, which is much larger than the rest of this feature and would be a feature of its own.
- D2 (was Q2): High contrast themes get no palettes of their own at first. The page already treats high contrast dark as dark and high contrast light as light, so they get those palettes, and AC6 checks by eye that the result is readable. If it is not, the two palettes from VS Code's default high contrast themes are added, and the spec is revised to say so.
- D3 (was Q3): There is no setting to turn the highlighting off. The constitution asks for user-facing behaviour to be configurable, but this is how the code is drawn, not a behaviour, in the way feature 011's note and feature 013's layout have no setting. The decision is revisited if anyone asks.
- D4 (was Q4): Control-flow keywords such as `if`, `match` and `return` get the same colour as other keywords. The embed marks every keyword with one class, so the page cannot tell them apart without a change to the embed.

## Requirements

- R1: In the permissions view, the code's keywords, strings, numbers, comments, type names, literals such as `true`, `self`, regular-expression-like literals where the embed marks them, and the names of functions where they are defined are each drawn in a colour of their own kind, different from the plain text colour.
- R2: The stack and heap view's code is highlighted in the same way.
- R3: There is one palette for light themes and one for dark themes, and the page uses the one that matches VS Code's theme, switching when the user changes theme without a new run, as the panel's other colours already do.
- R4: The colours are fixed values taken from VS Code's default light and dark themes. They do not follow a custom theme's syntax colours (D1).
- R5: Tokens the embed does not mark, such as variables, function calls and macros, and operators, keep the plain text colour.
- R6: Everything the panel draws over the code stays readable with the colours on: the permission markers, the step tables and their arrows, the highlights of borrowed and moved regions that appear on hover, and the stack and heap view's step markers.
- R7: In high contrast themes the highlighted code is still readable. They get the dark or the light palette, not palettes of their own, unless the check by eye shows that is not enough (D2).
- R8: The page's render report says whether the code was highlighted, so that an integration test can check R1 to R3.
- R9: The Aquascope fork and the vendored embed are unchanged.
- R10: The README's description of the panel mentions the highlighting where it describes how the code is drawn, and says that the colours are VS Code's default ones and do not follow a custom theme.

## Acceptance criteria

- [x] AC1: For fixture `05_method_mut_borrow`, whose captured analysis the page tests draw, the permissions view's render report shows that the code has highlighted tokens: at least one keyword and one string, each with a computed colour that differs from the plain text colour.
- [x] AC2: For fixture `01_move_string`, the stack and heap view's report shows the same.
- [x] AC3: The keyword colour reported in a dark theme differs from the one reported in a light theme, and each is the value of its palette (integration test if the theme can be switched from one, otherwise by hand and recorded in the task note).
- [x] AC4: A variable name and a function call in the fixture have the plain text colour.
- [ ] AC5: By hand, in Dark Modern and Light Modern, recorded in the task note: the highlighted code is readable, and the permission markers, step tables, hover highlights and step markers are as readable as before.
- [ ] AC6: By hand, in a high contrast dark and a high contrast light theme, recorded in the task note: the code is readable.
- [x] AC7: The existing tests pass unchanged in what they assert about the code's text, the markers and the tables.
- [x] AC8: `npm run typecheck && npm run lint && npm test` pass.

## Out of scope

- Following the user's colour theme for syntax colours (D1).
- Highlighting kinds of token the embed does not mark, such as variables, function calls and macros. That would need a change to the embed, which is vendored unchanged from Aquascope's release.
- Semantic highlighting, as rust-analyzer gives the editor.
- Changing the colours of the permission markers, the tables or the memory diagrams.
- A setting for the highlighting (D3).
- A second colour for control-flow keywords (D4).

## Open questions

None. Q1 to Q4 were settled on 2026-12-01 and are recorded as D1 to D4.

## Appendix A: evidence

Read on 2026-12-01 in this repository at `612bbe4`; the embed's sources are in the submodule `vendor/aquascope` under `frontend/packages`. Nothing here was observed on the rendered page.

| Fact | Source |
| --- | --- |
| The editor is built with CodeMirror's Rust language support | `aquascope-editor/src/lib.tsx:1`, `:152` |
| The embed's setup gives tokens the classes `hljs-comment`, `hljs-type`, `hljs-literal`, `hljs-string`, `hljs-number`, `hljs-regexp`, `hljs-keyword`, `hljs-variable.language` (for `self`), `hljs-operator` and `hljs-title` (a function's name where it is defined), and no others | `aquascope-embed/src/setup.ts:12-34` |
| Variable names are deliberately not marked: the line that would is commented out | `aquascope-embed/src/setup.ts:20` |
| The shipped bundle builds those class names | `media/aquascope-embed/embed.iife.js` contains the `hljs-` prefix |
| The embed's stylesheet has no rule for them | `media/aquascope-embed/style.css`: no `hljs` |
| The panel's stylesheet has no rule for them | `media/panel.css` |
| The page puts `light` or `coal` on its root element from VS Code's theme class, treats high contrast as dark unless it is high contrast light, and updates when the theme changes | `media/panel.js:7-15` |
| Both views are drawn by the same embed and editor | `src/visualization/page.ts`; `aquascope-editor/src/lib.tsx:120-177` |
| The page already reports what it drew to the extension, for tests | `media/panel.js`, the `rendered` and `trace` reports |
| The embed is vendored unchanged from the published `mdbook-aquascope` 0.4.0 | `media/aquascope-embed/README.md` |

## Appendix B: the colours

Read on 2026-12-01 from the theme files of VS Code 1.145.1, `dark_vs.json` with `dark_plus.json` and `light_vs.json` with `light_plus.json`, under `extensions/theme-defaults/themes`. They are the values the draft listed from memory. The plan's Appendix A has them with the theme scope each comes from and the high contrast themes' values.

| Kind of token | Class | Dark | Light |
| --- | --- | --- | --- |
| Comment | `hljs-comment` | `#6A9955` | `#008000` |
| Keyword, `self`, literal such as `true` | `hljs-keyword`, `hljs-variable.language`, `hljs-literal` | `#569CD6` | `#0000FF` |
| String | `hljs-string` | `#CE9178` | `#A31515` |
| Number | `hljs-number` | `#B5CEA8` | `#098658` |
| Type name | `hljs-type` | `#4EC9B0` | `#267F99` |
| Function name at its definition | `hljs-title` | `#DCDCAA` | `#795E26` |
| Regular expression | `hljs-regexp` | `#D16969` | `#811F3F` |
| Operator | `hljs-operator` | text colour | text colour |

## Appendix C: what the page showed (T-082)

Seen on 2026-12-01 through the page's report, in a real webview, before any colour rule was written. This confirms what Appendix A read from source.

| Page | Classes on tokens, with their texts |
| --- | --- |
| Permissions view, `main` of `05_method_mut_borrow` | keyword: `fn`, `let`, `mut`; type: `Rect`; string: `"{}"`; number: `3`, `4`, `1`; operator: `=`; title: `main` |
| Stack and heap view, `01_move_string` | comment: the first line; keyword: `fn`, `let`; string: `"hello"`, `"{s2}, world!"`; operator: `=`; title: `main` |

Every token had the plain text colour. Not marked, as expected: the variables `r`, `s1` and `s2`, the calls `grow` and `area`, and the macro `println`. One thing the source did not show: `String` in `String::from` is not marked as a type, because the embed marks a type only where the grammar reads one, and there it reads a path.
