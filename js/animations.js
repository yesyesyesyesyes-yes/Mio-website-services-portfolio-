/* Scroll reveals and the scroll-linked parallax.

   Both use one IntersectionObserver and one rAF loop at most. I tried GSAP for
   this and it was a larger download than the whole rest of the page's
   JavaScript, for effects the browser already does well. */

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

let revealObserver = null;

function getObserver() {
  if (revealObserver) return revealObserver;
  if (!("IntersectionObserver" in window)) return null;

  revealObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("is-inview");
      revealObserver.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px -6% 0px", threshold: 0.1 });

  return revealObserver;
}

/* Called once per page, and again after async content lands (the GitHub cards).
   Marking each node keeps a second call from restarting an animation that has
   already played. */
export function observeReveals(scope = document) {
  if (reduceMotion.matches) return;
  const observer = getObserver();
  if (!observer) return;

  const nodes = scope.querySelectorAll("[data-reveal], .repo-card");
  nodes.forEach((element, index) => {
    if (element.dataset.revealReady) return;
    element.dataset.revealReady = "yes";
    element.classList.add("reveal");
    element.style.setProperty("--reveal-delay", `${Math.min(index * 60, 300)}ms`);
    observer.observe(element);
  });
}

export function initReveals() {
  observeReveals(document);

  // If someone turns reduced motion on while reading, drop straight to the
  // finished state rather than leaving half the page invisible.
  reduceMotion.addEventListener("change", event => {
    if (!event.matches) return;
    document.querySelectorAll(".reveal").forEach(element => {
      element.classList.remove("reveal", "is-inview");
    });
  });
}

/* Parallax: elements with data-parallax="0.035" drift against the scroll.
   Positions are cached in document coordinates on load and on resize, because
   reading getBoundingClientRect() while a transform is applied would feed the
   transform back into the next calculation. */
export function initParallax() {
  const layers = Array.from(document.querySelectorAll("[data-parallax]"));
  if (!layers.length) return;

  let centers = [];
  let frame = 0;

  const enabled = () => !reduceMotion.matches && finePointer.matches && window.innerWidth >= 900;

  function clear() {
    for (const layer of layers) layer.style.removeProperty("--parallax-y");
  }

  function update() {
    frame = 0;
    if (!enabled()) return;

    const middle = window.scrollY + window.innerHeight / 2;
    layers.forEach((layer, index) => {
      const speed = Number.parseFloat(layer.dataset.parallax) || 0.05;
      const raw = (middle - centers[index]) * speed;
      const offset = Math.max(-70, Math.min(70, raw));
      layer.style.setProperty("--parallax-y", `${offset.toFixed(1)}px`);
    });
  }

  function measure() {
    if (!enabled()) {
      clear();
      return;
    }
    // Clear first so the measurement is of layout, not of the last transform.
    clear();
    centers = layers.map(layer => {
      const rect = layer.getBoundingClientRect();
      return rect.top + window.scrollY + rect.height / 2;
    });
    update();
  }

  function requestUpdate() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  window.addEventListener("scroll", requestUpdate, { passive: true });
  window.addEventListener("resize", measure, { passive: true });
  reduceMotion.addEventListener("change", measure);
  finePointer.addEventListener("change", measure);

  measure();
}
