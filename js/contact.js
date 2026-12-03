/* Contact form: validation and submission to the backend.

   The form checks the fields, then POSTs the payload to the Cloudflare Pages
   Function at /api/contact, which sends the email through Resend. When that
   endpoint is unavailable — the Function is not deployed yet, or GitHub Pages
   serves 404 for it — the form falls back to a prefilled GitHub issue draft
   so the visitor can still send the brief. Status messages follow the
   selected language.

   Messages are specific on purpose. "Invalid input" tells a stranger nothing
   about what to fix. */

import { t } from "./i18n.js";

const LIMITS = {
  name: { min: 2, max: 80 },
  handle: { max: 120 },
  message: { min: 20, max: 1200 }
};

export function initContact() {
  const form = document.querySelector("[data-contact-form]");
  if (!form) return;

  const fields = Array.from(form.querySelectorAll("[name]"))
    .filter(field => LIMITS[field.name]);
  const statusLine = document.getElementById("formStatus");
  const submit = form.querySelector("[data-submit]");

  let attempted = false;
  // What the last submit did, so a language switch can redraw the status line.
  let outcome = "";

  // Native validation is the no-JS fallback; once this module runs, the
  // messages below replace the browser bubbles.
  form.noValidate = true;

  function errorNode(name) {
    return form.querySelector(`[data-error-for="${name}"]`);
  }

  // Trim, collapse line-breaking whitespace in single-line fields and drop
  // control characters before any value goes near a URL.
  function cleanLine(value, limit = Infinity) {
    return value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, limit);
  }

  function cleanMessage(value) {
    return value
      .replace(/\r\n/g, "\n")
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
      .trim()
      .slice(0, LIMITS.message.max);
  }

  // Validation reads the same cleaned value that collect() will send. Otherwise
  // a field of control characters passes the check and then arrives empty.
  function messageFor(field) {
    const limit = LIMITS[field.name];
    // Measure the cleaned value in full; collect() only truncates afterwards.
    const value = field.name === "message"
      ? cleanMessage(field.value)
      : cleanLine(field.value);

    if (field.name === "name") {
      if (!value) return t("contact.errNameEmpty");
      if (value.length < limit.min) return t("contact.errNameShort");
      if (value.length > limit.max) return t("contact.errNameLong");
      return "";
    }

    if (field.name === "handle") {
      return value.length > limit.max ? t("contact.errHandleLong") : "";
    }

    if (field.name === "message") {
      if (!value) return t("contact.errMessageEmpty");
      if (value.length < limit.min) return t("contact.errMessageShort");
      if (value.length > limit.max) return t("contact.errMessageLong");
      return "";
    }

    return "";
  }

  function validate(field) {
    const message = messageFor(field);
    const node = errorNode(field.name);

    if (node) node.textContent = message;

    if (message) {
      field.setAttribute("aria-invalid", "true");
      return false;
    }
    field.removeAttribute("aria-invalid");
    return true;
  }

  function setStatus(message, kind = "") {
    if (!statusLine) return;
    statusLine.textContent = message;
    statusLine.className = `form-status${kind ? ` is-${kind}` : ""}`;
  }

  function collect() {
    return {
      name: cleanLine(form.elements.name.value, LIMITS.name.max),
      handle: cleanLine(form.elements.handle.value, LIMITS.handle.max),
      project: form.elements.project ? form.elements.project.value : "",
      message: cleanMessage(form.elements.message.value)
    };
  }

  function projectLabel(value) {
    if (!value) return "";
    const option = form.elements.project?.querySelector(`option[value="${value}"]`);
    return option ? option.textContent.trim() : value;
  }

  function composeBody(payload) {
    const lines = [
      payload.message,
      "",
      "---",
      `From: ${payload.name}`
    ];
    const project = projectLabel(payload.project);
    if (project) lines.push(`Looking for: ${project}`);
    if (payload.handle) lines.push(`Reach me at: ${payload.handle}`);
    return lines.join("\n");
  }

  /* Only a github.com issue page is ever opened. The attribute is checked
     rather than trusted, so a later edit to the markup cannot turn this into a
     redirect to somewhere else. */
  function issueUrl(payload) {
    const configured = form.dataset.issueRepo || "";
    let base;
    try {
      base = new URL(configured);
    } catch (_) {
      return null;
    }
    if (base.protocol !== "https:" || base.hostname !== "github.com") return null;
    if (!base.pathname.endsWith("/issues/new")) return null;

    base.searchParams.set("title", `Project enquiry — ${payload.name}`.slice(0, 120));
    base.searchParams.set("body", composeBody(payload));
    return base;
  }

  function openIssueDraft(payload) {
    const url = issueUrl(payload);
    if (!url) return false;

    // A real anchor click rather than window.open: it is not popup-blocked and
    // it carries rel="noopener". The draft stays editable on GitHub.
    const link = document.createElement("a");
    link.href = url.href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.style.display = "none";
    document.body.append(link);
    link.click();
    link.remove();
    return true;
  }

  // Submission goes to the Cloudflare Pages Function at /api/contact, which
  // sends the email through Resend. Any failure there — no Function on GitHub
  // Pages, missing keys, a provider error or a network drop — falls back to the
  // GitHub issue draft.

  form.addEventListener("submit", async event => {
    event.preventDefault();

    // Honeypot: a person never fills a field they cannot see. Stop quietly so
    // the bot does not learn what tripped it.
    if (form.elements.website && form.elements.website.value) return;

    attempted = true;
    const invalid = fields.filter(field => !validate(field));

    if (invalid.length) {
      setStatus(t("contact.statusInvalid"), "error");
      invalid[0].focus();
      return;
    }

    const payload = collect();

    setStatus(t("contact.statusOpening"));
    if (submit) submit.disabled = true;

    let ok = false;
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      ok = response.ok;
      if (!ok) {
        const detail = await response.json().catch(() => ({}));
        console.warn("Contact send failed:", detail);
      }
    } catch (error) {
      console.warn("Contact send failed:", error);
      ok = false;
    }

    if (ok) {
      outcome = "sent";
      setStatus(t("contact.statusOpened"), "ok");
      form.reset();
    } else if (openIssueDraft(payload)) {
      outcome = "draft";
      setStatus(t("contact.statusDraft"));
    } else {
      outcome = "failed";
      setStatus(t("contact.statusBlocked"), "error");
    }
    if (submit) submit.disabled = false;
  });

  // Re-check a field on input, but only after the first submit attempt — nobody
  // wants to be told their name is too short while they are still typing it.
  form.addEventListener("input", event => {
    if (!attempted) return;
    const field = event.target;
    if (field instanceof HTMLElement && LIMITS[field.name]) validate(field);
  });

  form.addEventListener("blur", event => {
    if (!attempted) return;
    const field = event.target;
    if (field instanceof HTMLElement && LIMITS[field.name]) validate(field);
  }, true);

  // The status line is ours, so it has to follow the selected language.
  document.addEventListener("languagechange", () => {
    if (!statusLine || !statusLine.textContent) return;
    if (outcome === "sent") setStatus(t("contact.statusOpened"), "ok");
    if (outcome === "draft") setStatus(t("contact.statusDraft"));
    if (outcome === "failed") setStatus(t("contact.statusBlocked"), "error");
    if (statusLine.classList.contains("is-error") && attempted && !outcome) {
      fields.forEach(validate);
      setStatus(t("contact.statusInvalid"), "error");
    }
  });

}
