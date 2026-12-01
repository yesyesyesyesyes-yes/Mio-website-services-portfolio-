/* Entry point. Every page loads this one module; it wires up the shared
   behaviour and then pulls in the module that page actually needs.

   The imports are dynamic on purpose: projects.html should not download the
   contact form validator, and index.html should not download the GitHub feed.
   By the time this runs, the small inline script in <head> has already added
   the .js class, so nothing here is responsible for hiding content. */

import { initI18n } from "./i18n.js";
import { initNavigation } from "./navigation.js";
import { initReveals, initParallax } from "./animations.js";
import { initInteractions } from "./interactions.js";

const page = document.body.dataset.page || "home";

// Language first: the page modules read translated labels when they render,
// and the storage read is synchronous, so the visible text is already swapped
// by the time the first paint of the scripted module happens.
initI18n();
initNavigation();
initReveals();
initParallax();
initInteractions();

const pageModules = {
  projects: async () => {
    const [{ initProjects }, { initGitHub }] = await Promise.all([
      import("./projects.js"),
      import("./github.js")
    ]);
    initProjects();
    initGitHub();
  },
  services: async () => {
    const { initServices } = await import("./services.js");
    initServices();
  },
  contact: async () => {
    const { initContact } = await import("./contact.js");
    initContact();
  }
};

// A broken page module should not take the navigation or the reveals with it.
pageModules[page]?.().catch(error => {
  console.error(`Could not initialise the "${page}" page:`, error);
});
