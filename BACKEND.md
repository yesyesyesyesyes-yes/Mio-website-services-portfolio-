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