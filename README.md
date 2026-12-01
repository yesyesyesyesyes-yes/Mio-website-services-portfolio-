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

Twelve project entries are listed as **concepts** with a written plan. Only this
portfolio is published. Nothing on the site is presented as client work.

## Structure

```
styles.css        design tokens, type scale, layout primitives, footer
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

## Known limitations

- Tested mainly in Chromium (320, 390, 768, 1440 px). Firefox and Safari have
  not been fully checked.
- Page metadata (`<title>`, description, Open Graph) stays in English.
- No contact backend; the form depends on GitHub for delivery.
- Frame rate on low-end Android hardware has not been measured.
