/* Contact Pages Function: validation, configuration and the Resend call.

   The network is mocked, so these tests need no API key and send no email.
   They check what the function decides and exactly what it would POST. */

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../functions/api/contact.js", import.meta.url), "utf8");
const { onRequestPost } = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);

const ENV = { CONTACT_TO: "mio@example.com", RESEND_API_KEY: "test-key" };
const VALID = {
  name: "Ada Lovelace",
  handle: "ada@example.com",
  project: "landing",
  message: "A short brief that is long enough to pass the length check."
};

function post(body, env) {
  const init = { method: "POST", headers: { "content-type": "application/json" } };
  if (body !== undefined) init.body = typeof body === "string" ? body : JSON.stringify(body);
  return {
    request: new Request("https://example.com/api/contact", init),
    env: env ?? ENV
  };
}

async function withFetch(respond, run) {
  const calls = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    return respond(String(url), init);
  };
  try {
    return await run(calls);
  } finally {
    globalThis.fetch = original;
  }
}

const jsonResponse = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

test("rejects a body that is not JSON", async () => {
  const response = await onRequestPost(post("{ not json"));
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { ok: false, error: "invalid_json" });
});

test("rejects a JSON null instead of throwing", async () => {
  // JSON.parse("null") succeeds; the old code then read .name off null and the
  // Worker answered with an unhandled 500.
  const response = await onRequestPost(post("null"));
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { ok: false, error: "invalid_payload" });
});

test("rejects a JSON array or primitive as the payload", async () => {
  for (const body of ["[]", '"hello"', "42", "true"]) {
    const response = await onRequestPost(post(body));
    assert.equal(response.status, 400, `${body} should be rejected`);
    assert.equal((await response.json()).error, "invalid_payload", `${body} error code`);
  }
});

test("answers 415 when the content type is not JSON", async () => {
  await withFetch(
    () => jsonResponse({ ok: true }),
    async calls => {
      for (const contentType of ["text/plain", "application/x-www-form-urlencoded", ""]) {
        const request = new Request("https://example.com/api/contact", {
          method: "POST",
          headers: contentType ? { "content-type": contentType } : {},
          body: JSON.stringify(VALID)
        });
        const response = await onRequestPost({ request, env: ENV });
        assert.equal(response.status, 415, `${contentType || "no type"} should be refused`);
        assert.equal((await response.json()).error, "unsupported_media_type");
      }
      assert.equal(calls.length, 0, "Resend must not be called for a refused request");
    }
  );
});

test("answers 413 for an oversized body", async () => {
  await withFetch(
    () => jsonResponse({ ok: true }),
    async calls => {
      const response = await onRequestPost(post({ ...VALID, message: "x".repeat(20 * 1024) }));
      assert.equal(response.status, 413);
      assert.equal((await response.json()).error, "payload_too_large");
      assert.equal(calls.length, 0, "Resend must not be called for an oversized body");
    }
  );
});

test("rejects a name shorter than two characters", async () => {
  const response = await onRequestPost(post({ ...VALID, name: "A" }));
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, "name");
});

test("rejects a message shorter than the minimum", async () => {
  const response = await onRequestPost(post({ ...VALID, message: "too short" }));
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, "message");
});

test("returns 503 before calling Resend when the environment is missing", async () => {
  await withFetch(
    () => jsonResponse({ ok: true }),
    async calls => {
      const response = await onRequestPost(post(VALID, {}));
      assert.equal(response.status, 503);
      assert.equal((await response.json()).error, "not_configured");
      assert.equal(calls.length, 0, "Resend must not be called without a key");
    }
  );
});

test("posts the brief to Resend and reports success", async () => {
  await withFetch(
    () => jsonResponse({ id: "email-1" }),
    async calls => {
      const response = await onRequestPost(post(VALID));
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { ok: true });

      assert.equal(calls.length, 1);
      const { url, init } = calls[0];
      assert.equal(url, "https://api.resend.com/emails");
      assert.equal(init.method, "POST");
      assert.equal(init.headers.Authorization ?? init.headers.authorization, "Bearer test-key");

      const body = JSON.parse(init.body);
      assert.equal(body.to[0], "mio@example.com");
      assert.equal(body.reply_to, "ada@example.com");
      assert.equal(body.subject, "Project enquiry — Ada Lovelace");
      assert.match(body.text, /A short brief/);
      assert.match(body.text, /From: Ada Lovelace/);
      assert.match(body.text, /Looking for: landing/);
      assert.match(body.text, /Reach me at: ada@example.com/);
      assert.match(body.from, /onboarding@resend\.dev/, "default sender is used when CONTACT_FROM is unset");
    }
  );
});

test("uses CONTACT_FROM when it is configured", async () => {
  await withFetch(
    () => jsonResponse({ id: "email-2" }),
    async calls => {
      await onRequestPost(post(VALID, { ...ENV, CONTACT_FROM: "Mio <hello@mio.dev>" }));
      assert.equal(JSON.parse(calls[0].init.body).from, "Mio <hello@mio.dev>");
    }
  );
});

test("reports a Resend failure as 502 without leaking the provider body", async () => {
  await withFetch(
    () => jsonResponse({ message: "invalid api key" }, 401),
    async () => {
      const response = await onRequestPost(post(VALID));
      assert.equal(response.status, 502);
      assert.deepEqual(await response.json(), { ok: false, error: "send_failed" });
    }
  );
});

test("strips control characters and trims before composing the email", async () => {
  await withFetch(
    () => jsonResponse({ id: "email-3" }),
    async calls => {
      await onRequestPost(
        post({
          ...VALID,
          name: "  Ada\u0000\u0007  Lovelace ",
          message: "\u0000A short brief\r\nthat is long enough to pass.  "
        })
      );
      const body = JSON.parse(calls[0].init.body);
      assert.equal(body.subject, "Project enquiry — Ada Lovelace");
      assert.ok(!/[\u0000-\u0008\u000b-\u001f\u007f]/.test(body.text), "no control characters other than newlines");
      assert.match(body.text, /From: Ada Lovelace/);
    }
  );
});

/* --------------------------------------------------------------------------
   Rate limiting (the optional CONTACT_RATE_LIMIT KV binding)
   -------------------------------------------------------------------------- */

function fakeKV() {
  const store = new Map();
  return {
    store,
    async get(key) { return store.has(key) ? store.get(key) : null; },
    async put(key, value) { store.set(key, value); }
  };
}

function postFrom(ip, body, env) {
  const init = {
    method: "POST",
    headers: { "content-type": "application/json", "cf-connecting-ip": ip },
    body: JSON.stringify(body ?? VALID)
  };
  return { request: new Request("https://example.com/api/contact", init), env };
}

async function withFixedNow(now, run) {
  const realNow = Date.now;
  Date.now = () => now;
  try { return await run(); } finally { Date.now = realNow; }
}

test("limits one client to five accepted briefs per window", async () => {
  const kv = fakeKV();
  const env = { ...ENV, CONTACT_RATE_LIMIT: kv };
  await withFixedNow(1_700_000_000_000, () => withFetch(
    () => jsonResponse({ id: "limited" }),
    async calls => {
      for (let i = 0; i < 5; i++) {
        const response = await onRequestPost(postFrom("203.0.113.9", VALID, env));
        assert.equal(response.status, 200, `request ${i + 1} should be sent`);
      }
      assert.equal(calls.length, 5);

      const blocked = await onRequestPost(postFrom("203.0.113.9", VALID, env));
      assert.equal(blocked.status, 429);
      assert.deepEqual(await blocked.json(), { ok: false, error: "rate_limited" });
      const retryAfter = Number(blocked.headers.get("retry-after"));
      assert.ok(retryAfter > 0 && retryAfter <= 600, `retry-after should point inside the window, got ${retryAfter}`);
      assert.equal(calls.length, 5, "a blocked request must not reach Resend");
    }
  ));
});

test("one client's limit does not block another", async () => {
  const kv = fakeKV();
  const env = { ...ENV, CONTACT_RATE_LIMIT: kv };
  await withFixedNow(1_700_000_100_000, () => withFetch(
    () => jsonResponse({ id: "ok" }),
    async () => {
      for (let i = 0; i < 5; i++) await onRequestPost(postFrom("198.51.100.4", VALID, env));
      assert.equal((await onRequestPost(postFrom("198.51.100.4", VALID, env))).status, 429);
      assert.equal((await onRequestPost(postFrom("198.51.100.5", VALID, env))).status, 200);
    }
  ));
});

test("the window resets after ten minutes", async () => {
  const kv = fakeKV();
  const env = { ...ENV, CONTACT_RATE_LIMIT: kv };
  await withFetch(
    () => jsonResponse({ id: "ok" }),
    async () => {
      await withFixedNow(1_700_000_000_000, async () => {
        for (let i = 0; i < 5; i++) await onRequestPost(postFrom("203.0.113.20", VALID, env));
        assert.equal((await onRequestPost(postFrom("203.0.113.20", VALID, env))).status, 429);
      });
      await withFixedNow(1_700_000_000_000 + 601_000, async () => {
        assert.equal((await onRequestPost(postFrom("203.0.113.20", VALID, env))).status, 200);
      });
    }
  );
});

test("without the KV binding there is no counter and no false block", async () => {
  await withFixedNow(1_700_000_200_000, () => withFetch(
    () => jsonResponse({ id: "ok" }),
    async () => {
      for (let i = 0; i < 8; i++) {
        assert.equal((await onRequestPost(postFrom("203.0.113.30", VALID, ENV))).status, 200);
      }
    }
  ));
});

test("refused payloads do not use up the allowance", async () => {
  const kv = fakeKV();
  const env = { ...ENV, CONTACT_RATE_LIMIT: kv };
  await withFixedNow(1_700_000_300_000, () => withFetch(
    () => jsonResponse({ id: "ok" }),
    async () => {
      for (let i = 0; i < 10; i++) {
        assert.equal((await onRequestPost(postFrom("203.0.113.40", { name: "A" }, env))).status, 400);
      }
      assert.equal(kv.store.size, 0, "no counter is written for a rejected body");
      assert.equal((await onRequestPost(postFrom("203.0.113.40", VALID, env))).status, 200);
    }
  ));
});

test("the counter key holds a hash, not the client address", async () => {
  const kv = fakeKV();
  const env = { ...ENV, CONTACT_RATE_LIMIT: kv };
  await withFixedNow(1_700_000_400_000, () => withFetch(
    () => jsonResponse({ id: "ok" }),
    async () => {
      await onRequestPost(postFrom("203.0.113.55", VALID, env));
      const keys = [...kv.store.keys()];
      assert.equal(keys.length, 1);
      assert.ok(!keys[0].includes("203.0.113.55"), `key leaked the address: ${keys[0]}`);
      assert.match(keys[0], /^contact:\d+:[0-9a-f]{24}$/);
    }
  ));
});

test("a GitHub username is accepted and only used as reply_to when it is an email", async () => {
  await withFetch(
    () => jsonResponse({ id: "email-4" }),
    async calls => {
      await onRequestPost(post({ ...VALID, handle: "ada-lovelace" }));
      const body = JSON.parse(calls[0].init.body);
      assert.equal(body.reply_to, undefined);
      assert.match(body.text, /Reach me at: ada-lovelace/);
    }
  );
});
