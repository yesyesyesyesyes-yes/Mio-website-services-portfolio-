/* Contact form validation and submission.

   There is no backend here. If the form has a data-endpoint attribute it posts
   JSON to that URL; otherwise it opens a prefilled draft in the visitor's mail
   app. Both paths are real, and neither stores anything.

   The messages are written to be specific. "Invalid input" tells a stranger
   nothing about what to fix. */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const RULES = {
  name: {
    max: 80,
    min: 2,
    empty: "Please add your name.",
    short: "That name looks a little short — two characters or more.",
    long: "Please keep the name under 80 characters."
  },
  email: {
    max: 160,
    empty: "Please add an email address so I can reply.",
    invalid: "That email address doesn't look right.",
    long: "That email address is too long."
  },
  message: {
    min: 20,
    max: 1200,
    empty: "Please tell me a little about the project.",
    short: "A sentence or two helps me reply properly.",
    long: "Please keep the message under 1,200 characters."
  }
};

export function initContact() {
  const form = document.querySelector("[data-contact-form]");
  if (!form) return;

  const fields = Array.from(form.querySelectorAll("[name]"))
    .filter(field => RULES[field.name]);
  const submit = form.querySelector("[data-submit]");
  const submitLabel = form.querySelector("[data-submit-label]");
  const spinner = form.querySelector(".button__spinner");
  const statusLine = document.getElementById("formStatus");

  let attempted = false;

  // Let the browser validate if this file never loads; once it does, the
  // messages below replace the native bubbles.
  form.noValidate = true;

  function errorNode(name) {
    return form.querySelector(`[data-error-for="${name}"]`);
  }

  function messageFor(field) {
    const rule = RULES[field.name];
    const value = field.value.trim();

    if (!value) return rule.empty;
    if (field.name === "email" && !EMAIL_PATTERN.test(value)) return rule.invalid;
    if (rule.min && value.length < rule.min) return rule.short;
    if (rule.max && value.length > rule.max) return rule.long;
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

  function setBusy(isBusy, label) {
    if (!submit) return;
    submit.disabled = isBusy;
    if (spinner) spinner.hidden = !isBusy;
    if (submitLabel && label) submitLabel.textContent = label;
  }

  // Trim, collapse line-breaking whitespace in single-line fields, and drop
  // control characters before the value goes anywhere near a URL or a request.
  function cleanLine(value, limit) {
    return value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, limit);
  }

  function collect() {
    return {
      name: cleanLine(form.elements.name.value, 80),
      email: cleanLine(form.elements.email.value, 160),
      project: form.elements.project ? form.elements.project.value : "",
      message: form.elements.message.value
        .replace(/\r\n/g, "\n")
        .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
        .trim()
        .slice(0, 1200)
    };
  }

  function composeBody(payload) {
    return [
      `Name: ${payload.name}`,
      `Email: ${payload.email}`,
      `Project: ${payload.project || "Not sure yet"}`,
      "",
      payload.message
    ].join("\n");
  }

  function mailtoAddress() {
    const action = form.getAttribute("action") || "";
    const address = action.replace(/^mailto:/i, "").split("?")[0].trim();
    return EMAIL_PATTERN.test(address) ? address : "";
  }

  async function send(payload) {
    const endpoint = form.dataset.endpoint;

    if (!endpoint) {
      const address = mailtoAddress();
      if (!address) throw new Error("no-destination");

      const subject = `Project enquiry — ${payload.name}`;
      const href = `mailto:${address}?subject=${encodeURIComponent(subject)}`
        + `&body=${encodeURIComponent(composeBody(payload))}`;
      window.location.href = href;

      setStatus("Your email app should have a draft ready. Nothing is sent until you press send there.", "ok");
      return;
    }

    let url;
    try {
      url = new URL(endpoint);
    } catch (_) {
      throw new Error("bad-endpoint");
    }
    // Never post a form over plain http from an https page.
    if (url.protocol !== "https:") throw new Error("bad-endpoint");

    const response = await fetch(url.href, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload)
    });

    if (!response.ok) throw new Error("request-failed");

    setStatus("Message sent. Thanks — I'll reply to the address you gave.", "ok");
    form.reset();
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();

    // Honeypot: a person never fills a field they cannot see. Stop quietly so
    // the bot does not learn what tripped it.
    if (form.elements.website && form.elements.website.value) return;

    attempted = true;
    const invalid = fields.filter(field => !validate(field));

    if (invalid.length) {
      setStatus("Please check the highlighted fields.", "error");
      invalid[0].focus();
      return;
    }

    setBusy(true, "Sending…");
    setStatus("");

    try {
      await send(collect());
    } catch (error) {
      const address = mailtoAddress();
      const fallback = address ? ` You can also email ${address} directly.` : "";
      setStatus(
        error.message === "bad-endpoint"
          ? "The form's destination isn't configured correctly. Please email me directly instead."
          : `Something went wrong sending the form.${fallback}`,
        "error"
      );
    } finally {
      setBusy(false, "Send enquiry");
    }
  });

  // Re-check a field on input, but only after the first submit attempt — nobody
  // wants to be told their email is wrong while they are still typing it.
  form.addEventListener("input", event => {
    if (!attempted) return;
    const field = event.target;
    if (field instanceof HTMLElement && RULES[field.name]) validate(field);
  });

  form.addEventListener("blur", event => {
    if (!attempted) return;
    const field = event.target;
    if (field instanceof HTMLElement && RULES[field.name]) validate(field);
  }, true);
}
