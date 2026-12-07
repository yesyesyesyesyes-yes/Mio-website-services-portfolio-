# Mio — portfolio

A five-page front-end portfolio, written by hand in HTML, CSS and JavaScript and
published with GitHub Pages. No build step, no framework, no bundler.

**Live:** https://yesyesyesyesyes-yes.github.io/Mio-website-services-portfolio-/

## What is here

| Page | File | What it covers |
| --- | --- | --- |
| Home | `index.html` | Introduction, two featured projects, what I can help with |
| About | `about.html` | What I am learning, how I work, skills and next steps |
| Projects | `projects.html` | Fifteen project concepts with filters, search and a GitHub feed |
| Services | `services.html` | Three kinds of work, the process, and honest answers |
| Contact | `contact.html` | A brief builder that sends email, with a GitHub issue draft as fallback |

Fifteen project entries are listed. Fourteen of them are now **working demos** under
`demos/`, each in its own folder and self-contained (inline CSS and JavaScript,
no build step, no dependencies). Only this portfolio is a published site in the
portfolio sense. Nothing on the site is presented as client work.

## The fourteen demos

Each demo has its own visual identity and links back to `projects.html`. Ten are
a single `index.html`; the three developer tools and the music library also ship
a sibling `logic.mjs` that holds the pure functions, so the same code the page
runs is the code the unit tests import.

| Demo | Folder | What works |
| --- | --- | --- |
| Bookstore catalogue | `demos/bookstore/` | Search, category filters, book detail dialog, reading list in `localStorage` |
| Café site | `demos/cafe/` | Categorised tab menu, opening hours, fictional address, CSS gallery |
| Music library | `demos/music/` | Seven piano concertos streamed from Wikimedia Commons by work and movement, plus the original synthesised sketches; search, composer filter, queue, transport and per-file credits |
| Task board | `demos/tasks/` | Create, edit, delete, columns, priority, due dates, filters, progress, local saving |
| Weather dashboard | `demos/weather/` | City search and five-day forecast from the Open-Meteo API, °C/°F, loading and error states |
| Course platform | `demos/courses/` | Catalogue, lesson views, completion tracking and progress saved in the browser |
| Expense tracker | `demos/expenses/` | Add, edit, delete, categories, totals, six-month SVG chart, local saving |
| Recipe collection | `demos/recipes/` | Search, meal filters, recipe detail views, print stylesheet |
| Storefront interface | `demos/store/` | Catalogue, search, filters, sorting, cart drawer with quantity controls and totals |
| School information site | `demos/school/` | Announcements, term events, contact details, downloadable sample `resources/*.txt` |
| Event landing page | `demos/event/` | Schedule, speakers, venue details, registration form with validation and a demo notice |
| JSON workbench | `demos/json-workbench/` | Validate with line/column errors, format, minify, sort keys, collapsible tree, path query, statistics, CSV export |
| Regex playground | `demos/regex-playground/` | Live match highlighting, capture groups with offsets, replacement preview, a seven-pattern library, subject and match caps |
| Palette architect | `demos/palette-architect/` | Six HSL harmony schemes, WCAG contrast per swatch, shade ramp, text/background checker, CSS variable export |

Notes that keep the demos honest:

- Music streams recorded concertos from Wikimedia Commons, with the licence and
  source page shown per work. Where the source page does not name a performer,
  the entry says "performers not stated" instead of guessing. The nine studio
  sketches are still generated at play time by the Web Audio API and are grouped
  separately, labelled as such.
- Weather reads live data from Open-Meteo and shows a real failure state; it
  never invents a temperature.
- The storefront has a working cart but no checkout: pressing checkout says so.
- The event form validates, then states that nothing was sent.
- The school, café, event and store content is fictional and labelled as such.

## Structure

```
styles.css        design tokens, type scale, layout primitives, footer

Each demo in `demos/` is self-contained: inline CSS and script, no shared
assets, so a demo can be opened or moved without the rest of the site. The
three tool demos and the music library add one local `logic.mjs` next to their
`index.html`; it is a plain ES module with no imports, not a build step.
components.css    header, navigation, buttons, filter bar, stepper, form, repo cards
pages.css         page-specific layout and all fifteen project illustrations
animations.css    cosmos layers, reveals, transitions, pointer effects
rtl.css           right-to-left corrections (active only for Arabic)
responsive.css    three breakpoints, loaded last
sitemap.xml       the five canonical URLs, for search engines
js/main.js        entry point; loads one page module per page
js/i18n.js        language selection, dictionary loading, text swapping
js/locales/*.js   ru, ja, es, ar, fr, de, fil
js/navigation.js  mobile menu, current page, page transitions
js/animations.js  IntersectionObserver reveals, scroll parallax
js/interactions.js disclosures, back-to-top, cursor ring, tilt
js/cosmos.js      procedural star field with quality tiers
js/hero3d.js      optional WebGL hero, CSS orb fallback
js/projects.js    filter, search, empty state
js/github.js      public repository feed with caching and failure states
js/services.js    process tabs
js/contact.js     validation, issue-draft composition
```

Demo pages do not use this stylesheet order; each one carries its own CSS.

Load order for stylesheets matters: `styles.css` → `components.css` →
`pages.css` → `animations.css` → `rtl.css` → `responsive.css`.

## Run it locally

Any static server works; there is nothing to install.

```sh
python3 -m http.server 3000
# then open http://localhost:3000
```

Opening the files with `file://` will not work for the ES modules.

## Languages

English is the default and lives in the HTML, so the site is readable without
JavaScript. The other seven languages are modules in `js/locales/` and are
fetched only when selected. A choice is stored in `localStorage` and Arabic
switches the document to `dir="rtl"`.

Translated: navigation, headings, body copy, project descriptions, service
scopes, form labels and messages, and the status lines the scripts write.
Not translated: `<title>` and meta descriptions, and repository descriptions
returned by the GitHub API (the owner writes those).

## Contact

No email address, phone number or private account is published. The contact
form validates the fields and posts the brief to `/api/contact`, a Cloudflare
Pages Function that sends it with Resend and applies an optional KV-backed rate
limit of five accepted briefs per client per ten minutes (see `BACKEND.md` for
the environment variables and the KV binding).

When that endpoint is unavailable — it does not exist on GitHub Pages, the keys
are missing, or the provider fails — the form opens a prefilled GitHub issue
draft instead, so a brief is never silently lost. `js/contact.js` only ever
opens an `https://github.com/.../issues/new` URL, and checks the host before
using it.

## Data and privacy

- The GitHub section calls the public GitHub API when the section is near the
  viewport. Responses are cached in `sessionStorage` for ten minutes.
- No analytics, no tracking scripts, no cookies, no third-party fonts.
- The contact form posts the brief you typed to this site's own `/api/contact`
  endpoint, which forwards it by email. Nothing is stored in the browser, and
  no provider key is ever sent to the page.

## Accessibility and performance

- Skip link, landmarks, visible focus states, real `<button>` controls.
- Arabic RTL layout, with Latin-only labels isolated so they keep direction.
- `prefers-reduced-motion` disables reveals, parallax and the 3D scene.
- The WebGL hero loads only on a wide, fine-pointer, non-reduced-motion device
  with WebGL available; otherwise the CSS orb stays.
- The star field picks a quality tier from device signals and downgrades itself
  if the first seconds are choppy.

## What has been tested

- All five pages and all fourteen demos return 200 on GitHub Pages, and the
  demo links, feature card and translated introduction are present in the
  served HTML.
- Every local `href` and `src` in the five pages and fourteen demos resolves to a
  file in the repository (150 references checked, 0 missing).
- 83 unit tests pass (`npm run test:unit`): the three developer tools, the
  contact Function (19, including the rate-limit counter with a fake KV), the
  music catalogue and helpers (16), and translation parity.
- Playwright tests cover the five pages in eight languages, the fourteen demos,
  the three developer tools and the music player; the suite has 149 tests, and
  the last full run passed **149 of 149** (7.6 min, exit 0) after the music and
  rate-limit work was final. An earlier run passed 147 of 148: the failure was a
  real race in the new audio error state (a late `playing` event could overwrite
  the error). After that fix the music file passed 26/26 over two repeats, then
  14/14 with the focused-button keyboard case added.
- One live Wikimedia Commons recording was played in Chromium: metadata loaded,
  playback advanced, seeking to 50% landed at 2:30 of 4:59, pause worked, no
  console errors, and the page had no horizontal overflow at 390 px.
- The earlier DOM-level jsdom pass over the original eleven demos (60 checks) is
  described in `AUDIT_REPORT.md`; it predates the tools and the music rewrite.
- A static check of the Arabic rules: eyebrows use the translated text, footer
  and link labels are marked as text, and only `aria-hidden` arrows are
  mirrored in `rtl.css`.

## Known limitations

- Tested mainly in Chromium (320, 390, 768, 1440 px). Firefox and Safari have
  not been fully checked.
- The Playwright/axe suite has since been run against the rendered pages and
  all fourteen demos; see `AUDIT_REPORT.md` and `FEATURES.md` for the results
  and for the checks that are still blocked.
- The weather demo's network calls were only tested against a fixture, not
  against the live Open-Meteo service from the demo itself.
- The Music Library's recordings are Ogg Vorbis. Chromium plays them and one
  live file was played, seeked and paused in a Chromium run; Safari's Ogg support
  is version-dependent and was not tested. Four of the seven works do not name
  their performers on Wikimedia Commons, and the page says so.
- The contact rate limit needs a `CONTACT_RATE_LIMIT` KV binding; without it the
  endpoint validates and sends exactly as before. The WAF rule in `BACKEND.md` is
  the alternative that does not depend on application code.
- Page metadata (`<title>`, description, Open Graph) stays in English.
- Real email delivery needs the Cloudflare Pages project and Resend keys from
  `BACKEND.md`; until they are set, `/api/contact` answers 503 and the form
  falls back to the GitHub issue draft.
- Frame rate on low-end Android hardware has not been measured.
