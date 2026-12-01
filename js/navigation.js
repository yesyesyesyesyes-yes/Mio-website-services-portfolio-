/* Mobile menu, current-page marking and the fade between pages.

   This used to handle hash routes on a single page. Once the site became real
   pages the router went away, which is why the back button and deep links now
   behave the way people expect without any code at all. */

import { t } from "./i18n.js";

const MOBILE_BREAKPOINT = 760;
const LEAVE_DURATION = 180;

export function initNavigation() {
  markCurrentPage();
  initMobileMenu();
  initSkipLink();
  initPageTransitions();
}

/* The markup already sets aria-current so it is right without JS. This keeps it
   right if a page is ever reached by a path I did not hard-code, e.g. /about
   served as about.html. */
function markCurrentPage() {
  const here = normalize(location.pathname);
  document.querySelectorAll("#primaryNav a[href]").forEach(link => {
    const target = new URL(link.getAttribute("href"), location.href);
    if (target.origin !== location.origin) return;
    if (normalize(target.pathname) === here) link.setAttribute("aria-current", "page");
    else if (link.getAttribute("aria-current") === "page" && !target.hash) link.removeAttribute("aria-current");
  });
}

function normalize(pathname) {
  return pathname.replace(/\/index\.html$/, "/").replace(/\/$/, "");
}

function initMobileMenu() {
  const nav = document.getElementById("primaryNav");
  const toggle = document.getElementById("menuToggle");
  if (!nav || !toggle) return;

  const isOpen = () => toggle.getAttribute("aria-expanded") === "true";

  function setOpen(open) {
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", t(open ? "a11y.menuClose" : "a11y.menuOpen"));
  }

  function close(returnFocus = false) {
    if (!isOpen()) return;
    setOpen(false);
    if (returnFocus) toggle.focus();
  }

  toggle.addEventListener("click", () => setOpen(!isOpen()));

  // Following a link closes the panel, otherwise it would still be open when the
  // visitor comes back with the browser's back button.
  nav.addEventListener("click", event => {
    if (event.target.closest("a")) close();
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && isOpen()) close(true);
  });

  document.addEventListener("click", event => {
    if (!isOpen()) return;
    if (nav.contains(event.target) || toggle.contains(event.target)) return;
    close();
  });

  // The label is in the page's language, so it has to follow a language switch
  // of an already-open menu.
  document.addEventListener("languagechange", () => {
    toggle.setAttribute("aria-label", t(isOpen() ? "a11y.menuClose" : "a11y.menuOpen"));
  });

  // Closing on resize avoids leaving an invisible open panel behind a desktop
  // header. matchMedia is cheaper than a resize handler that fires constantly.
  const desktop = window.matchMedia(`(min-width: ${MOBILE_BREAKPOINT + 1}px)`);
  desktop.addEventListener("change", event => {
    if (event.matches) close();
  });
}

/* The skip link must move focus without putting #main in the URL — a hash there
   would look like a section link and add a history entry for nothing. */
function initSkipLink() {
  const link = document.querySelector(".skip-link");
  const main = document.getElementById("main");
  if (!link || !main) return;

  link.addEventListener("click", event => {
    event.preventDefault();
    main.focus({ preventScroll: true });
    main.scrollIntoView({ block: "start" });
  });
}

/* A short fade out, then a normal navigation. Deliberately not a full
   single-page-app transition: the pages are static files and should stay that
   way. Anything modified, external, or same-page is left to the browser. */
function initPageTransitions() {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const link = event.target.closest("a[href]");
    if (!link) return;
    if (link.target && link.target !== "_self") return;
    if (link.hasAttribute("download") || link.dataset.noTransition !== undefined) return;

    let url;
    try {
      url = new URL(link.getAttribute("href"), location.href);
    } catch (_) {
      return;
    }

    if (url.origin !== location.origin) return;
    if (!/\.html$/.test(url.pathname)) return;          // assets, PDFs, etc.
    if (url.pathname === location.pathname && url.hash) return; // in-page anchor

    if (reduceMotion.matches) return;                    // let the browser go

    event.preventDefault();
    document.body.classList.add("is-leaving");
    window.setTimeout(() => { location.href = url.href; }, LEAVE_DURATION);
  });

  // Returning via the back/forward cache would otherwise restore the faded state.
  window.addEventListener("pageshow", () => {
    document.body.classList.remove("is-leaving");
  });
}
