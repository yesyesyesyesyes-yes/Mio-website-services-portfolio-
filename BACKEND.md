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

4. **Deploy** and submit a test message; confirm the email arrives.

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
| 502 | `send_failed` | Resend rejected the send; the provider body is logged, never returned |
| 503 | `not_configured` | `RESEND_API_KEY` or `CONTACT_TO` is unset |

## Abuse protection

There is no rate limiting yet: Pages Functions have no built-in counter and
this project has no KV or D1 binding. What is in place now is a JSON-only
content type (a foreign page cannot post with a simple form), a 16 KB body
cap, a hidden honeypot field in the form, and length limits on every field.

Before treating the inbox as public, add one of:

- a Cloudflare WAF rate-limiting rule on `/api/contact`, or
- a D1/KV counter keyed by a hashed client IP (from `CF-Connecting-IP`).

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