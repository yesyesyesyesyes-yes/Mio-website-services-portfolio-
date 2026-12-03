/* Locale dictionaries and the contact-flow copy.

   The seven translations must stay complete and interchangeable: every key in
   one must exist in all, and placeholders must match so nothing prints as
   "{name}" in some languages. The static checks catch copy that still describes
   the old GitHub-issue draft flow. */

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const CODES = ["ar", "de", "es", "fil", "fr", "ja", "ru"];

async function load(code) {
  const file = new URL(`../js/locales/${code}.js`, import.meta.url);
  const source = await readFile(file, "utf8");
  const module = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);
  return module.default;
}

const dictionaries = Object.fromEntries(await Promise.all(CODES.map(async code => [code, await load(code)])));

const placeholders = value =>
  [...String(value).matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort().join(",");

test("every locale loads a full dictionary", () => {
  for (const code of CODES) {
    const dictionary = dictionaries[code];
    assert.ok(dictionary && typeof dictionary === "object", `${code} has no default dictionary`);
    assert.ok(Object.keys(dictionary).length > 300, `${code} has only ${Object.keys(dictionary).length} keys`);
  }
});

test("all locales have exactly the same keys", () => {
  const reference = Object.keys(dictionaries.de).sort();
  for (const code of CODES) {
    assert.deepEqual(Object.keys(dictionaries[code]).sort(), reference, `${code} key set differs`);
  }
});

test("no locale value is empty", () => {
  for (const code of CODES) {
    for (const [key, value] of Object.entries(dictionaries[code])) {
      assert.ok(String(value).trim().length > 0, `${code} has an empty ${key}`);
    }
  }
});

test("placeholders match per key", () => {
  const reference = dictionaries.de;
  for (const code of CODES) {
    for (const [key, value] of Object.entries(dictionaries[code])) {
      assert.equal(
        placeholders(value),
        placeholders(reference[key]),
        `${code} ${key} placeholders differ`
      );
    }
  }
});

test("the form is configured with a github.com issue draft fallback", async () => {
  const html = await readFile(new URL("../contact.html", import.meta.url), "utf8");

  assert.match(
    html,
    /data-issue-repo="https:\/\/github\.com\/[^"]+\/issues\/new"/,
    "contact.html has no GitHub issue draft fallback"
  );
  assert.ok(
    /prefilled GitHub issue draft opens instead/.test(html),
    "the form note does not explain the fallback"
  );

  for (const code of CODES) {
    const dictionary = dictionaries[code];
    const submit = dictionary["contact.submit"];
    assert.ok(!/issue/i.test(submit), `${code} submit label still mentions an issue: ${submit}`);
    assert.ok(dictionary["contact.statusDraft"], `${code} has no fallback status message`);
  }
});

test("the frontend posts to /api/contact and falls back to a guarded issue URL", async () => {
  const source = await readFile(new URL("../js/contact.js", import.meta.url), "utf8");

  assert.ok(source.includes('fetch("/api/contact"'), "contact.js does not post to /api/contact");
  assert.ok(source.includes("/issues/new"), "contact.js has no issue draft fallback");
  assert.ok(
    source.includes('base.hostname !== "github.com"'),
    "the fallback URL is not pinned to github.com"
  );
  assert.ok(
    source.includes("openIssueDraft(payload)"),
    "the fallback is not used when the endpoint fails"
  );
});
