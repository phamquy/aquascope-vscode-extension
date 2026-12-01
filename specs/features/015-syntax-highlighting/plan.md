---
feature: 015-syntax-highlighting
---

# Plan

## Approach

The change is made in the panel's own stylesheet, `media/panel.css`, with a small addition to what the page reports so that tests can see the colours. Nothing in the extension host's logic, the analysis, the Aquascope fork or the vendored embed changes (R9).

The embed already marks the tokens of the code with class names, so the stylesheet gives each class a colour. There are two sets of rules, one under the root element's `light` class and one under its `coal` class, which `media/panel.js` already sets from VS Code's theme and updates when the theme changes (R3). That is the same switch the embed's own light and dark colours hang off, so the highlighting changes with them and needs no script. High contrast themes need no rules of their own: the page already puts high contrast dark under `coal` and high contrast light under `light` (D2). The rules are scoped to the embed's editor, so they cannot colour anything else on the page, and they apply to both views, because the permissions view and the stack and heap view draw their code with the same editor (R2).

The colours are the ones VS Code's default themes give the matching kinds of token (D1). The spec's Appendix B listed them from memory; they have since been read from the theme files that ship with VS Code and they match, and Appendix A below has the values and where they are. Keywords get one colour, the plain keyword's, because the embed cannot tell `if` from `let` (D4). Operators get no rule: the default themes draw them in the text colour, which is what they have today (R5).

The work starts with a check, because the spec's facts were read from source and not seen on the page. The first step puts the new measurements into the page's report and looks at what the embed actually marks for a fixture: which classes appear, and on which tokens. If the classes are not there, or the highlighting arrives after the page reports, the plan is revised before any colour rule is written. The class for `self` has a dot in its name, `hljs-variable.language`, which a stylesheet has to escape; the same step confirms the rule for it matches.

For tests, the report that `media/panel.js` posts gains one field for both views: the computed colour of the plain text, and for each of the embed's classes how many tokens carry it and the computed colour of the first. A test can then assert that keywords and strings are present and coloured differently from plain text (AC1, AC2), that the keyword colour is the palette's value in a light and in a dark theme (AC3), and that a variable and a function call have the plain colour, by finding no class on them (AC4). The existing page test already switches VS Code between Default Light Modern and Default Dark Modern, so AC3 is automated and not left to a hand check.

Alternatives considered. Borrowing other theme variables and reading the active theme in the extension host were both rejected in the spec (D1). Loading a highlight.js theme stylesheet, as mdBook does, was rejected because it would bring a third-party file with its own licence notice for ten rules, and its colours would match neither VS Code nor the user's theme. Changing the embed to mark more kinds of token, so that the result is closer to the editor's, was rejected because the embed is vendored unchanged from Aquascope's release and building it ourselves is a much larger change than this feature.

## VS Code APIs and contribution points

- None. No command, setting or contribution is added (D3). The webview's content security policy is unchanged: the new rules are in the stylesheet the page already loads.

## Files touched

- `media/panel.css`: the colour rules for the embed's token classes, for light and dark.
- `media/panel.js`: the highlighting measurements in the `rendered` and `trace` reports.
- `src/visualization/panel.ts`: the new field on those two kinds of `PanelReport`.
- `src/test/suite/page.test.ts`: AC1, AC3 and AC4 for the permissions view, beside the existing theme test, and AC2 for a trace page.
- `README.md`: the description of the panel, where it says how the code is drawn (R10).
- `specs/features/015-syntax-highlighting/spec.md`: Appendix B replaced by the verified values, the criteria ticked and the status; `tasks.md`, the task note, and `specs/product.md`'s index.

## Risks

- The spec's central fact has not been seen on the page. If the shipped bundle does not put the classes on tokens, a stylesheet cannot fix it, and the feature would need the embed rebuilt. The first step checks this before anything else is written.
- The editor parses the code after it is created, and a long file is parsed in pieces. If the classes arrive after the page reports, a test could see no tokens. The fixtures are short, and the report already waits for the embed's widgets; if that is not enough, the report waits for the first highlighted token too.
- The editor draws only the lines in view, so the counts are of visible tokens. The tests assert that tokens are present and what colour they have, not how many there are.
- The default palettes may read badly on a custom theme's background, for example dark blue keywords on a dark blue background. This is the limit the spec accepts (D1); AC5 checks the default themes only, and the README says the colours do not follow a custom theme.
- High contrast themes get the ordinary dark and light palettes (D2). VS Code's own high contrast light theme uses darker colours than Light+ for contrast, so AC6's check by eye may fail there; the fix is two more sets of rules from the high contrast theme files, which Appendix A already lists.
- The embed's hover highlights for borrowed and moved regions put a background behind the code, and the permission markers sit between tokens. Coloured text on those backgrounds may be harder to read than plain text was. Only a check by eye can tell (AC5), and it needs the user, since the panel cannot be seen from here.
- A test that compares a whole report with a fixed value would break when the report gains a field. Such tests compare the `message` report, which does not change; the task checks the others.

## Test strategy

- Page tests, in `page.test.ts`, which render the page in a test panel: for a permissions page of `01_move_string`, the report has keyword and string tokens whose colours differ from the plain text colour (AC1); a variable and a function call of the fixture carry no class, which the per-class counts show (AC4); in Default Light Modern and Default Dark Modern the keyword colour is the palette's value for that theme (AC3). The same assertions on a trace page of the fixture (AC2).
- The existing suites pass unchanged in what they assert about the code's text, the markers and the tables (AC7).
- By hand, by the user, recorded in the task note: in Dark Modern and Light Modern the highlighted code is readable, and the permission markers, step tables, hover highlights and step markers are as readable as before (AC5); in a high contrast dark and a high contrast light theme the code is readable (AC6).
- `npm run typecheck && npm run lint && npm test` (AC8).

## Appendix A: the colours

Read on 2026-12-01 from the theme files of the VS Code the tests download, version 1.145.1, under `extensions/theme-defaults/themes`: `dark_vs.json` with `dark_plus.json`, `light_vs.json` with `light_plus.json`, `hc_black.json` and `hc_light.json`. The first two columns of colours are the palettes this feature uses; the last two are for D2's fallback only.

| Kind of token | Class | Theme scope | Dark+ | Light+ | High contrast dark | High contrast light |
| --- | --- | --- | --- | --- | --- | --- |
| Comment | `hljs-comment` | `comment` | `#6A9955` | `#008000` | `#7CA668` | `#515151` |
| Keyword | `hljs-keyword` | `keyword` | `#569CD6` | `#0000FF` | `#569CD6` | `#0F4A85` |
| `self` | `hljs-variable.language` | `variable.language` | `#569CD6` | `#0000FF` | none | `#0F4A85` |
| Literal such as `true` | `hljs-literal` | `constant.language` | `#569CD6` | `#0000FF` | `#569CD6` | `#0F4A85` |
| String | `hljs-string` | `string` | `#CE9178` | `#A31515` | `#CE9178` | `#0F4A85` |
| Number | `hljs-number` | `constant.numeric` | `#B5CEA8` | `#098658` | `#B5CEA8` | `#096D48` |
| Type name | `hljs-type` | `entity.name.type` | `#4EC9B0` | `#267F99` | `#4EC9B0` | `#185E73` |
| Function name at its definition | `hljs-title` | `entity.name.function` | `#DCDCAA` | `#795E26` | `#DCDCAA` | `#5E2CBC` |
| Regular expression | `hljs-regexp` | `string.regexp` | `#D16969` | `#811F3F` | `#D16969` | `#811F3F` |
| Operator | `hljs-operator` | `keyword.operator` | text colour | text colour | text colour | text colour |

The themes give control-flow keywords a second colour, `#C586C0` in Dark+ and `#AF00DB` in Light+, which this feature does not use (D4).
