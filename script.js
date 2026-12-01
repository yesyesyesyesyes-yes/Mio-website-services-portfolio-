(() => {
  "use strict";

  const ROUTES = ["home", "services", "projects", "skills", "github", "contact"];
  const TITLES = {
    home: "Mio — Web Developer",
    services: "Services — Mio",
    projects: "Projects — Mio",
    skills: "Skills — Mio",
    github: "GitHub — Mio",
    contact: "Contact — Mio"
  };

  const root = document.documentElement;
  const main = document.getElementById("main");
  const nav = document.getElementById("primaryNav");
  const menuButton = document.getElementById("menuToggle");
  const nextLink = document.getElementById("nextLink");
  const year = document.getElementById("year");
  let currentRoute = ROUTES.includes(root.dataset.view) ? root.dataset.view : "home";

  if (year) year.textContent = String(new Date().getFullYear());

  function closeMenu(returnFocus = false) {
    if (!nav || !menuButton) return;
    nav.classList.remove("is-open");
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Open navigation");
    if (returnFocus) menuButton.focus();
  }

  if (menuButton && nav) {
    menuButton.addEventListener("click", () => {
      const open = menuButton.getAttribute("aria-expanded") !== "true";
      nav.classList.toggle("is-open", open);
      menuButton.setAttribute("aria-expanded", String(open));
      menuButton.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    });

    nav.addEventListener("click", event => {
      const link = event.target.closest("a[href^='#']");
      if (!link) return;
      closeMenu();
      // Re-selecting the current view should return to the top instead of doing nothing.
      const route = link.getAttribute("href").slice(1);
      if (route === currentRoute) {
        event.preventDefault();
        window.scrollTo({ top: 0, behavior: "auto" });
      }
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && nav.classList.contains("is-open")) closeMenu(true);
    });

    document.addEventListener("click", event => {
      if (nav.classList.contains("is-open") &&
          !nav.contains(event.target) && !menuButton.contains(event.target)) closeMenu();
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 760) closeMenu();
    }, { passive: true });
  }

  function updateNavigation(route) {
    nav?.querySelectorAll("a[href^='#']").forEach(link => {
      if (link.getAttribute("href") === `#${route}`) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });

    if (nextLink) {
      const next = ROUTES[(ROUTES.indexOf(route) + 1) % ROUTES.length];
      nextLink.href = `#${next}`;
      nextLink.innerHTML = `Next: ${next.charAt(0).toUpperCase() + next.slice(1)} <span aria-hidden="true">→</span>`;
    }
    document.title = TITLES[route] || TITLES.home;
  }

  function renderRoute(route, moveFocus = true) {
    if (!ROUTES.includes(route)) route = "home";
    currentRoute = route;
    root.dataset.view = route;
    updateNavigation(route);
    closeMenu();
    window.scrollTo({ top: 0, behavior: "auto" });
    observeReveals(document.querySelector(`[data-page="${route}"]`));

    if (moveFocus) {
      main?.focus({ preventScroll: true });
      main?.classList.remove("route-enter");
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        requestAnimationFrame(() => {
          main?.classList.add("route-enter");
          window.setTimeout(() => main?.classList.remove("route-enter"), 320);
        });
      }
    }
    if (route === "github") loadRepositories();
  }

  window.addEventListener("hashchange", () => {
    const route = location.hash.slice(1);
    // No hash means the home view, so browser back/forward can leave every route.
    if (!route) {
      if (currentRoute !== "home") renderRoute("home", true);
      return;
    }
    if (ROUTES.includes(route) && route !== currentRoute) renderRoute(route, true);
  });

  // The skip link must not replace the current route in the URL.
  const skipLink = document.querySelector(".skip-link");
  skipLink?.addEventListener("click", event => {
    event.preventDefault();
    main?.focus({ preventScroll: true });
    main?.scrollIntoView({ block: "start" });
  });

  // A direct link to a route should render that route without an initial transition.
  updateNavigation(currentRoute);
  if (currentRoute === "github") loadRepositories();

  // Project disclosure buttons: native buttons, keyboard accessible, no hidden hover-only content.
  document.querySelectorAll(".details-toggle").forEach(button => {
    button.addEventListener("click", () => {
      const details = button.nextElementSibling;
      if (!details) return;
      const expanded = button.getAttribute("aria-expanded") === "true";
      button.setAttribute("aria-expanded", String(!expanded));
      details.hidden = expanded;
    });
  });

  // GitHub API — only fetch when the GitHub route is opened.
  const GH_USER = "yesyesyesyesyes-yes";
  const PER_PAGE = 6;
  const CACHE_MS = 10 * 60 * 1000;
  const TIMEOUT_MS = 8000;
  const HIDE_REPOS = ["Question-"];
  const repoList = document.getElementById("repoList");
  const repoStatus = document.getElementById("repoStatus");
  const repoMore = document.getElementById("repoMore");
  const repoRetry = document.getElementById("repoRetry");
  let page = 0;
  let busy = false;
  let loadedOnce = false;

  function status(message, isError = false) {
    if (!repoStatus) return;
    repoStatus.textContent = message;
    repoStatus.classList.toggle("error", isError);
  }

  async function getRepos(nextPage) {
    const key = `mio-repos-${GH_USER}-${nextPage}`;
    try {
      const cached = JSON.parse(sessionStorage.getItem(key) || "null");
      if (cached && Date.now() - cached.savedAt < CACHE_MS && Array.isArray(cached.data)) {
        return cached.data;
      }
    } catch (_) {}

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const endpoint = `https://api.github.com/users/${GH_USER}/repos?sort=updated&per_page=${PER_PAGE}&page=${nextPage}`;
      const response = await fetch(endpoint, {
        signal: controller.signal,
        headers: { Accept: "application/vnd.github+json" }
      });
      if (response.status === 403 || response.status === 429) {
        throw new Error("rate-limit");
      }
      if (!response.ok) throw new Error("request-failed");
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error("invalid-response");
      try {
        sessionStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data }));
      } catch (_) {}
      return data;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  function createRepoCard(repo) {
    const card = document.createElement("article");
    card.className = "repo-card";

    const meta = document.createElement("div");
    meta.className = "repo-card__meta";
    const language = document.createElement("span");
    language.textContent = repo.language || "Repository";
    const updated = document.createElement("span");
    const date = new Date(repo.pushed_at || repo.updated_at);
    updated.textContent = Number.isNaN(date.getTime()) ? "" : `UPDATED ${date.toLocaleDateString()}`;
    meta.append(language, updated);

    const heading = document.createElement("h3");
    const link = document.createElement("a");
    let safeUrl;
    try {
      safeUrl = new URL(String(repo.html_url));
    } catch (_) {
      return null;
    }
    if (safeUrl.protocol !== "https:" || safeUrl.hostname !== "github.com") return null;
    link.href = safeUrl.href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = repo.name || "Untitled repository";
    heading.append(link);

    const description = document.createElement("p");
    description.textContent = repo.description || "No description provided yet.";

    card.append(meta, heading, description);
    return card;
  }

  async function loadRepositories() {
    if (!repoList || busy) return;
    if (loadedOnce && page === 0) return;
    busy = true;
    if (repoMore) repoMore.disabled = true;
    if (repoRetry) repoRetry.hidden = true;
    repoList.setAttribute("aria-busy", "true");
    status(page === 0 ? "Loading public repositories…" : "Loading more repositories…");

    try {
      const data = await getRepos(page + 1);
      const filtered = data.filter(repo =>
        !repo.fork &&
        !HIDE_REPOS.includes(repo.name) &&
        typeof repo.html_url === "string" &&
        repo.html_url.startsWith("https://github.com/")
      );

      filtered.forEach(repo => {
        const card = createRepoCard(repo);
        if (card) repoList.append(card);
      });
      observeReveals(repoList);

      page += 1;
      loadedOnce = true;
      const hasItems = repoList.childElementCount > 0;
      status(hasItems ? "" : "No public repositories are available to display yet.");
      if (repoMore) repoMore.hidden = data.length < PER_PAGE;
    } catch (error) {
      let message = "Could not load repositories. Check your connection and try again.";
      if (error.name === "AbortError") message = "GitHub took too long to respond. Try again.";
      if (error.message === "rate-limit") message = "GitHub's public API limit was reached. Please try again later.";
      status(message, true);
      if (repoRetry) repoRetry.hidden = false;
    } finally {
      busy = false;
      if (repoMore) repoMore.disabled = false;
      repoList.setAttribute("aria-busy", "false");
    }
  }

  repoMore?.addEventListener("click", loadRepositories);
  repoRetry?.addEventListener("click", () => {
    // Keep repositories already on screen when only "Load more" failed.
    if (page === 0 && repoList) repoList.replaceChildren();
    loadRepositories();
  });

  /* ------------------------------------------------------------------------
     Motion layer.
     Reveals use one IntersectionObserver and CSS keyframes, so they run on
     any device that has not asked for reduced motion. Pointer effects —
     magnetic buttons, card tilt, the trailing ring, the sliding nav glow —
     are only enabled for fine pointers without a reduced-motion preference,
     so a touch device never depends on hover. Nothing here is required for
     the page to work: with JS off or motion reduced, every element is simply
     in its final state.
     ------------------------------------------------------------------------ */
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const smoothPointer = !reduceMotion.matches && finePointer.matches;

  const REVEAL_SELECTORS = [
    ".hero__copy > *",
    ".page-hero > *",
    ".section-heading",
    ".about-main",
    ".about-side > *",
    ".featured-project",
    ".closing-band",
    ".service-row",
    ".process-card",
    ".notice",
    ".project-entry",
    ".skill-line",
    ".contact-layout > *",
    ".next-section",
    ".repo-card"
  ];

  const revealObserver = "IntersectionObserver" in window
    ? new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-inview");
          revealObserver.unobserve(entry.target);
        }
      }, { rootMargin: "0px 0px -6% 0px", threshold: 0.1 })
    : null;

  function observeReveals(scope) {
    if (!revealObserver || reduceMotion.matches || !scope) return;
    for (const selector of REVEAL_SELECTORS) {
      scope.querySelectorAll(selector).forEach((element, index) => {
        if (element.dataset.reveal === "set") return;
        element.dataset.reveal = "set";
        element.classList.add("reveal");
        element.style.setProperty("--reveal-delay", `${Math.min(index * 55, 330)}ms`);
        revealObserver.observe(element);
      });
    }
  }

  observeReveals(document.querySelector(`[data-page="${currentRoute}"]`));

  if (smoothPointer) {
    root.classList.add("pointer-motion");

    /* Trailing ring. The native cursor is left alone; this is an accent. */
    const ring = document.createElement("div");
    ring.className = "cursor-ring";
    ring.setAttribute("aria-hidden", "true");
    document.body.append(ring);

    let targetX = -80, targetY = -80, ringX = -80, ringY = -80;
    let targetScale = 1, ringScale = 1;
    let ringFrame = 0, ringLive = false;

    function ringTick() {
      ringFrame = 0;
      ringX += (targetX - ringX) * 0.2;
      ringY += (targetY - ringY) * 0.2;
      ringScale += (targetScale - ringScale) * 0.18;
      ring.style.transform = `translate3d(${ringX.toFixed(2)}px, ${ringY.toFixed(2)}px, 0) translate(-50%, -50%) scale(${ringScale.toFixed(3)})`;
      if (Math.abs(targetX - ringX) + Math.abs(targetY - ringY) > 0.4 ||
          Math.abs(targetScale - ringScale) > 0.004) {
        ringFrame = requestAnimationFrame(ringTick);
      }
    }

    function wakeRing() {
      if (!ringFrame) ringFrame = requestAnimationFrame(ringTick);
    }

    window.addEventListener("pointermove", event => {
      if (event.pointerType === "touch") return;
      targetX = event.clientX;
      targetY = event.clientY;
      if (!ringLive) {
        ringLive = true;
        ringX = targetX;
        ringY = targetY;
        ring.classList.add("is-live");
      }
      wakeRing();
    }, { passive: true });

    document.addEventListener("pointerover", event => {
      const target = event.target instanceof Element ? event.target.closest("a, button") : null;
      targetScale = target ? 1.85 : 1;
      ring.classList.toggle("is-hot", Boolean(target));
      wakeRing();
    }, { passive: true });

    window.addEventListener("pointerdown", () => ring.classList.add("is-down"), { passive: true });
    window.addEventListener("pointerup", () => ring.classList.remove("is-down"), { passive: true });
    window.addEventListener("blur", () => ring.classList.remove("is-live"));

    /* Magnetic controls: a few pixels toward the pointer, handed back on exit. */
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

    /* Card tilt and glare, limited to artwork so text never moves. */
    document.querySelectorAll(".project-entry__visual, .featured-project__art").forEach(element => {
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

    /* Sliding highlight behind the hovered navigation link. */
    if (nav) {
      const navGlow = document.createElement("span");
      navGlow.className = "nav__glow";
      navGlow.setAttribute("aria-hidden", "true");
      nav.append(navGlow);

      nav.querySelectorAll("a[href^='#']").forEach(link => {
        link.addEventListener("pointerenter", () => {
          const linkRect = link.getBoundingClientRect();
          const navRect = nav.getBoundingClientRect();
          navGlow.style.width = `${linkRect.width.toFixed(1)}px`;
          navGlow.style.transform = `translate(${(linkRect.left - navRect.left).toFixed(1)}px, -50%)`;
          navGlow.classList.add("is-on");
        }, { passive: true });
      });

      nav.addEventListener("pointerleave", () => navGlow.classList.remove("is-on"), { passive: true });
    }
  }
})();