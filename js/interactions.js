/* Pointer and button microinteractions.

   Everything in here is optional decoration: the page works with all of it
   switched off. The pointer effects are gated behind a fine pointer with no
   reduced-motion preference, so a touch device never depends on hover for
   anything. */

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

export function initInteractions() {
  setYear();
  initDisclosures();
  initScrollTop();

  if (reduceMotion.matches || !finePointer.matches) return;

  document.documentElement.classList.add("pointer-motion");
  initCursorRing();
  initMagneticControls();
  initCardTilt();
  initNavHighlight();
}

function setYear() {
  const year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());
}

/* Details buttons are plain <button> elements with aria-controls, so they are
   keyboard accessible without any help from me. This only flips the state.

   Re-running after a language change is not needed: the panel keeps its
   translated text, and only the label in the button is swapped by i18n.js. */
function initDisclosures() {
  document.querySelectorAll(".details-toggle[aria-controls]").forEach(button => {
    const panel = document.getElementById(button.getAttribute("aria-controls"));
    if (!panel) return;

    button.addEventListener("click", () => {
      const open = button.getAttribute("aria-expanded") === "true";
      button.setAttribute("aria-expanded", String(!open));
      panel.hidden = open;
    });
  });
}

/* "Back to top" used to be an <a href="#main">. That pushed #main into the URL
   and added a history entry, so following a project link and scrolling back
   left the address bar showing a hash nobody asked for. It is a button now:
   it scrolls, it does not navigate, and the history stays clean. */
function initScrollTop() {
  document.querySelectorAll("[data-scroll-top]").forEach(button => {
    button.addEventListener("click", () => {
      const behavior = reduceMotion.matches ? "auto" : "smooth";
      window.scrollTo({ top: 0, behavior });
      // Keep keyboard focus where the visitor can see it again.
      const header = document.querySelector(".brand");
      if (header) header.focus({ preventScroll: true });
    });
  });
}

/* A ring that trails the cursor. The real cursor is never hidden — on a slow
   frame the ring lags, and a page with no visible pointer would feel broken. */
function initCursorRing() {
  const ring = document.createElement("div");
  ring.className = "cursor-ring";
  ring.setAttribute("aria-hidden", "true");
  document.body.append(ring);

  let targetX = -80;
  let targetY = -80;
  let ringX = -80;
  let ringY = -80;
  let targetScale = 1;
  let ringScale = 1;
  let frame = 0;
  let live = false;

  function tick() {
    frame = 0;
    ringX += (targetX - ringX) * 0.2;
    ringY += (targetY - ringY) * 0.2;
    ringScale += (targetScale - ringScale) * 0.18;
    ring.style.transform =
      `translate3d(${ringX.toFixed(2)}px, ${ringY.toFixed(2)}px, 0) translate(-50%, -50%) scale(${ringScale.toFixed(3)})`;

    const settled = Math.abs(targetX - ringX) + Math.abs(targetY - ringY) < 0.4 &&
      Math.abs(targetScale - ringScale) < 0.004;
    if (!settled) frame = requestAnimationFrame(tick);
  }

  function wake() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  window.addEventListener("pointermove", event => {
    if (event.pointerType === "touch") return;
    targetX = event.clientX;
    targetY = event.clientY;
    if (!live) {
      live = true;
      ringX = targetX;
      ringY = targetY;
      ring.classList.add("is-live");
    }
    wake();
  }, { passive: true });

  document.addEventListener("pointerover", event => {
    const interactive = event.target instanceof Element
      ? event.target.closest("a, button, summary, input, textarea, select")
      : null;
    targetScale = interactive ? 1.85 : 1;
    ring.classList.toggle("is-hot", Boolean(interactive));
    wake();
  }, { passive: true });

  window.addEventListener("pointerdown", () => ring.classList.add("is-down"), { passive: true });
  window.addEventListener("pointerup", () => ring.classList.remove("is-down"), { passive: true });
  window.addEventListener("blur", () => ring.classList.remove("is-live"));
}

/* A few pixels toward the pointer, released on exit. Small on purpose: the
   first version moved 12px and the buttons felt loose. */
function initMagneticControls() {
  document.querySelectorAll(".button, .details-toggle, .round-arrow").forEach(element => {
    element.classList.add("magnetic");

    element.addEventListener("pointermove", event => {
      const rect = element.getBoundingClientRect();
      const dx = (event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
      const dy = (event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
      element.style.setProperty("--mx", `${(dx * 4).toFixed(2)}px`);
      element.style.setProperty("--my", `${(dy * 3).toFixed(2)}px`);
    }, { passive: true });

    element.addEventListener("pointerleave", () => {
      element.style.setProperty("--mx", "0px");
      element.style.setProperty("--my", "0px");
    }, { passive: true });
  });
}

/* Tilt and a moving glare on artwork only. Text inside the card stays put, so
   nothing shifts while it is being read. */
function initCardTilt() {
  document.querySelectorAll(".project-card__art, .featured-project__art").forEach(element => {
    element.classList.add("tilts");

    element.addEventListener("pointermove", event => {
      const rect = element.getBoundingClientRect();
      const dx = (event.clientX - rect.left) / rect.width - 0.5;
      const dy = (event.clientY - rect.top) / rect.height - 0.5;
      element.style.setProperty("--tilt-x", `${(-dy * 5).toFixed(2)}deg`);
      element.style.setProperty("--tilt-y", `${(dx * 6).toFixed(2)}deg`);
      element.style.setProperty("--glare-x", `${((dx + 0.5) * 100).toFixed(1)}%`);
      element.style.setProperty("--glare-y", `${((dy + 0.5) * 100).toFixed(1)}%`);
    }, { passive: true });

    element.addEventListener("pointerleave", () => {
      element.style.setProperty("--tilt-x", "0deg");
      element.style.setProperty("--tilt-y", "0deg");
    }, { passive: true });
  });
}

/* One highlight that travels between nav links. The active page keeps its own
   aria-current styling underneath, which is what shows once the pointer leaves. */
function initNavHighlight() {
  const nav = document.getElementById("primaryNav");
  if (!nav) return;

  const glow = document.createElement("span");
  glow.className = "nav__glow";
  glow.setAttribute("aria-hidden", "true");
  nav.append(glow);

  nav.querySelectorAll("a").forEach(link => {
    link.addEventListener("pointerenter", () => {
      const linkRect = link.getBoundingClientRect();
      const navRect = nav.getBoundingClientRect();
      glow.style.width = `${linkRect.width.toFixed(1)}px`;
      glow.style.transform = `translate(${(linkRect.left - navRect.left).toFixed(1)}px, -50%)`;
      glow.classList.add("is-on");
    }, { passive: true });
  });

  nav.addEventListener("pointerleave", () => glow.classList.remove("is-on"), { passive: true });
}
