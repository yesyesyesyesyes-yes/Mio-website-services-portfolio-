# Idea review — what to build, what to refuse

This document records the decision process behind this round of work. It is not a
feature wish list. Each proposal was argued for and against, and most of them
were rejected or deferred.

The starting point was the repository as it actually is, not as the previous
reports describe it: a five-page static site, fifteen project cards, fifteen
demos, a Cloudflare Pages Function for the contact form, seven translation
dictionaries, and a Playwright + `node:test` suite. The three developer tools and
their reports were already committed. The Music Library played nine synthesised
patterns and no recorded audio. `/api/contact` had validation, a body cap and a
honeypot, but no rate limit.

## 1. Reviewers

Seven perspectives reviewed the same proposals. They were asked to disagree.

| Reviewer | What they optimise for |
| --- | --- |
| Visual designer | Identity, hierarchy, typography, whether a screen looks composed |
| Senior frontend engineer | Feasibility in a no-build static site, maintainability, testability |
| UX researcher | Discoverability, error recovery, keyboard and screen-reader paths |
| Product strategist | Whether the work says something about the developer, not just the site |
| QA engineer | States, edge cases, regressions, what the tests can actually prove |
| Security engineer | Input, isolation, third parties, secrets, abuse |
| Music curator | Repertoire, metadata accuracy, whether the listening experience is real |

## 2. The candidates

Twenty-four candidates were on the table. The table is the short version of the
debate; the arguments that changed decisions follow in section 3.

| # | Candidate | Verdict | Reason |
| --- | --- | --- | --- |
| 1 | Code Playground | **Deferred** | Valuable, but sandbox isolation in a no-build static page means an iframe plus a policy decision. Not something to fake. |
| 2 | REST API Tester | **Rejected** | Needs a proxy or the browser CORS lottery; a tester that fails on most real APIs is a demo of failure. |
| 3 | JSON Workbench | **Shipped earlier** | Already present with tests; no duplicate built. |
| 4 | CSS Visual Laboratory | **Deferred** | Overlaps Palette Architect; a second colour tool would be quantity, not range. |
| 5 | Regex Playground | **Shipped earlier** | Already present; the match/replace engine is unit-tested. |
| 6 | Markdown Studio | **Deferred** | A parser worth shipping is a dependency; a hand-written subset looks like a markdown demo with holes. |
| 7 | Focus Workspace | **Deferred** | Useful to one person, says little about engineering. Also needs persistence to be honest. |
| 8 | Knowledge Vault | **Deferred** | Needs D1, auth and a session model; that is a backend programme, not a demo. |
| 9 | Project Board | **Rejected** | The task board already exists. |
| 10 | Habit Tracker | **Deferred** | Same objection as Focus Workspace; also overlaps the task board. |
| 11 | File Inspector | **Deferred** | Client-side parsing is real work, but the value is mostly in libraries. |
| 12 | Personal Command Center | **Rejected** | A dashboard of invented data. The brief forbids placeholders. |
| 13 | Audio Visualizer | **Merged** | Folded into the music library as the player's level meter; a separate page would be a gadget. |
| 14 | Typography Studio | **Deferred** | Interesting; needs curated webfonts, which means either licensing work or system-font limits. |
| 15 | Palette Architect | **Shipped earlier** | Already present. |
| 16 | Pixel Art Studio | **Deferred** | Fun, but a canvas toy is a different portfolio claim than a tool with testable logic. |
| 17 | Data Visualization Lab | **Deferred** | Would be chart-library work or a large hand-rolled scale system. |
| 18 | Mind Map Builder | **Deferred** | High interaction cost, low engineering signal. |
| 19 | Virtual Terminal | **Rejected as hosted** | A plausible fake shell is exactly the placeholder the brief prohibits; a real one is a security boundary this project cannot test. |
| 20 | Collaborative Whiteboard | **Deferred** | Needs realtime backend, presence and conflict handling. |
| 21 | Website Monitor | **Deferred with a design** | Server-side fetching is SSRF territory; needs an allowlist, a queue and a budget. Designed in `BACKEND_PLAN.md`, not built. |
| 22 | Authentication Lab | **Rejected** | A login that only flips front-end state would be fake auth. |
| 23 | Database Explorer | **Deferred** | Cannot expose a live database safely from a portfolio demo. |
| 24 | Web Performance Lab | **Deferred** | Meaningful numbers need a real target and a controlled environment. |
| — | Music Library expansion | **Selected** | Real recordings, licensing work, player states and metadata: the strongest combination of visible value and verifiable engineering. |
| — | Contact rate limiting | **Selected** | The highest remaining backend risk, small enough to implement and test properly. |
| — | Design refinement | **Selected** | A visual pass over what exists, not a new visual direction. |

## 3. The arguments that changed things

### 3.1 The playground fight (visual designer vs frontend engineer vs security)

The designer wanted a Code Playground: three panes, live preview, the most
impressive screen in the portfolio. The engineer agreed it would look strong and
then pointed at the constraint — no build step, no bundler, no server. The
security reviewer refused `document.write` and refused same-origin `eval`, which
left a sandboxed iframe with a generated document and a restricted policy. That
is achievable, but the failure modes (a student pasting a fetch to their own
API, an infinite loop taking the tab with it) need a worker or an iframe plus a
timeout, and none of that can be verified in this environment to the standard the
rest of the site is held to.

**Decision:** deferred, with the security requirements written down rather than a
half-sandbox shipped. The developer-tool slot is already covered by three tools
whose logic is testable.

### 3.2 The music curator versus everyone else

The curator came with the full wish list: Chopin 1 and 2, Liszt 1 and 2,
Tchaikovsky 1, Rachmaninoff 2 and 3, Grieg, Schumann, Saint-Saëns 2, both Brahms,
Beethoven 5, Mozart 20 and 21, Scriabin, Prokofiev 3, Ravel.

The engineer's answer was the constraint that decided the feature: a composition
being public domain says nothing about a recording. The only defensible source
here is a file whose own page states a licence. Wikimedia Commons provides that,
per file, and its API returns the licence, duration and source. So the collection
is the intersection of the wish list and what Commons actually hosts under an
acceptable licence.

The curator pushed back on quality: several Commons files are transfers of old
records with no performer named. The product reviewer argued that a listening room
which cannot say who is playing is weaker than a shorter, fully credited one. The
compromise is visible in the data: performances with names (Rubinstein/Doráti
1947, Schnabel/Barbirolli 1934) sit next to Musopen files whose performer the page
does not state, and each of those says so in the interface rather than inventing
a credit.

Two candidates were rejected outright during this argument:

- **Beethoven 5** — the Commons files are MIDI renders converted to Ogg
  (`credit` says so). They are technically free, but they are not a performance.
  Including them would have made the collection look bigger and less honest.
- **Chopin 1** — the only complete Commons set is a string-quartet arrangement,
  which is a different work in practice. The piano-and-orchestra concerto is
  linked out instead.

**Decision:** seven works, twenty-one movements, every licence read from the file
page, gaps stated in the UI.

### 3.3 Does the music page keep its identity? (designer vs product)

The brief protects the site's dark violet/navy identity. The music demo has always
had its own near-black and lime identity, like every other demo. The designer
wanted to move it closer to the site's violet. The product reviewer objected:
demos having distinct identities is part of the portfolio's argument, and
recolouring working pages to match a template would erase that.

**Decision:** the page keeps its palette and gains the site's typographic
discipline — a clear hierarchy, 44px targets, one accent per state, and a single
card treatment for a work. The site palette is untouched.

### 3.4 Is a rate limiter worth the complexity? (security vs engineer vs QA)

The security reviewer wanted a limiter before anything else. The engineer pointed
out that Pages Functions have no counter without a binding, and that adding KV
means a deployment step the owner has not done. QA asked the question that
settled it: what can be tested here? A KV-backed fixed-window counter can be
tested with a fake KV, including window rollover, per-IP separation and "no
binding, no false block". A WAF rule cannot be tested from this repository at all.

**Decision:** implement the KV counter as an optional binding, document the WAF
rule as the alternative, and test the counter. When the binding is absent the
endpoint behaves exactly as before rather than failing closed on a site that has
no KV namespace yet.

The security reviewer's other point was accepted too: only *accepted* briefs
count. A malformed payload is refused before the counter is touched, so an
attacker cannot exhaust someone else's allowance through invalid requests — and a
legitimate visitor is not punished for a typo.

### 3.5 Does the music page need a queue? (QA vs UX)

The UX reviewer wanted "up next" because a queue is what makes a listening room
feel like a library rather than a list. QA objected that a queue adds state to
test: what happens after the last item, what happens when the filter changes
mid-playback, what happens when the queue item is filtered out.

The rule in the existing demo was that every visible control must do something.
The compromise: the queue is a view of the current filtered list, it wraps at the
end, it is rebuilt when the filter changes, and it is covered by tests for the
wrap and the click-through. No separate mutable queue was added.

**Decision:** shipped, with the wrap behaviour tested rather than assumed.

### 3.6 Should the existing synthesised sketches be removed? (engineer vs curator)

The curator saw the nine original patterns as noise next to real concertos. The
engineer saw them as working functionality with keyboard tests, and the brief says
not to remove working behaviour. The product reviewer suggested the version that
shipped: two named collections. "Recorded concertos" and "Studio sketches" are
separate filters, and the page says which is a recording and which is generated.

**Decision:** both kept, clearly labelled. The distinction is now part of the
page's honesty rather than a hidden quirk.

## 4. Final selection, in priority order

1. **Fix what is broken before adding anything.** The current baseline was
   re-run first; the defects fixed this round are in `FEATURES.md`.
2. **Music Library expansion.** Seven concertos, real streaming audio, work and
   movement structure, search, composer filter, queue, transport, error state,
   per-file credits.
3. **Contact rate limiting.** Optional KV counter, 429 with `Retry-After`,
   tests for the counter itself.
4. **Documentation and repository quality.** `IDEA_REVIEW.md`, `FEATURES.md`,
   `BACKEND.md`, `README.md` brought back in line with the code.
5. **Deferred, designed but not built:** persistence with D1 and a real session,
   Knowledge Vault, Website Monitor, Collaborative Whiteboard.

## 5. Specification of the selected music feature

**Functionality.** Work → movement hierarchy; play/pause; previous/next across
the visible list; seek; volume; elapsed and duration; play whole work; up-next
with wrap; search across composer, work, catalogue number, performers and
movement titles; composer filter; collection filter; empty state with a clear
action; error state with a source link and retry; per-file credits; external
search links for works deliberately left out.

**Visual direction.** Near-black surfaces, one lime accent for playback, a warm
amber eyebrow for the composer. Works are cards; movements are rows with a
right-aligned duration and a circular play control. No album-art placeholders: the
typography carries the hierarchy.

**Technical.** `demos/music/logic.mjs` holds the catalogue and pure helpers;
`index.html` holds the DOM and the two playback engines (an `Audio` element for
recordings, Web Audio for sketches). No dependencies, no build step. The page is
still a two-file demo, like the three developer tools.

**Backend.** None. Audio is streamed from `upload.wikimedia.org`, which sends
`Access-Control-Allow-Origin: *` and supports range requests. Nothing is
downloaded, proxied or rehosted.

**Security.** Fixed catalogue, no user HTML in the DOM, all external links
`rel="noopener"`, no storage, no third-party scripts, no credentials.

**Accessibility.** Native buttons and inputs, labelled transport, `aria-pressed`
on the play toggle, a live status region, visible focus, keyboard shortcuts that
do not fire while typing or while a button is focused, axe-clean at 390 and
1440 px.

**Responsive.** 320, 390, tablet and wide. The player is fixed and wraps; the
sidebar becomes a filter row; durations drop before titles on narrow screens.
Measured horizontal overflow at 390 px: 0.

**Complexity.** Medium: two playback engines behind one transport, and 21 remote
files whose metadata is only known after load.

**Testing.** 16 unit tests over the catalogue and helpers, 13 browser tests over
rendering, filtering, search, transport wiring, error handling, credits and
keyboard, 2 axe scans. Real decoding and playback were checked separately against
the live Commons file and are reported in `FEATURES.md`.

**Why this over the alternatives.** It is the only candidate that combines a
visible improvement with verification the repository can actually perform:
licences are checkable per file, durations come from metadata, playback can be
measured, and the logic is unit-testable without a browser. A Code Playground or
a Database Explorer would have looked more impressive and proved less.

## 6. Open decisions for the owner

1. **Auth model** for any persistent feature: single-owner session or open
   sign-up. This blocks Knowledge Vault, Project Board and cross-device demos.
2. **Whether to add a KV namespace** to the Pages project. Until then the limit
   is inert and only the WAF rule protects the inbox.
3. **Repertoire gaps.** Brahms, Prokofiev, Ravel, Scriabin and Chopin 1 are
   linked out. If the owner has licensed recordings, they can be added to the
   catalogue with the same fields.
4. **Safari and Firefox.** The recordings are Ogg Vorbis. Chromium plays them;
   Safari's support is version-dependent. A second source format would need a
   licensing and hosting decision, so it is documented rather than patched with a
   converter.
