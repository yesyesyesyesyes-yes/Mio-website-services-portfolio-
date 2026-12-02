# Mio — portfolio

A five-page front-end portfolio, written by hand in HTML, CSS and JavaScript and
published with GitHub Pages. No build step, no framework, no bundler.

**Live:** https://yesyesyesyesyes-yes.github.io/Mio-website-services-portfolio-/

## What is here

| Page | File | What it covers |
| --- | --- | --- |
| Home | `index.html` | Introduction, two featured projects, what I can help with |
| About | `about.html` | What I am learning, how I work, skills and next steps |
| Projects | `projects.html` | Twelve project concepts with filters, search and a GitHub feed |
| Services | `services.html` | Three kinds of work, the process, and honest answers |
| Contact | `contact.html` | A brief builder that opens a GitHub issue draft |

Twelve project entries are listed. Eleven of them are now **working demos** under
`demos/`, each in its own folder and self-contained (inline CSS and JavaScript,
no build step, no dependencies). Only this portfolio is a published site in the
portfolio sense. Nothing on the site is presented as client work.

## The eleven demos

Each demo is a single `index.html` with its own visual identity, and every one
links back to `projects.html`.

| Demo | Folder | What works |
| --- | --- | --- |
| Bookstore catalogue | `demos/bookstore/` | Search, category filters, book detail dialog, reading list in `localStorage` |
| Café site | `demos/cafe/` | Categorised tab menu, opening hours, fictional address, CSS gallery |
| Music library | `demos/music/` | Search, playlists, play queue, keyboard controls, original tones synthesised with Web Audio |
| Task board | `demos/tasks/` | Create, edit, delete, columns, priority, due dates, filters, progress, local saving |
| Weather dashboard | `demos/weather/` | City search and five-day forecast from the Open-Meteo API, °C/°F, loading and error states |
| Course platform | `demos/courses/` | Catalogue, lesson views, completion tracking and progress saved in the browser |
| Expense tracker | `demos/expenses/` | Add, edit, delete, categories, totals, six-month SVG chart, local saving |
| Recipe collection | `demos/recipes/` | Search, meal filters, recipe detail views, print stylesheet |
| Storefront interface | `demos/store/` | Catalogue, search, filters, sorting, cart drawer with quantity controls and totals |
| School information site | `demos/school/` | Announcements, term events, contact details, downloadable sample `resources/*.txt` |
| Event landing page | `demos/event/` | Schedule, speakers, venue details, registration form with validation and a demo notice |

Notes that keep the demos honest:

- Music never ships recorded audio: every track is a short original pattern
  generated at play time by the Web Audio API.
- Weather reads live data from Open-Meteo and shows a real failure state; it
  never invents a temperature.
- The storefront has a working cart but no checkout: pressing checkout says so.
- The event form validates, then states that nothing was sent.
- The school, café, event and store content is fictional and labelled as such.

## Structure

```
styles.css        design tokens, type scale, layout primitives, footer

Each demo in `demos/` is one self-contained HTML file: inline CSS and script,
no shared assets, so a demo can be opened or moved without the rest of the site.
components.css    header, navigation, buttons, filter bar, stepper, form, repo cards
pages.css         page-specific layout and all twelve project illustrations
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
form validates the fields and opens a prefilled GitHub issue in a new tab; the
visitor still has to submit it there. `js/contact.js` only ever opens an
`https://github.com/.../issues/new` URL, and checks that before using it.

## Data and privacy

- The GitHub section calls the public GitHub API when the section is near the
  viewport. Responses are cached in `sessionStorage` for ten minutes.
- No analytics, no tracking scripts, no cookies, no third-party fonts.
- The contact form sends nothing from this site.

## Accessibility and performance

- Skip link, landmarks, visible focus states, real `<button>` controls.
- Arabic RTL layout, with Latin-only labels isolated so they keep direction.
- `prefers-reduced-motion` disables reveals, parallax and the 3D scene.
- The WebGL hero loads only on a wide, fine-pointer, non-reduced-motion device
  with WebGL available; otherwise the CSS orb stays.
- The star field picks a quality tier from device signals and downgrades itself
  if the first seconds are choppy.

## What has been tested

- All five pages and all eleven demos return 200 on GitHub Pages, and the
  demo links, feature card and translated introduction are present in the
  served HTML.
- Every local `href` and `src` in the five pages and eleven demos resolves to a
  file in the repository (150 references checked, 0 missing).
- 60 functional checks passed against all eleven demos using a DOM-level
  runner (jsdom), covering search and filters, the book detail dialog, the
  course and reading-list storage, adding tasks and expenses, cart quantity and
  total logic, the recipe print button, the event form validation and its demo
  notice, and the weather page's starting state.
- A static check of the Arabic rules: eyebrows use the translated text, footer
  and link labels are marked as text, and only `aria-hidden` arrows are
  mirrored in `rtl.css`.

## Known limitations

- Tested mainly in Chromium (320, 390, 768, 1440 px). Firefox and Safari have
  not been fully checked.
- The RTL rules and the demo layouts could not be measured in a browser in the
  last environment: its headless Chromium crashes on this site's pages (and on
  any native text input), so the RTL rules and the demos were checked at the
  DOM and stylesheet level instead of by looking at rendered screenshots.
- The weather demo's network calls were only tested against a fixture, not
  against the live Open-Meteo service from the demo itself.
- Page metadata (`<title>`, description, Open Graph) stays in English.
- No contact backend; the form depends on GitHub for delivery.
- Frame rate on low-end Android hardware has not been measured.
