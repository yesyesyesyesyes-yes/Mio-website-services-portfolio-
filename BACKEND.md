# Backend — Phase 1: contact form email

The portfolio is migrating from a static-only site to Cloudflare Pages + Pages
Functions. Phase 1 replaces the GitHub-issue-draft contact flow with a real
email sent through Resend.

## Files added
- `functions/api/contact.js` — Cloudflare Pages Function (POST /api/contact).
- `js/contact.js` — now POSTs the validated payload to `/api/contact`.
- `js/i18n.js` + `js/locales/*.js` — status messages updated for send success/failure.

## Required setup (one-time)

1. **Cloudflare Pages project**
   - Create a Pages project connected to this repo (or upload the static files).
   - Build command: none (static). Output directory: `/` (root).
   - Pages Functions are auto-detected from the `functions/` directory.

2. **Resend account + API key**
   - Sign up at https://resend.com, create an API key.
   - (Optional) verify a sending domain; otherwise use `onboarding@resend.dev`.

3. **Environment variables** (Cloudflare Pages → Settings → Environment variables)
   - `RESEND_API_KEY` — your Resend API key (secret).
   - `CONTACT_TO` — the email address that receives enquiries.
   - `CONTACT_FROM` — (optional) verified sender, e.g. `Portfolio <hello@yourdomain.com>`.

4. **(Optional) KV namespace for rate limiting**
   - Create a KV namespace (`npx wrangler kv namespace create CONTACT_RATE_LIMIT`).
   - Bind it to the Pages project as `CONTACT_RATE_LIMIT` (Settings → Functions →
     KV namespace bindings) for both Preview and Production.
   - Without the binding the endpoint still validates and sends; it just has no
     counter, and only the WAF rule below limits abuse.

5. **Deploy** and submit a test message; confirm the email arrives.

## Response contract

`POST /api/contact` always answers JSON. The frontend treats any non-2xx
response as "use the GitHub issue draft", so the exact code only matters for
debugging:

| Status | `error` | When |
| --- | --- | --- |
| 200 | — | Resend accepted the message |
| 400 | `invalid_json` | The body is not parseable JSON |
| 400 | `invalid_payload` | Parsed JSON that is not an object (e.g. `null`, `[]`) |
| 400 | `name` / `message` | A required field is missing or too short |
| 413 | `payload_too_large` | Body over 16 KB |
| 415 | `unsupported_media_type` | `Content-Type` is not `application/json` |
| 429 | `rate_limited` | More than five accepted briefs from one client in ten minutes; includes `Retry-After` |
| 502 | `send_failed` | Resend rejected the send; the provider body is logged, never returned |
| 503 | `not_configured` | `RESEND_API_KEY` or `CONTACT_TO` is unset |

## Abuse protection

In place now:

- A JSON-only content type, so a foreign page cannot post here with a simple
  HTML form.
- A 16 KB body cap and length limits on every field.
- A hidden honeypot field in the form.
- A fixed-window counter in the optional `CONTACT_RATE_LIMIT` KV namespace:
  five accepted briefs per client per ten minutes, then `429` with
  `Retry-After`. Only accepted briefs count — invalid payloads are refused
  before the counter is touched.

The counter key is `contact:<window>:<sha256(window:ip)[0..12]>`. The IP comes
from `CF-Connecting-IP`, is never stored raw, and the key expires with the
window. KV is eventually consistent, so simultaneous requests can slightly
exceed the limit; treat this as a speed bump, not an exact quota.

Two limits are deliberate:

- **No binding, no limit.** If the namespace is not bound the endpoint behaves
  exactly as it did before, rather than failing closed on a project that has not
  been given one.
- **No IP, one shared bucket.** A request without `CF-Connecting-IP` is counted
  as `unknown`, so it shares an allowance rather than bypassing the limit.

For a hard limit independent of application code, add a Cloudflare WAF
rate-limiting rule on `/api/contact` as well. The two compose fine; the WAF rule
still applies when the Function is not reached.

## Local development
```
npm install
npx wrangler pages dev .   # serves static files + functions on localhost:8788
```
Then open http://localhost:8788/contact.html and submit a test message.

## Roadmap
- **Phase 1 (done):** contact form → email via Resend.
- **Phase 2:** real persistence for demos (tasks/expenses/cart) — needs auth + a database (Cloudflare D1). Requires choosing an auth approach (Freebuff Sign-in, or a third-party like Clerk/Auth.js).
- **Phase 3:** admin/CMS for editing site content without redeploying.
- **Phase 4:** analytics (Plausible/Umami or Cloudflare Web Analytics).

Each phase needs its own go-ahead before starting, since each adds accounts, keys, and hosting complexity.