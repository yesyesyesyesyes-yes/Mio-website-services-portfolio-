/* The live repository feed on projects.html.

   Three things I got wrong the first time and fixed here:
   1. It loaded on every visit to the site, not just when the section was near.
   2. A failed "Load more" wiped the repositories already on screen.
   3. Trusting repo.html_url directly — now it is parsed and checked.

   The API only returns English descriptions, so those stay as written by the
   repository owner. Everything this module writes itself is translated. */

import { observeReveals } from "./animations.js";
import { t, getLanguage } from "./i18n.js";

const USERNAME = "yesyesyesyesyes-yes";
const PER_PAGE = 6;
const CACHE_MS = 10 * 60 * 1000;
const TIMEOUT_MS = 8000;
const HIDDEN_REPOS = ["Question-"];

export function initGitHub() {
  const section = document.getElementById("github");
  const list = document.getElementById("repoList");
  const statusLine = document.getElementById("repoStatus");
  if (!section || !list || !statusLine) return;

  const moreButton = document.getElementById("repoMore");
  const retryButton = document.getElementById("repoRetry");

  let page = 0;
  let busy = false;
  let loadedOnce = false;
  let shown = [];
  let statusKey = "projects.ghIdle";
  let statusVars = null;
  let statusIsError = false;
  let hasStatus = false;

  function renderStatus() {
    if (!hasStatus) return;
    statusLine.textContent = t(statusKey, statusVars);
    statusLine.classList.toggle("error", statusIsError);
  }

  function setStatus(key, { vars = null, error = false } = {}) {
    hasStatus = true;
    statusKey = key;
    statusVars = vars;
    statusIsError = error;
    renderStatus();
  }

  function skeleton() {
    const holder = document.createDocumentFragment();
    for (let i = 0; i < 2; i++) {
      const block = document.createElement("div");
      block.className = "repo-skeleton";
      block.setAttribute("aria-hidden", "true");
      block.append(document.createElement("span"), document.createElement("span"), document.createElement("span"));
      holder.append(block);
    }
    list.replaceChildren(holder);
  }

  async function request(nextPage) {
    const key = `mio-repos-${USERNAME}-${nextPage}`;

    try {
      const cached = JSON.parse(sessionStorage.getItem(key) || "null");
      if (cached && Date.now() - cached.savedAt < CACHE_MS && Array.isArray(cached.data)) {
        return cached.data;
      }
    } catch (_) {
      // Private mode or a full quota: fall through to the network.
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const endpoint = `https://api.github.com/users/${encodeURIComponent(USERNAME)}/repos`
        + `?sort=updated&per_page=${PER_PAGE}&page=${encodeURIComponent(nextPage)}`;
      const response = await fetch(endpoint, {
        signal: controller.signal,
        headers: { Accept: "application/vnd.github+json" }
      });

      if (response.status === 403 || response.status === 429) throw new Error("rate-limit");
      if (!response.ok) throw new Error("request-failed");

      const data = await response.json();
      if (!Array.isArray(data)) throw new Error("invalid-response");

      try {
        sessionStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data }));
      } catch (_) { /* caching is a bonus, not a requirement */ }

      return data;
    } finally {
      window.clearTimeout(timer);
    }
  }

  function buildCard(repo) {
    let url;
    try {
      url = new URL(String(repo.html_url));
    } catch (_) {
      return null;
    }
    // Only ever link out to a real github.com repository page over https.
    if (url.protocol !== "https:" || url.hostname !== "github.com") return null;

    const card = document.createElement("article");
    card.className = "repo-card";

    const meta = document.createElement("div");
    meta.className = "repo-card__meta";

    const language = document.createElement("span");
    language.textContent = repo.language || "Repository";

    const updated = document.createElement("span");
    const date = new Date(repo.pushed_at || repo.updated_at);
    updated.textContent = Number.isNaN(date.getTime())
      ? ""
      : t("github.updated", { date: date.toLocaleDateString(getLanguage()) });

    meta.append(language, updated);

    const heading = document.createElement("h3");
    const link = document.createElement("a");
    link.href = url.href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = repo.name || "Untitled repository";
    heading.append(link);

    const description = document.createElement("p");
    // Repo descriptions come from GitHub in whatever language the owner wrote.
    description.textContent = repo.description || t("github.noDesc");

    card.append(meta, heading, description);
    return card;
  }

  function drawCards() {
    list.replaceChildren();
    for (const repo of shown) {
      const card = buildCard(repo);
      if (card) list.append(card);
    }
    observeReveals(list);
  }

  async function load() {
    if (busy) return;
    busy = true;

    if (moreButton) moreButton.disabled = true;
    if (retryButton) retryButton.hidden = true;
    list.setAttribute("aria-busy", "true");

    if (page === 0) {
      skeleton();
      setStatus("github.loading");
    } else {
      setStatus("github.loadingMore");
    }

    try {
      const data = await request(page + 1);

      // Clear the skeletons only once real data is in hand.
      if (page === 0) list.replaceChildren();

      const usable = data.filter(repo =>
        !repo.fork &&
        !HIDDEN_REPOS.includes(repo.name) &&
        typeof repo.html_url === "string" &&
        repo.html_url.startsWith("https://github.com/")
      );

      shown = shown.concat(usable);
      drawCards();

      page += 1;
      loadedOnce = true;

      if (list.childElementCount > 0) {
        hasStatus = false;
        statusLine.textContent = "";
        statusLine.classList.remove("error");
      } else {
        setStatus("github.empty");
      }
      if (moreButton) moreButton.hidden = data.length < PER_PAGE;
    } catch (error) {
      let key = "github.error";
      if (error.name === "AbortError") key = "github.timeout";
      if (error.message === "rate-limit") key = "github.rateLimit";
      setStatus(key, { error: true });
      if (retryButton) retryButton.hidden = false;

      // If the first load failed there is nothing to keep, but a failed
      // "Load more" must not clear the cards already visible.
      if (page === 0) list.replaceChildren();
    } finally {
      busy = false;
      if (moreButton) moreButton.disabled = false;
      list.setAttribute("aria-busy", "false");
    }
  }

  moreButton?.addEventListener("click", load);
  retryButton?.addEventListener("click", () => {
    if (page === 0) list.replaceChildren();
    load();
  });

  // Dates and status lines are written by this module, so a language switch has
  // to redraw them rather than leave one line in the previous language.
  document.addEventListener("languagechange", () => {
    renderStatus();
    if (shown.length) drawCards();
  });

  // Only fetch when the section is close to the viewport. On a phone the feed
  // is two screens down, so this saves a request for people who never get there.
  if ("IntersectionObserver" in window) {
    const watcher = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      watcher.disconnect();
      if (!loadedOnce) load();
    }, { rootMargin: "320px 0px" });
    watcher.observe(section);
  } else {
    load();
  }
}
