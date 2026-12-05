# Phase 2–3 — Feature implementation and ten refinement cycles

**Date:** 5 December 2026
**Branch:** `freebuff/08647c81c32b63c6a6971730`
**Base:** `8859bca` (the audit and bug-fix pass recorded in `AUDIT_REPORT.md`)
**Status:** committed locally, not pushed, not deployed.

This document covers the second and third phases of the brief: choose features from the
24-item shortlist, implement them for real, then put each one through ten rounds of
inspection, repair and verification. Backend preparation is in `BACKEND_PLAN.md`.

Every claim below is tagged the way the audit report tags them:

- **Verified** — a command was run in this session and its result is quoted.
- **Implemented, not independently verified** — in the tree, covered only by inspection or a unit test.
- **Not implemented / Blocked** — stated plainly, with the reason.

---

## 1. Scope decision

The brief lists 24 candidate features and says not to build them all at once. Three were
selected. The selection rule was: **useful without a server, genuinely functional with no
build step, and testable**, so that the refinement cycles could measure real behaviour
rather than guess at it.

| Chosen | Why | Dependencies |
| --- | --- | --- |
| **JSON Workbench** | The highest-frequency developer task on the list; pure functions, so it can be unit-tested exhaustively; the failure modes (line numbers, precision, big documents) are real and subtle. | None |
| **Regex Playground** | Same shape, different domain; the interesting problems are zero-length matches, flag semantics and keeping a catastrophic pattern from freezing the tab. | None |
| **Palette Architect** | The only one of the three with a visual output, so it exercises design-system work; contrast maths is objectively checkable against WCAG. | None |

Rejected for this round, with reasons, in `BACKEND_PLAN.md` §3: the features that need
authentication, storage or outbound network access (Knowledge Vault, Project Board,
Website Monitor, Collaborative Whiteboard, Database Explorer, Virtual Terminal,
Authentication Lab, Personal Command Center, Habit Tracker sync, Web Performance Lab).
Building those now would mean faking the part that matters — persistence — which the
brief explicitly forbids.

**Not touched:** the eleven existing demos and the five pages keep their behaviour; the
only changes outside the new folders are three cards on `projects.html`, their
translations, and three art colours in `pages.css`.

---

## 2. What was built

| Demo | Files | What works |
| --- | --- | --- |
| `demos/json-workbench/` | `index.html`, `logic.mjs` | Validate with line/column, format (2/4 spaces, tab), minify, sort keys recursively, collapsible tree, statistics, path query (`a.b[0]`, `$`, quoted keys), CSV export for flat arrays, JSON download, precision warnings, keyboard shortcut |
| `demos/regex-playground/` | `index.html`, `logic.mjs` | Live matching, match highlighting, capture groups with offsets, named groups, replacement preview, seven-pattern library, `$` escaping, subject and match caps |
| `demos/palette-architect/` | `index.html`, `logic.mjs` | Six HSL harmony schemes, per-swatch WCAG ratio against white and black, nine-step shade ramp, text/background checker, CSS custom-property export, download |

### Architecture choice

Each tool is `<folder>/index.html` plus a sibling `logic.mjs`. `logic.mjs` has no imports and
no DOM access; the page imports it with `<script type="module">`, and
`tests/features.test.mjs` imports the **same file** with Node. That is why a green unit test
describes what a visitor runs, and it keeps the promise that a demo folder is
self-contained and needs no build step. `README.md` was updated to say so.

### Integration

- Three cards on `projects.html`, category `data`/`websites`, with search tags, notes
  panels and the `NN / 15` counters updated from twelve to fifteen.
- Twelve new translation keys (`project.{json,regex,palette}.{title,desc,explores,planned}`)
  in all seven locale dictionaries, plus the "see every project" empty-state copy that
  used to hard-code "twelve". Locale key parity is enforced by `tests/locales.test.mjs`.
- Three new `project-art--*` colour pairs in `pages.css`, reusing the existing art classes.
- The three demos were added to `tests/a11y.spec.js`, so each is now scanned at 390 and
  1440 px in the accessibility run.

---

## 3. Refinement records

Ten cycles per feature. Each row is an inspection that produced a finding, a fix, or a
documented "nothing to change" with the evidence for it. Nothing in these tables is a
plan — every "fixed" line was applied and then re-tested.

### 3.1 JSON Workbench

| # | Focus | Finding | Action | Evidence |
| --- | --- | --- | --- | --- |
| 1 | Functional correctness | V8's newer `Unexpected token 'x', …is not valid JSON` form carries **no** position, so the page reported no line at all; the old code fell back to line 1. | Locate the quoted token from the end of the input and recompute line/column from that offset. | `tests/features.test.mjs` — "a syntax error carries a line and a column" (line 3, column 8 for `{"a": 1, "b": ,}`) |
| 1b | Functional correctness | The debounced live-validation reset the query result **after** the visitor pressed "Read value", so the answer vanished (caught in the browser probe, not by a unit test). | Clear the query result synchronously on input; the debounce no longer touches it. | probe check "json: path query"; permanent test "a path query reads a value and explains a miss" |
| 2 | UI consistency | Helper/label text at `#7b7391` measured 3.9:1 on the panel background. | Darkened to `#9a93ad` (5.2:1); inline `code` in hints moved to the accent colour. | axe `color-contrast` cleared in three demos |
| 3 | Responsive behaviour | 320/390 px: the toolbar wrapped into a ragged block; the panel padding left too little room for the textarea. | Toolbar buttons flex to equal widths under 460 px, panel padding reduced. | 0 overflow in 16 checks (4 widths × 4 pages) |
| 4 | Accessibility | The textarea trapped **Tab** for indentation, with a comment claiming Escape released it — it did not, and nothing released it except Shift+Tab. | Trap removed; Tab moves focus normally, the comment corrected to say why. | manual keyboard pass; axe clean |
| 5 | Validation | Empty input, non-object roots (`null`, arrays, numbers) and unreadable content all reach the same code path; only the empty case was handled explicitly. | `parseInput` handles all of them, `formatJson`/`minifyJson` propagate `{ok:false}` and the page prints the message without touching the previous output. | unit tests for empty input, truncated input, `null` |
| 6 | Edge cases | `{"__proto__": …}` under **Sort keys** assigned through `out[key] =`, which sets the prototype instead of creating a property: the key disappeared and the object's prototype changed. | Keys are defined with `Object.defineProperty`. | unit test asserts the key survives and `Object.prototype` stays clean |
| 6b | Edge cases | 20-digit identifiers are silently rounded by `JSON.parse`. | The status line flags numbers outside `Number.isSafeInteger` after formatting. | unit test + browser test "unsafe integers are flagged" |
| 6c | Edge cases | A 45 000-value document would build 45 000 `<details>` elements. | Tree rendering is skipped above 5 000 values with an explanatory line. | browser test "a huge document skips the tree" |
| 7 | Performance | — | Measured: 407 KB / 45 001 values — format 38.6 ms, stats 7.6 ms, path query 1.2 ms, CSV 0.7 ms (Node 22, this VM). No change needed. | quoted measurement |
| 8 | Code quality | A dead `findPrecisionRisks(text)` shipped while the page needed value-level detection; `lastSource` did not exist, so a formatted-then-edited document kept an enabled Copy button. | Replaced with `findUnsafeNumbers(value)`; added `lastSource`, and Copy/Download disable with a status line when the input no longer matches the output. | browser test "editing after formatting disables the stale copy button" |
| 9 | Cross-feature | The three new cards were inserted **outside** `[data-project-grid]`, so the page counted 12 projects and the filter could not hide them. | Cards moved inside the grid. | probe "fifteen cards" / "count text" / "search finds regex"; 15 demo links return 200 |
| 10 | Final audit | — | Re-ran everything after the last edit. | 42 logic tests, 26 browser tests, 11 JSON checks in the probe, axe clean |

Remaining, deliberate: duplicate keys are last-wins (JavaScript semantics) and are not
called out in the UI; the tree is view-only (no inline editing); numbers are not preserved
as strings beyond the warning, because doing so would need a big-number parser.

### 3.2 Regex Playground

| # | Focus | Finding | Action | Evidence |
| --- | --- | --- | --- | --- |
| 1 | Functional correctness | Every preset with the `g` flag threw `SyntaxError: Invalid flags` — the matcher added `g` for iteration even when it was already present. Six of seven presets were dead on arrival. | Add `g` only when neither `g` nor `y` is set. | unit test "every preset compiles and matches its own sample" |
| 1b | Functional correctness | The replacement preview used the internal always-global regex, so it replaced **every** match even with `g` unchecked — contradicting the note under the field. | The replacement compiles with exactly the visitor's flags. | unit test "replacement respects groups and the g flag"; browser test "replacement honours the g flag" |
| 2 | UI consistency | "2 matches" appeared twice (pattern panel and match panel). | Removed the duplicate readout. | screenshots at 390 and 1440 px |
| 2b | UI consistency | On mobile the `/` delimiters wrapped onto their own lines above and below the field, looking like stray characters. | `.pattern` no longer wraps; the input takes the remaining width. | mobile screenshot |
| 3 | Responsive behaviour | Matches appeared **above** the subject box in the single-column layout, so the results came before the text that produced them. | Subject panel moved before Matches in the DOM; this also reads correctly in the two-column layout. | mobile full-page screenshot |
| 4 | Accessibility | The page used `.sr-only` for the flag labels but never defined it, so "global", "ignore case" and the rest were visible noise inside the pills. | Class defined; the flag pills now read `g`, `i`, … visually and announce the full name. | axe clean; screenshot |
| 4b | Accessibility | Zero-length patterns produced "12 matches" with nothing visibly highlighted. | The live region states how many matches are zero-length, and the list labels them `zero-length at N`. | browser test "a zero-length pattern terminates and says so" |
| 5 | Validation | V8's pattern errors carried the raw `Invalid regular expression: /(/: …` wrapper. | Wrapper stripped, the diagnosis kept. | unit test "an invalid pattern returns a readable error" |
| 5b | Validation | Subject length was unbounded. | Refused above 100 000 characters with a message that says why. | unit test "an over-long subject is refused, not attempted" |
| 6 | Edge cases | `$` in a replacement silently means "group 1" — typing `$1,299` replaced group 1 with `,299` behind it. | "Escape $ as literal" button doubles the dollars. | browser test "the literal-dollar button escapes the replacement" |
| 6b | Edge cases | Zero-length matches never advance `lastIndex`, so `/a*/g` on `"bbb"` loops forever. | Explicit advance after an empty match plus a guard counter. | unit test "zero-length patterns advance instead of looping" |
| 7 | Performance | A 500-match list re-rendered per keystroke. | Matching is debounced 160 ms, the list caps at 500 with a "cut off" label, and the subject cap bounds the worst case. | browser probe on the zero-length preset |
| 8 | Code quality | `escapeDollars` was exported and tested but never reachable from the UI; `#match-summary` handlers survived the element's removal. | Button wired; dead handlers deleted. | `grep` for `match-summary` returns nothing |
| 9 | Cross-feature | — | All seven presets re-checked against their own samples after the flag fix; project card and demo link verified. | unit test + 200 status on the demo URL |
| 10 | Final audit | — | Re-ran after the DOM reorder and readout removal. | 42 logic tests incl. 6 presets, browser tests, axe clean at two widths |

Remaining, deliberate: JavaScript cannot interrupt a running regex, so the defence is the
input cap, not a timeout; the pattern library is seven examples, not a catalogue.

### 3.3 Palette Architect

| # | Focus | Finding | Action | Evidence |
| --- | --- | --- | --- | --- |
| 1 | Functional correctness | Rounding hue/saturation/lightness to whole numbers before converting back shifted colours: `#a78bfa` → `#a689fa`. Any scheme built on that base drifted. | Internals keep full precision; `formatHsl`/`hslText` round once, for display. | unit test "hex and hsl round-trip" over five colours |
| 1b | Functional correctness | — | Contrast maths re-checked against the WCAG reference values. | `#ffffff`/`#000000` = 21:1, `#767676` on white = 4.54:1 |
| 2 | UI consistency | Swatch cards had their "Copy hex" buttons at different heights, because a two-line ratio pushed the button down. | Swatch body is a flex column with `margin-top:auto` on the button. | desktop screenshot |
| 2b | UI consistency | HSL read as `225° 82.4% 82.2%`, three decimal places on a small card. | One decimal place. | unit test "the HSL readout rounds once, for display" |
| 3 | Responsive behaviour | On mobile the contrast checker sat above the palette, so the page's own output was below a tool for other colours. | Panels re-ordered for one column (`display:contents` on the wrappers): base → harmony → palette → export → contrast. | order read back from computed styles at 390 px; 0 overflow at 320/390/768/1440 |
| 4 | Accessibility | The colour chip carried its hex as text on its own colour only when that was legible — but the chip was always `aria-hidden`, and the ratio badges were colour-coded. | Every badge carries the word (AAA / AA / AA large / Fail); swatch copy buttons are named `Copy #xxxxxx, swatch 1 of 5`. | axe clean at two widths; browser test on the aria-label |
| 5 | Validation | An unreadable colour left the previous palette on screen with no error. | An inline `role="alert"` appears and the palette is kept (rather than blanked); the field selects itself on blur. | browser test "an unreadable colour is reported and the palette is kept" |
| 5b | Validation | With an invalid text/background pair the sample kept the **last valid** colours next to a "check input" badge. | The sample resets to neutral when either field is unreadable. | code path exercised by the contrast test |
| 6 | Edge cases | Black and white bases, zero-saturation greys, 3-digit hex, `rgb(1 2 3)`, percentage channels, unknown scheme ids. | All handled explicitly; unknown scheme falls back to analogous. | four unit tests |
| 7 | Performance | — | Measured: 10 000 palette builds in 94.5 ms and 10 000 ramps in 69.9 ms (≈9 µs per palette). No change needed. | quoted measurement |
| 8 | Code quality | `formatHsl` was exported and unused; the swatch code rounded inline. | Wired through `hslText`; the readout and the summary share one formatter. | unit test + screenshot |
| 9 | Cross-feature | — | CSS export re-checked for validity after the scheme changes; project card and demo link verified. | browser test on `--palette-1:`; 200 status |
| 10 | Final audit | — | Re-ran after the panel reorder. | 42 logic tests, browser tests, axe clean, no overflow |

Remaining, deliberate: no persistence of the chosen palette between reloads (the tool is
stateless by design); schemes are fixed HSL shapes, not generated by an optimiser.

---

## 4. Cross-feature regression testing

| Check | Command | Result |
| --- | --- | --- |
| Logic + backend + locale unit tests | `npm run test:unit` | **61 pass, 0 fail** (42 tools, 13 contact, 6 locales) |
| Tool browser tests (new) | `npx playwright test tests/tools.spec.js` | **26 pass** |
| Demo accessibility, all fourteen | `npx playwright test -g "demo "` | **28 pass** (14 demos × 2 viewports) |
| Projects page accessibility, eight languages | `npx playwright test -g "projects"` | **16 pass** |
| Layout overflow, new pages | probe: 4 documents × 4 widths | **16/16 no overflow** |
| Projects page, eight languages at 320/390 px | probe | **16/16 no overflow**, `dir=rtl` for Arabic, translated titles present |
| Every project demo link | probe: HTTP GET each card href | **15/15 return 200** |
| Console errors / page errors / failed requests | probe on all four pages | **0** |
| `node --check` on the new modules and tests | loop | clean |

The probe (`test-results/probe-tools.cjs`, git-ignored) reported **75/75** checks before it
was replaced by the permanent `tests/tools.spec.js`; the 26 permanent tests cover the same
behaviours except the screenshots and the raw HTTP status loop.

### Where the defects came from

It is worth noting which checks found what, because it says where to look next time:

- **Unit tests found** the duplicate-flag crash, the replacement ignoring `g`, the HSL
  round-trip drift and the prototype-pollution path in sorting.
- **The browser probe found** the stale-query reset, the cards landing outside the grid,
  and the contrast failures — none of which a pure-function test can see.
- **Screenshots found** the wrapping slashes, the duplicated count, the misaligned buttons
  and the panel ordering.
- **The audit script found** nothing in the new pages that the above had not already
  surfaced; it is the safety net, not the discovery tool.

---

## 5. Remaining defects and limitations

1. **Firefox and Safari untested.** All browser results here are Chromium at 320, 390, 768
   and 1440 px. `:has()` is used once, for flag pill styling, and degrades to a plain
   checked checkbox elsewhere.
2. **`logic.mjs` is an ES module next to the page**, so a demo folder is now two files
   rather than one. It stays self-contained (no imports, no build) but `file://` opening
   will fail on the module import; the demo needs to be served, as the rest of the site does.
3. **No persistence in the tools.** Reloading loses the document, pattern or palette. That
   is a deliberate choice (no storage, nothing to clear) but it is a limitation.
4. **JSON precision** is warned about, not solved. A `"id": 12345678901234567890` round-trip
   through the workbench changes the value; the page says so instead of pretending.
5. **CSV export is restricted to flat rows** and one header row. Nested values produce an
   error message rather than a chosen flattening.
6. **The regex tool cannot stop a slow pattern**, only refuse a large subject. Truly hostile
   input belongs behind a worker with a timeout, which is a build-step change.
7. **Keys, not mouse drag:** the tree supports expand/collapse with the keyboard through
   native `<details>`; there is no drag-to-reorder, and none was intended.
8. **Translations are mine.** The twelve new keys exist in all seven dictionaries and pass
   the parity/placeholder tests, but a native speaker has not reviewed the wording.

---

## 6. Git

| Item | Value |
| --- | --- |
| Branch | `freebuff/08647c81c32b63c6a6971730` |
| New files | `demos/json-workbench/{index.html,logic.mjs}`, `demos/regex-playground/{index.html,logic.mjs}`, `demos/palette-architect/{index.html,logic.mjs}`, `tests/features.test.mjs`, `tests/tools.spec.js`, `FEATURES.md`, `BACKEND_PLAN.md` |
| Modified | `projects.html` (3 cards, counters, empty-state copy), `pages.css` (3 art palettes), `js/locales/*.js` (12 keys each + empty-state copy), `tests/a11y.spec.js` (3 demos added), `README.md` (counts, demo table, structure note) |
| Pushed | No — not requested. |
| Deployed | No — not requested. |

## 7. Recommended next action

1. Run the whole suite in one CI pass (`npm run test:unit && npx playwright test`) — locally
   it is split only because of the five-minute command limit here.
2. Then start Phase 4 work from `BACKEND_PLAN.md`, smallest first: rate limiting on the
   existing contact endpoint (needs a KV counter), followed by the Knowledge Vault with
   D1 and a single-user session.
