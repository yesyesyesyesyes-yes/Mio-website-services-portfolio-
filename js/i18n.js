/* Language selection and text swapping.

   English lives in the HTML, so the site reads correctly with JavaScript off
   and there is nothing to keep in sync for the default language. Every other
   language is a small module under js/locales/ that is fetched only when it is
   chosen — eight dictionaries would otherwise be most of the page weight for
   visitors who read one language.

   Markup contract:
     data-i18n="key"             replaces textContent
     data-i18n-html="key"        replaces innerHTML (dictionary text only)
     data-i18n-attr="attr:key;…" replaces attributes

   Originals are captured before the first swap so returning to English is
   exact, including any markup I wrote by hand. */

export const LANGUAGES = [
  { code: "en", name: "English", dir: "ltr" },
  { code: "ru", name: "Русский", dir: "ltr" },
  { code: "ja", name: "日本語", dir: "ltr" },
  { code: "es", name: "Español", dir: "ltr" },
  { code: "ar", name: "العربية", dir: "rtl" },
  { code: "fr", name: "Français", dir: "ltr" },
  { code: "de", name: "Deutsch", dir: "ltr" },
  { code: "fil", name: "Filipino", dir: "ltr" }
];

const STORAGE_KEY = "mio-language";

/* Strings produced by JavaScript, plus the English fallback for everything
   else. The page markup is still the source of truth for visible English. */
const EN = {
  "a11y.menuOpen": "Open navigation",
  "a11y.menuClose": "Close navigation",
  "projects.countAll": "Showing all {total} projects",
  "projects.countSome": "{visible} of {total} projects",
  "projects.countNone": "No projects match",
  "stage.built": "WORKING DEMO",
  "ui.openDemo": "Open demo",
  "ui.progressDemo": "Working demo — tested at 320, 390, 768 and 1440 pixels. Not a production service.",
  "github.loading": "Loading repositories…",
  "github.loadingMore": "Loading more repositories…",
  "github.error": "GitHub didn’t answer. The profile link still works.",
  "github.timeout": "GitHub took too long to respond. Try again.",
  "github.rateLimit": "GitHub's public API limit was reached. Please try again later.",
  "github.empty": "No public repositories to show yet.",
  "github.noDesc": "No description provided yet.",
  "github.updated": "Updated {date}",
  "contact.errNameEmpty": "Please add your name.",
  "contact.errNameShort": "That name looks a little short — two characters or more.",
  "contact.errNameLong": "Please keep the name under 80 characters.",
  "contact.errHandleLong": "Please keep this under 120 characters.",
  "contact.errMessageEmpty": "Please tell me a little about the project.",
  "contact.errMessageShort": "A sentence or two helps me reply properly.",
  "contact.errMessageLong": "Please keep the message under 1,200 characters.",
  "contact.statusInvalid": "Please check the highlighted fields.",
  "contact.statusOpening": "Sending your message…",
  "contact.statusOpened": "Your message has been sent. I'll reply soon.",
  "contact.statusBlocked": "Couldn't send right now. Please try again, or open a GitHub issue.",
  "contact.statusDraft": "The email service isn't available right now, so a GitHub issue draft is open — press Create there to send it."
};

let active = "en";
let dictionary = null;
let select = null;

const textOriginals = new Map();
const attrOriginals = new Map();

export function initI18n() {
  select = document.getElementById("langSelect");

  const code = savedLanguage() || browserLanguage();
  applyLanguage(code === "en" ? "en" : code, { persist: false });

  if (select) {
    select.addEventListener("change", () => {
      applyLanguage(select.value);
    });
  }

  // Another tab changing the language should not leave this one out of step.
  window.addEventListener("storage", event => {
    if (event.key !== STORAGE_KEY || !event.newValue) return;
    if (event.newValue === active) return;
    applyLanguage(event.newValue, { persist: false });
  });
}

export function getLanguage() {
  return active;
}

export function getDirection() {
  return document.documentElement.dir === "rtl" ? "rtl" : "ltr";
}

/* Translation lookup for strings the modules build themselves. Unknown keys
   return the English value, then the key, so a missing translation is visible
   in review rather than silently blank. */
export function t(key, vars) {
  const source = dictionary?.[key] ?? EN[key] ?? key;
  if (!vars) return source;
  return source.replace(/\{(\w+)\}/g, (match, name) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match);
}

async function applyLanguage(code, { persist = true } = {}) {
  const language = LANGUAGES.find(item => item.code === code) || LANGUAGES[0];

  active = language.code;
  document.documentElement.lang = language.code;
  document.documentElement.dir = language.dir;
  document.documentElement.dataset.lang = language.code;

  if (select && select.value !== language.code) select.value = language.code;

  if (language.code === "en") {
    dictionary = null;
  } else {
    try {
      const module = await import(`./locales/${language.code}.js`);
      // A fast second switch can land after this one started; ignore the late
      // response for a language that is no longer selected.
      if (active !== language.code) return;
      dictionary = module.default || null;
    } catch (error) {
      console.warn(`Could not load the ${language.code} translation.`, error);
      dictionary = null;
      active = "en";
      document.documentElement.lang = "en";
      document.documentElement.dir = "ltr";
      document.documentElement.dataset.lang = "en";
      if (select) select.value = "en";
    }
  }

  swapText();
  if (persist) store(language.code);

  document.dispatchEvent(new CustomEvent("languagechange", {
    detail: { code: active, dir: document.documentElement.dir }
  }));
}

function swapText() {
  document.querySelectorAll("[data-i18n], [data-i18n-html]").forEach(node => {
    if (!textOriginals.has(node)) {
      textOriginals.set(node, {
        text: node.textContent,
        html: node.innerHTML
      });
    }
    const original = textOriginals.get(node);

    if (active === "en" || !dictionary) {
      if (node.hasAttribute("data-i18n-html")) node.innerHTML = original.html;
      else node.textContent = original.text;
      return;
    }

    if (node.hasAttribute("data-i18n-html")) {
      const key = node.getAttribute("data-i18n-html");
      node.innerHTML = dictionary[key] ?? original.html;
    } else {
      const key = node.getAttribute("data-i18n");
      node.textContent = dictionary[key] ?? original.text;
    }
  });

  document.querySelectorAll("[data-i18n-attr]").forEach(node => {
    const pairs = node.getAttribute("data-i18n-attr").split(";");
    let store = attrOriginals.get(node);
    if (!store) {
      store = {};
      attrOriginals.set(node, store);
    }

    for (const pair of pairs) {
      const [attr, key] = pair.split(":").map(part => part && part.trim());
      if (!attr || !key) continue;
      if (!(attr in store)) store[attr] = node.getAttribute(attr) ?? "";
      const value = active === "en" || !dictionary
        ? store[attr]
        : dictionary[key] ?? store[attr];
      if (value) node.setAttribute(attr, value);
    }
  });
}

function savedLanguage() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return LANGUAGES.some(item => item.code === stored) ? stored : "";
  } catch (_) {
    return "";
  }
}

function store(code) {
  try {
    localStorage.setItem(STORAGE_KEY, code);
  } catch (_) {
    // Private mode or blocked storage: the choice just won't survive a reload.
  }
}

/* Rough match on the browser's preferred languages. Filipino and Tagalog map
   to the same dictionary; anything unknown stays in English. */
function browserLanguage() {
  const preferred = navigator.languages?.length ? navigator.languages : [navigator.language || "en"];
  for (const tag of preferred) {
    const base = String(tag).toLowerCase().split("-")[0];
    if (base === "tl") return "fil";
    if (LANGUAGES.some(item => item.code === base)) return base;
  }
  return "en";
}
