/* Project filtering, search and the empty state.

   The cards are in the HTML, not rendered from a data array. That was a
   deliberate call: with JavaScript off, projects.html still shows all twelve
   projects instead of an empty grid. This module only hides what does not
   match. */

import { t } from "./i18n.js";

export function initProjects() {
  const grid = document.querySelector("[data-project-grid]");
  if (!grid) return;

  const cards = Array.from(grid.querySelectorAll("[data-project]"));
  const chips = Array.from(document.querySelectorAll("[data-filter]"));
  const search = document.querySelector("[data-project-search]");
  const count = document.querySelector("[data-project-count]");
  const empty = document.getElementById("projectEmpty");
  const reset = document.querySelector("[data-filter-reset]");

  if (!cards.length) return;

  // The search index is built from what the card says plus its tags, so
  // searching "webgl" finds the hero study without a separate list. It is
  // rebuilt after a language switch, or a Russian search would match nothing.
  function buildIndex() {
    for (const card of cards) {
      const title = card.querySelector("h3, h2")?.textContent || "";
      const copy = card.querySelector(".project-card__body > p")?.textContent || "";
      card.dataset.index = `${title} ${copy} ${card.dataset.category || ""} ${card.dataset.tags || ""}`
        .toLowerCase();
    }
  }

  let category = "all";
  let query = "";

  function apply() {
    let visible = 0;

    for (const card of cards) {
      const inCategory = category === "all" || card.dataset.category === category;
      const matchesQuery = !query || card.dataset.index.includes(query);
      const show = inCategory && matchesQuery;
      card.hidden = !show;
      if (show) visible += 1;
    }

    if (count) {
      count.textContent = visible === 0
        ? t("projects.countNone")
        : visible === cards.length
          ? t("projects.countAll", { total: cards.length })
          : t("projects.countSome", { visible, total: cards.length });
    }
    if (empty) empty.hidden = visible > 0;
  }

  function selectChip(next) {
    category = next;
    for (const chip of chips) {
      chip.setAttribute("aria-pressed", String(chip.dataset.filter === next));
    }
    apply();
  }

  // Counts are filled here rather than in the markup so they cannot drift when
  // a project is added or removed.
  for (const chip of chips) {
    const key = chip.dataset.filter;
    const slot = chip.querySelector("[data-count-for]");
    if (!slot) continue;
    slot.textContent = key === "all"
      ? String(cards.length)
      : String(cards.filter(card => card.dataset.category === key).length);
  }

  chips.forEach(chip => {
    chip.addEventListener("click", () => selectChip(chip.dataset.filter));
  });

  if (search) {
    let debounce = 0;
    search.addEventListener("input", () => {
      window.clearTimeout(debounce);
      // Twelve cards do not need a debounce for speed; this is only to keep the
      // live region from announcing on every keystroke.
      debounce = window.setTimeout(() => {
        query = search.value.trim().toLowerCase();
        apply();
      }, 120);
    });

    search.addEventListener("keydown", event => {
      if (event.key === "Escape" && search.value) {
        event.preventDefault();
        search.value = "";
        query = "";
        apply();
      }
    });

    // "/" jumps to the search box, the way most documentation sites do it.
    document.addEventListener("keydown", event => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      const typing = target instanceof HTMLElement &&
        (target.matches("input, textarea, select") || target.isContentEditable);
      if (typing) return;
      event.preventDefault();
      search.focus();
    });
  }

  reset?.addEventListener("click", () => {
    if (search) search.value = "";
    query = "";
    selectChip("all");
    search?.focus();
  });

  document.addEventListener("languagechange", () => {
    buildIndex();
    // A query typed in the previous language cannot match the new text, so the
    // box is cleared rather than left showing an empty result.
    if (search && search.value) {
      search.value = "";
      query = "";
    }
    apply();
  });

  buildIndex();
  apply();
}
