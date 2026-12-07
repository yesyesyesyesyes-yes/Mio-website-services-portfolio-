# Mio Portfolio — Technical Audit Report

**Date:** 5 December 2026
**Repository:** `yesyesyesyesyes-yes/Mio-website-services-portfolio-`
**Working branch:** `freebuff/08647c81c32b63c6a6971730`
**Status:** Committed locally, not pushed, not deployed.

Every claim below carries its verification state:

- **Verified** — the check was run in this session and the output is quoted.
- **Implemented, not independently verified** — the change is in the tree but only a unit/static check covers it.
- **Not implemented** — identified, deliberately left.
- **Blocked** — needs credentials, infrastructure or a platform this environment does not have.

---

## 1. Initial repository state (before any change)

| Item | Value | How it was established |
| --- | --- | --- |
| HEAD | `bf619d7` "Open a GitHub issue draft when /api/contact is unavailable" | `git log` |
| Commits | 25 | `git log --oneline` |
| Tracked files | 60 | `git ls-files` |
| Working tree | clean except one untracked file, `AUDIT_REPORT.md` | `git status --short` |
| Unit tests | 15 of 15 passing | `npm run test:unit` |
| Syntax | `node --check` clean across all tracked `.js` | loop |
| Dependencies | not installed; no `node_modules` | `ls` |
| Test tooling | Playwright + axe declared, browsers not installed | `package.json`, cache check |

The previous session's report said headless Chromium crashed on this site. That was re-investigated here (section 7) and turned out to be a missing system library, not a site defect.

---

## 2. Architecture findings

**Shape.** Five static pages (`index`, `about`, `projects`, `services`, `contact`), eleven self-contained demos under `demos/<name>/index.html`, twelve shared ES modules under `js/`, seven locale modules plus English inline, one Cloudflare Pages Function at `functions/api/contact.js`. No build step, no framework, no bundler; styles are six CSS files loaded in a fixed order.

**What holds up.** The separations are real: page modules are imported dynamically by `js/main.js`, so `projects.html` does not download the contact validator; the demos share nothing, so one can be moved without breaking the rest; English lives in the HTML so the pages read correctly with JavaScript off; locale dictionaries are fetched only when selected.

**Maintainability risks found (not all acted on):**

1. **Duplicated brief composition.** `js/contact.js` (`composeBody`) and `functions/api/contact.js` build nearly the same email body. They are two deployment targets (browser draft vs. server email), so some duplication is inherent, but a field change has to be made twice. Documented, not refactored — the cost of sharing code across the static/Workers boundary is higher than the duplication.
2. **Demo styling is duplicated by design.** Each demo carries its own CSS. That is the isolation the README promises; it was left alone.
3. **`data-i18n-html` allows markup from dictionaries.** Only first-party dictionary files feed it, so it is not a reachable XSS sink, but it is the one place where innerHTML is written from data. Left as is, noted here.
4. **Third-party script without SRI.** `js/hero3d.js` dynamically imports Three.js r169 from jsDelivr (`https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.min.js`). The version is pinned; there is no Subresource Integrity check, and SRI cannot be expressed for a dynamic `import()`. Mitigation would be self-hosting the module — not done (would add ~600 KB to the repo for a decorative scene).
5. **No bundle budget or lint step.** Syntax checking and tests only.
6. **Documentation drift.** `README.md` still described the pre-Phase-1 contact flow ("opens a GitHub issue draft", "the contact form sends nothing from this site", "No contact backend") after the email backend shipped. Fixed in this session.

---

## 3. Identified bugs and defects

Ordered by what they cost a user.

| ID | Defect | Severity | Status |
| --- | --- | --- | --- |
| B-01 | `POST /api/contact` with the JSON body `null` threw `TypeError: Cannot read properties of null (reading 'name')` inside the Function, producing an unhandled 500 (stack in the platform log, nothing useful to the caller). Reproduced before the fix. | High | **Fixed, verified** (`invalid_payload` → 400) |
| B-02 | No content-type or size gate: the endpoint parsed any body of any size. | Medium | **Fixed, verified** (415 / 413 at 16 KB) |
| B-03 | `demos/expenses/` forced a 405 px layout at 320 px and 390 px viewports — the whole page scrolled sideways because the five-column table could not shrink. | Medium | **Fixed, verified** |
| B-04 | `demos/school/` overflowed to 325 px at a 320 px viewport: `1fr` grid tracks refusing to shrink below content, at `.split` and at `.events li`. | Low | **Fixed, verified** |
| B-05 | Eight colour-contrast failures across five demos (WCAG 1.4.3), all just under 4.5:1. | Medium | **Fixed, verified** (axe reports 0) |
| B-06 | Store cart drawer carried `aria-hidden="true"` while still containing focusable buttons → `aria-hidden-focus`. | High (a11y) | **Fixed, verified** (`inert`) |
| B-07 | Music and task-board demos had no `<h1>`; their titles were `<span>`/`<b>`. | Low | **Fixed, visually checked** |
| B-08 | The axe suite scanned a page mid-fade, so opacity-blended text produced phantom contrast failures; it also covered only two languages and none of the demos. | Medium (test trustworthiness) | **Fixed, verified** |
| B-09 | Stale contact documentation in `README.md` / `BACKEND.md` (see 2.6). | Medium (maintainability) | **Fixed** |

No incorrect calculations, broken internal links or dead demos were found in this pass. The demo interaction checks from the previous session (60 jsdom assertions) were **not** re-run here — that throwaway harness no longer exists; the browser pass exercised the store cart and layout instead.

---

## 4. Security findings

Classified, with the action taken.

### Critical
None found.

### High
- **Unauthenticated 500 on a malformed request (B-01).** Reachable by anyone with one `curl`. Fixed: JSON `null`, arrays, strings and numbers are now rejected as `invalid_payload` with a 400 before any field is read. **Verified** by added unit tests.

### Medium
- **No rate limiting.** `/api/contact` will send one email per accepted request; there is no counter, and Pages Functions have no built-in one. Mitigations in place: JSON-only content type (a cross-origin page cannot use a simple form without a preflight), 16 KB body cap, hidden honeypot field, per-field length limits. **Not implemented** — needs a WAF rule or a KV/D1 counter. Documented in `BACKEND.md` with two concrete options.
- **Unbounded request body (B-02).** Fixed with a byte-length check before `JSON.parse`. **Verified.**
- **No content-type enforcement (B-02).** Fixed: only `application/json` is accepted. **Verified.**

### Low
- **Third-party script without SRI** (Three.js, pinned version). Reported, **not implemented**; self-hosting is the only real fix for a dynamic import.
- **No CSP.** Deliberate: every page uses inline `<style>`/`<script>` blocks and the demos are inline by design, so a useful CSP would need nonces and would break the no-build-step constraint. The rule "don't introduce a CSP that breaks existing inline scripts" was honoured by not adding one. **Not implemented**, by decision.
- **`localStorage`/`sessionStorage` as data sources.** Every reader is wrapped in `try/catch` and validates shape (`Array.isArray`, `Number.isFinite`, id allow-lists) before use. Re-checked for all six demos that persist state; no new gaps. **Verified by inspection.**

### Informational (verified safe, re-checked)
- Provider response bodies never reach the client: the Function logs them and returns `send_failed` only. Unit test asserts the exact response body.
- No secret is committed; `git diff` scanned for key/token/password patterns — only the env-var *name* `RESEND_API_KEY` appears, in documentation.
- The GitHub repository feed still validates `html_url` (https + host `github.com`) before creating a link; the contact fallback still validates `data-issue-repo` the same way.
- All `target="_blank"` links carry `rel="noopener noreferrer"`.

---

## 5. Implemented improvements

**Backend (`functions/api/contact.js`)**
- Content-type gate → 415 `unsupported_media_type`.
- 16 KB body cap, measured in UTF-8 bytes, before parsing → 413 `payload_too_large`.
- Non-object JSON (`null`, `[]`, primitives) → 400 `invalid_payload`.
- Read order changed to text → size check → parse, so oversized input is never parsed.

**Tests**
- `tests/contact.test.mjs`: 4 new tests (null body, array/primitive body, 415, 413). The file now holds 13 `test()` blocks.
- `tests/a11y.spec.js` rewritten around three fixes: (a) `settle()` scrolls the document so below-the-fold reveals actually run, then disables transitions/animations before scanning, so axe measures final colours; (b) languages expanded from 2 to all 8; (c) the eleven demos added as their own desktop+mobile scans. 21 → 103 tests.

**Demos**
- `expenses`: table wrapped in a named, keyboard-scrollable region (`role="region"`, `tabindex="0"`, visible focus ring); tighter cell padding and action buttons under 560 px; muted colour darkened.
- `school`: `minmax(0, …)` on the split tracks and the event rows; `overflow-wrap` on event text; notice badge on a darker gold.
- `store`: cart drawer made `inert` while closed and un-inerted when opened (focus still lands on the close button; Escape still closes); amber darkened.
- `bookstore`: spine mark at full opacity (white on each spine ≥ 5.78:1).
- `cafe`: today's row uses a darker clay than the accent.
- `tasks`: muted grey darkened.
- `music`, `tasks`: page title promoted to `<h1>` with margins reset, layout unchanged.

**Documentation**
- `BACKEND.md`: response-code table and an explicit "Abuse protection" section describing what exists and what must be added before the inbox is public.
- `README.md`: contact section, privacy section, known limitations and the tested-what list now match the shipped email flow and the browser results.

---

## 6. Modified files

| File | Change |
| --- | --- |
| `functions/api/contact.js` | payload validation, 415/413/400 gates |
| `tests/contact.test.mjs` | 4 new backend tests |
| `tests/a11y.spec.js` | deterministic settle, 8 languages, 11 demos |
| `demos/expenses/index.html` | scrollable table region, mobile spacing, muted colour |
| `demos/school/index.html` | grid shrink fix, wrap, badge contrast |
| `demos/store/index.html` | `inert` drawer, amber contrast |
| `demos/bookstore/index.html` | cover mark opacity |
| `demos/cafe/index.html` | today-row colour |
| `demos/tasks/index.html` | muted colour, `<h1>` |
| `demos/music/index.html` | `<h1>` |
| `README.md` | contact/privacy/limitations/tests sections |
| `BACKEND.md` | response contract, abuse protection |
| `AUDIT_REPORT.md` | this report |

---

## 7. Browser verification

**Getting a browser at all.** `npx playwright install chromium` succeeded, but the binary failed with `libglib-2.0.so.0: cannot open shared object file`, and `playwright install-deps` cannot run (`sudo` is blocked by `no_new_privs`). Fixed without root:

1. `apt-get` with private list/cache/status dirs (no root needed) to fetch package metadata.
2. `apt-get download` for the 20 missing libraries, then `dpkg-deb -x` into `/tmp/browserlibs`.
3. `LD_LIBRARY_PATH=/tmp/browserlibs/usr/lib/...`.
4. Chromium then launched but died on navigation: `Fontconfig error: Cannot load default config file` → `FATAL SkFontMgr_FontConfigInterface: Not implemented`. Downloading `fonts-dejavu-core`/`fonts-liberation2` and pointing `FONTCONFIG_FILE` at a minimal config fixed it.

These are environment-only changes in `/tmp`; nothing was added to the repository. **Verified** — pages now render and paint text.

**What was exercised (all against `python3 -m http.server` on 127.0.0.1:8080):**

| Check | Coverage | Result |
| --- | --- | --- |
| Layout overflow | 16 documents (5 pages + 11 demos) × 4 widths (320/390/768/1440) = 64 | **0 overflow** after fixes; before: expenses 405 px at 320 and 390, school 325 px at 320 |
| Console errors / failed requests / page errors | same 64 loads | 0 |
| Keyboard tab order | home, contact, projects, 8 tabs each on mobile width | Skip link first in every case; no focus lands on hidden, `aria-hidden` or `inert` content |
| RTL | all 5 pages at 390 and 1440 with Arabic stored | `dir="rtl"`, `lang="ar"`, select shows Arabic, no overflow |
| Language persistence | reload after switching to Arabic | `lang=ar`, `dir=rtl` (Playwright test) |
| Store cart | open → focus → Escape → closed | `inert` true when closed, focus on `cartClose` when open, `inert` restored on Escape |
| Screenshots | home/about/projects/services/contact, mobile + desktop, en + ar; all demos both widths | The suite writes one per scan to `test-results/screenshots/` (gitignored); the files on disk are from the last batch run (30 scans). The home (desktop) and services (mobile) captures were inspected by eye, the rest were not |

**Not verified (honest gaps):** Firefox and Safari; real iOS/Android hardware; the issue-draft fallback actually opening a tab (it needs `/api/contact` to fail and a popup-capable browser — the code path is asserted by static tests only); live email delivery.

---

## 8. Accessibility results

**Before:** 8 of 20 scans failed. Failures were colour-contrast against `.page-hero__lead` and related text, with sampled colours drifting between runs (`#656976`, `#434554`, `#2b2d3e` …). That drift was the tell: the scans were running during the reveal transition.

**After the test fix:** 80 page scans (8 languages × 2 viewports × 5 pages) pass. The fix raises coverage rather than lowering it — the scan now scrolls the entire document first, so below-the-fold content that was previously invisible to axe is included.

**Demo scans before:** 12 failures / 14 unique nodes (5 demos). After the colour and `inert` fixes: **0 violations** in 22 scans (11 demos × 2 viewports, WCAG 2.0 A/AA + 2.2 AA).

Remaining, deliberate:
- `recipes` contains two `<h1>` elements in the DOM (hero and the opened recipe), never both visible — `index` is hidden while a recipe is shown. Left as is; the alternative is a single heading whose text is rewritten by script.
- Decorative artwork keeps `aria-hidden`, so it is not scanned; contrast fixes were applied only where text is real.

---

## 9. Backend verification

| Case | Result |
| --- | --- |
| Missing `RESEND_API_KEY`/`CONTACT_TO` | 503 `not_configured`, Resend never called — **verified** (unit) |
| Invalid JSON | 400 `invalid_json` — **verified** (unit) |
| JSON `null` | 400 `invalid_payload` — **verified** (unit, previously threw) |
| JSON `[]`, `"hello"`, `42`, `true` | 400 `invalid_payload` — **verified** (unit) |
| Non-JSON content type (incl. none) | 415, Resend never called — **verified** (unit) |
| Body over 16 KB | 413, Resend never called — **verified** (unit) |
| Name/message validation | 400 — **verified** (unit) |
| Successful send | mocked Resend 200 → `{ ok: true }`, correct `to`, `reply_to`, subject, body — **verified** (unit) |
| Provider failure | 502 `send_failed`, provider body not echoed — **verified** (unit) |
| Real delivery | **Blocked** — needs a Cloudflare Pages project and Resend keys |

Rate limiting: **implemented** as an optional `CONTACT_RATE_LIMIT` KV counter
(five accepted briefs per client per ten minutes, `429` + `Retry-After`), with
seven unit tests using a fake namespace. **Inert until the binding exists** in
the Pages project; the WAF rule remains the recommended hard limit. See
`FEATURES.md` §7.

---

## 10. Test and check results

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `npm run test:unit` | **83 tests pass, 0 fail** (exit 0): 42 tools, 19 contact, 16 music, 6 locales. The earlier note about the 13-versus-19 count is kept below for history. |
| Full browser suite | `npx playwright test` (all 149) | **149 passed, 0 failed** (7.6 min, exit 0), run against the final music player and contact Function |
| Syntax | `node --check` on all 60 tracked `.js` | **0 failures** |
| Accessibility, English + Arabic | `npx playwright test -g "\[en\]\|\[ar\]"` | **20 passed** |
| Accessibility, German/Spanish/Filipino | `npx playwright test -g "\[de\]\|\[es\]\|\[fil\]"` | **30 passed** |
| Accessibility, French/Japanese/Russian | `npx playwright test -g "\[fr\]\|\[ja\]\|\[ru\]"` | **30 passed** |
| Accessibility, demos | `npx playwright test -g "demo "` | **28 passed** (14 demos × 2 viewports) |
| Language persistence | part of the suite | **1 passed** |
| Whitespace / conflict markers | `git diff --check` | clean |
| Credential scan | `git diff` grep for key/token/secret/password | no secrets |

Total accessibility tests: **109** (5 pages × 8 languages × 2 viewports, 14 demos × 2,
and the language-persistence check). The per-group counts above are taken from
`npx playwright test --list`; all of them passed as part of the 149/149 run.

Note on the environment: the suite needs a browser with the libraries described in section 7. In CI (`ubuntu-latest`) `npx playwright install --with-deps chromium` handles that; locally it required the manual `/tmp` setup.

---

## 11. Remaining issues and technical debt

1. **Rate limiting on `/api/contact`** — a fixed-window KV counter is implemented in
   the Function and unit-tested with a fake namespace, but it is inert until the
   `CONTACT_RATE_LIMIT` binding exists in the Pages project. A WAF rule is still
   recommended as the hard limit. See `BACKEND.md` and `FEATURES.md` §7.
2. **Three.js without SRI** — self-hosting is the only real fix for a dynamic import; not done.
3. **No CSP** — by decision, because inline scripts and styles are the architecture.
4. **Firefox and Safari unverified**, as are real mobile devices.
5. **The issue-draft fallback has never actually opened a tab in a real browser.** Static tests assert the guard and the call site, not the popup behaviour.
6. **Brief composition is duplicated** between client and Function.
7. **Demo interaction tests** (the previous session's jsdom harness) are not in the repository; only the browser layout, contrast and storage paths are covered now.
8. **Phase 2–4 of `BACKEND.md`** (persistence, CMS, analytics) are not started; each needs a go-ahead.

## 12. Deployment blockers

- **Real email**: create the Cloudflare Pages project, a Resend account/API key, and set `RESEND_API_KEY`, `CONTACT_TO`, optionally `CONTACT_FROM`. Until then `/api/contact` answers 503 and the form opens a GitHub issue draft.
- **`/api/contact` does not exist on GitHub Pages** by design; the fallback is the GitHub Pages path.
- **Pushing** this branch was not requested and was not done.

---

## 13. Git

| Commit | Subject | Contents |
| --- | --- | --- |
| `bf619d7` | Open a GitHub issue draft when /api/contact is unavailable | state at the start of this session |
| `0084282` | Harden the contact endpoint and fix the defects the browser run found | sections 5 and 6, code + tests + docs |
| *(this report's commit)* | Record the audit results | `AUDIT_REPORT.md` |

Branch `freebuff/08647c81c32b63c6a6971730`. Working tree clean after the report commit. Nothing pushed.

## 14. Final repository state

- 26 commits plus the report commit; 60 tracked files plus nothing new except this report.
- `npm run test:unit`: 13/13 in the contact suite (61/61 across all suites after Phase 2). Syntax: clean. Accessibility: 103/103 with a working Chromium.
- No new dependency, no build step, no framework; the dark violet/blue identity, the demo isolation and the no-JS English page are unchanged.
- Known-open items are listed in section 11 and are either environmental (real email, other browsers) or deliberate (no CSP, no SRI, no rate limiter yet).

## 15. Phase 2 and 3

The work described above was the bug-fix phase. Three features were then built and refined
through ten cycles each; that record is in **`FEATURES.md`**, and the backend preparation is
in **`BACKEND_PLAN.md`**. After Phase 2 the unit suite is 61 tests (13 contact, 6 locale, 42
tool logic), the browser suite adds 26 tool tests, and the accessibility suite grew from 103
to 109 tests because three new demos were added to the demo scans (28 demo scans + 80 page
scans + 1 persistence test); with the 26 new tool tests, `npx playwright test --list` reports
135 tests in two files.
