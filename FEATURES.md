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
| Logic + backend + locale unit tests | `npm run test:unit` | **83 pass, 0 fail** (42 tools, 19 contact, 16 music, 6 locales) |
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

---

## 6. Music Library expansion (phase 5)

### 6.1 What the library now is

The demo used to play nine original patterns synthesised at play time and
displayed "0:24" next to every one of them. It is now a listening room with two
clearly separated collections:

- **Recorded concertos** — seven works, twenty-one movements, streamed from
  Wikimedia Commons.
- **Studio sketches** — the nine original patterns, kept because they worked,
  labelled "generated live · no audio files" so nobody mistakes them for
  recordings.

Each work is one card: composer, work and catalogue number, performers, year,
total duration, the licence, a link to the source file, a "play work" control,
then its movements as rows. The footer has a file-by-file credit list and a list
of works deliberately left out, linked to an archive.org search rather than to
audio this site pretends to host.

### 6.2 The recordings, and what backs each row

Metadata (licence, duration, source page) was read from the Commons API for each
file. Sizes and `Content-Type: application/ogg` were confirmed with HEAD requests;
the first two answered `200`, `Access-Control-Allow-Origin: *`, `Accept-Ranges: bytes`
before the shared IP hit Wikimedia's rate limit. Playback was then verified for a
real file in Chromium (below).

| Composer | Work | Movements | Licence on the file page | Performers named there |
| --- | --- | --- | --- | --- |
| Tchaikovsky | Piano Concerto No. 1, Op. 23 | 3 (32:25) | CC0 1.0 | Not named |
| Rachmaninoff | Piano Concerto No. 2, Op. 18 | 3 (41:10) | Public domain | Not named |
| Grieg | Piano Concerto, Op. 16 | 3 (29:26) | Public domain | Not named |
| Schumann | Piano Concerto, Op. 54 | 2 files (I; II+III) | CC0 1.0 | Not named |
| Liszt | Piano Concerto No. 1, S. 124 | 4 (16:12) | Public domain | Artur Rubinstein, Dallas Symphony, Antal Doráti, 1947 |
| Mozart | Piano Concerto No. 27, K. 595 | 3 (31:26) | Public domain | Artur Schnabel, London Symphony, Sir John Barbirolli, 1934 |
| Chopin | Piano Concerto No. 2, Op. 21 | 3 (31:13) | CC BY-SA 2.0 | Seattle Philharmonic Orchestra |

Where a performer is not named, the interface says "Performers not stated on the
source page". No performer, date or duration was invented.

Left out on purpose, with the reason recorded in `IDEA_REVIEW.md`:

- **Beethoven 5** — the Commons files are MIDI renders converted to Ogg, not a
  performance.
- **Chopin 1** — the complete Commons set is a string-quartet arrangement.
- **Brahms 1/2, Prokofiev 3, Ravel G, Scriabin, Saint-Saëns 2** — no complete
  recording with a verifiable licence was found on Commons. They are listed in the
  page with plain archive.org search links, labelled as external.

### 6.3 Functionality

- Work → movement hierarchy, with a total duration per work.
- Play/pause, previous/next across the visible list, seek, volume, elapsed and
  duration.
- "Play work" starts movement one and turns into "Pause work".
- Up next lists the following six movements and wraps at the end; each row is
  clickable.
- Search covers composer, work, catalogue number, performers and movement titles.
- Collection filter (all / recorded / sketches) and composer filter.
- Empty state with a clear-search action.
- Audio error state: the file that failed, a link to its Commons page and a retry.
- Keyboard: `/` search, space play/pause, `N`/`P` next/previous, arrows seek.
- Credits panel with a link to every movement's file page.

Playback uses two engines behind one transport: an `Audio` element for
recordings and the original Web Audio scheduler for sketches. The catalogue and
the pure helpers live in `demos/music/logic.mjs`, which the page imports and the
unit tests import, so the tested functions are the shipped ones.

### 6.4 Refinement cycles

Each row is a change made after inspecting the running page or the model, with
the evidence used to accept it. This was not a list written to reach ten.

| # | Found | Change | Evidence |
| --- | --- | --- | --- |
| 1 | Work facts rendered as `18551612`: adjacent text nodes collapse into one flex item | Each fact is its own element, and the labels read "Composed 1855" / "16:12 total" | Desktop and 390 px screenshots inspected before and after |
| 2 | Movement rows kept saying "Play" after the audio promise resolved; "Play work" never became "Pause work" | Transport changes re-sync the rows | Browser test `play work starts … pauses on a second press` |
| 3 | Filter counts were 4.43:1 against the selected background | `--dim` moved from `#7b838a` to `#8a9299` (5.41:1) | axe WCAG 2.2 AA at 390 and 1440 px now passes |
| 4 | Schumann's source is two files, which read as two movements | Movement two is labelled "II. Intermezzo — III. Allegro vivace" and the work note explains the split | Catalogue review against the two Commons files |
| 5 | Every sketch claimed "0:24"; the real length is 11–15 s depending on tempo | Duration derived from bars and BPM; the test asserts it | Unit test `sketch durations come from tempo and bars` |
| 6 | Works without a recording were simply absent | Added an "outside this collection" list of search links, clearly not embedded audio | Unit test over `elsewhereUrl`; browser test counts 8 links |
| 7 | "Play work" did not exist before this pass | Implemented with pause-on-second-press rather than a decorative button | Browser test for both states |
| 8 | "Up next" was a static message | Rebuilt from the filtered list, wraps, and each row plays | Unit tests for `upcoming`; browser test for click-through and wrap |
| 9 | Space could activate a focused button and the page shortcut at once | The page-level shortcut ignores `BUTTON` and `A`, and typing targets | Browser test `space on a focused row button activates it once, not twice` |
| 10 | An audio failure was silent: the bar said "Playing" with no sound | `error` event shows the notice, source link and retry, and the status becomes "Recording unavailable" | Browser test dispatching `error`; real-network run showed no false notice |
| 11 | The full suite exposed a race: a pending `play()` resolving after an `error` set the status back to "Playing" | A `failed` flag gates the play promise and the `playing` handler until the next load | The once-failing test passed 26/26 across two repeats of the file |
| 12 | At 320 px the fixed player is 146 px tall while the page reserved 140 px, so the last line could sit behind it | `--player-h` becomes 170 px below 560 px; measured padding is now 194 px | Overflow 0 at 320/390/768/1440, player heights 146/146/99/69, and a bottom-of-page screenshot at 320 px confirms the footer clears the bar |
| 13 | A read-through of the player after the suite was green found four things: `setTransport` already re-renders, so pause, resume and play each rendered twice; `entryFor` rebuilt the whole catalogue on every queue miss; resuming a paused sketch re-scheduled it from the start on top of the notes the suspended context still had queued; switching sketches suspended the old context, leaving its notes to fire on the next resume | One render per state change; the catalogue is built once at load; resume continues the suspended context and restarts only its end timer; switching closes the context, discarding its scheduled notes | The four changes in `demos/music/index.html`, then `npm run test:unit` (83 pass) and the full `npx playwright test` run (149/149, 7.6 min) |

Two further notes from the same passes, kept because they are decisions rather
than defects:

- The synthesised sketches are not hidden behind a tab; they are a named
  collection, because deleting working behaviour was not an option and mixing
  them silently would have been dishonest.
- The page keeps its own near-black/lime identity instead of the site's violet,
  consistent with the other demos; the site palette was not touched.

### 6.5 Verified playback

A real Chromium run against the live file, not the stub used by the suite:

```
after play: {"status":"Playing","elapsed":"0:00","notice":false}
elapsed later: 0:01 aria: true
after seek to 50%: 2:30 duration: 4:59
after pause: Paused
horizontal overflow at 390: 0
console errors: []
```

Separately, a fresh `Audio` element pointed at the Liszt file reported
`loadedmetadata` with `duration: 299.52` and advanced to `currentTime: 1.16`
while playing. The duration matches the file metadata used in the catalogue.

### 6.6 Music tests

| Suite | Count | What it covers |
| --- | --- | --- |
| `tests/music.test.mjs` | 16 | Catalogue integrity (https Commons URLs, licences, unique ids, durations), time formatting, filtering, performer lines, queue wrap, sketch durations, elsewhere links |
| `tests/music.spec.js` | 14 | Rendering counts, licence/performer facts, composer filter, search and empty state, transport wiring to the right URL, pause/resume, error notice, next/previous, play-work, queue, sketch engine, keyboard (including a focused button), credits |
| `tests/a11y.spec.js` (`-g music`) | 2 | axe WCAG 2.2 AA at 390 and 1440 px |

The browser suite replaces `HTMLAudioElement` with a stub so it never depends on
Wikimedia being reachable; real decoding is the separate run recorded above.
The whole suite on the final code ran 149/149 in one pass (7.6 min, exit 0).

### 6.7 Limits worth stating

- **Ogg Vorbis.** Every recording is Ogg. Chromium plays it; Safari's support is
  version-dependent and was not tested here. No second format exists because that
  would mean re-encoding and re-hosting someone else's file.
- **Performer gaps.** Four works do not name their performers on Commons. The page
  says so; it cannot fix the source.
- **Network dependence.** Nothing is bundled. A file that Commons refuses to serve
  produces the error state, not silence.
- **Wikimedia rate limits.** The verification machine's shared IP was throttled
  after a handful of HEAD requests; a real visitor is not affected, but automated
  checks from shared hosts can be.
- **Chopin licence.** CC BY-SA 2.0 requires attribution and share-alike for
  adaptations. This page streams the file unchanged and credits it; it does not
  relicense or modify it.

---

## 7. Contact rate limiting (phase 7, smallest useful slice)

`/api/contact` now has an optional fixed-window counter in the
`CONTACT_RATE_LIMIT` KV namespace: five accepted briefs per hashed client IP per
ten minutes, `429` with `Retry-After` beyond that.

- The key is `contact:<window>:<sha256(window:ip)[0..12]>` — the store never holds
  a raw address, and keys expire with the window.
- Only accepted briefs count. Malformed or invalid payloads are refused before the
  counter is read, so a visitor's typo does not cost them a slot and an attacker
  cannot exhaust an allowance with junk.
- **No binding, no limit.** If `CONTACT_RATE_LIMIT` is absent the endpoint behaves
  exactly as before. Failing closed would break a Pages project that has not been
  given a namespace yet; the WAF rule in `BACKEND.md` remains the alternative.
- KV is eventually consistent, so simultaneous requests can slightly exceed the
  limit. It is a speed bump, not an exact quota, and it is documented as such.

Seven new unit tests cover: the sixth request blocked with `Retry-After`, one
client's limit not blocking another, the window rolling over after ten minutes,
no binding meaning no false block, refused payloads not consuming the allowance,
and the stored key not containing the address. `tests/contact.test.mjs` now has
19 tests.
