/* The process stepper on services.html.

   A tablist is the right pattern here: four short steps, one panel at a time.
   Arrow keys move between tabs and only the selected tab is in the tab order,
   which is what a keyboard user expects from a tab widget. */

export function initServices() {
  const stepper = document.querySelector("[data-stepper]");
  if (!stepper) return;

  const tabs = Array.from(stepper.querySelectorAll('[role="tab"]'));
  if (!tabs.length) return;

  const panels = tabs.map(tab => document.getElementById(tab.getAttribute("aria-controls")));

  function select(index, moveFocus = false) {
    tabs.forEach((tab, position) => {
      const selected = position === index;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (panels[position]) panels[position].hidden = !selected;
    });

    if (moveFocus) tabs[index].focus();
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => select(index));

    tab.addEventListener("keydown", event => {
      let next = null;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % tabs.length;
      else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = tabs.length - 1;
      if (next === null) return;
      event.preventDefault();
      select(next, true);
    });
  });

  // The markup ships with the first panel open and the rest hidden, so this
  // mainly keeps the state honest if the HTML is ever edited out of order.
  const firstSelected = Math.max(0, tabs.findIndex(tab => tab.getAttribute("aria-selected") === "true"));
  select(firstSelected);
}
