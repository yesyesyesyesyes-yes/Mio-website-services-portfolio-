# Phase 4 — Backend preparation

**Date:** 5 December 2026
**Branch:** `freebuff/08647c81c32b63c6a6971730`
**Status:** design document only. No backend code beyond the existing
`functions/api/contact.js` was written in this phase, and nothing was deployed.

The brief says to prepare for the backend only once the frontend is stable, and not to
implement services before the requirements are established. This file establishes them:
which features genuinely need a server, what the contracts look like, what data has to be
stored, and where the security boundaries fall.

---

## 1. Where the frontend stands

| Fact | Consequence for the backend |
| --- | --- |
| No build step, no framework, five static pages and fourteen self-contained demos | Every page is a static asset; the only server surface is `functions/api/*` on Cloudflare Pages. A backend must not assume a bundler. |
| `functions/api/contact.js` already validates content type, body size, payload shape and field lengths, and returns a documented set of status codes | It is the reference for every new endpoint: same envelope, same defensive order (type → size → parse → validate → act). |
| Nothing persists outside `localStorage` in existing demos | Any feature that claims to sync, share or survive a device is a backend feature. Anything else should stay client-side. |
| Demos are single-folder and independent | A backend-dependent feature gets its own folder and degrades honestly when the API is absent — the existing pattern is the GitHub-issue fallback on the contact form. |
| Languages: eight UI locales exist for pages, but demos are English-only | Server-generated text (errors, emails) should be English with stable codes; the client owns presentation strings. |

---

## 2. Feature triage

Verdict per shortlisted feature. "Client-only" means a server would add nothing but a
storage bill; "Needs backend" means the feature is a lie without persistence or a server-side
capability.

| # | Feature | Verdict | Reason |
| --- | --- | --- | --- |
| 1 | Code Playground | Client-only (with caveat) | Can run JS/HTML/CSS in a sandboxed `<iframe>` with `sandbox="allow-scripts"`, no `allow-same-origin`. A server would be needed only for shareable permalinks. |
| 2 | REST API Tester | Client-only with a proxy caveat | `fetch` from the browser hits CORS for arbitrary APIs; a proxy is the honest fix. That proxy is an SSRF surface (§8.2) and should be limited to an allow-list or dropped. |
| 3 | JSON Workbench | **Built** — client-only | Correct as shipped. |
| 4 | CSS Visual Laboratory | Client-only | Pure DOM/CSS. |
| 5 | Regex Playground | **Built** — client-only | Correct as shipped; no server-side regex without a timeout boundary. |
| 6 | Markdown Studio | Client-only | Parsing and preview are local. A share link would need storage. |
| 7 | Focus Workspace | Client-only | Timer + task list in `localStorage`; sync is optional and not part of a first version. |
| 8 | Knowledge Vault | **Needs backend** | Notes must survive a device and be readable offline-after-sync; search across notes is the point. |
| 9 | Project Board | **Needs backend** for shared boards | A single-user board is `localStorage`; "shared" is the feature. |
| 10 | Habit Tracker | **Needs backend** for multi-device | Same reasoning; local-only is a valid first cut (the tasks demo already does it). |
| 11 | File Inspector | Client-only | Files are read with `File`/`Blob` in the browser; uploading is a privacy downgrade. |
| 12 | Personal Command Center | **Needs backend** | It aggregates other sources; the aggregation is server work (or client calls to each API, with the CORS problem again). |
| 13 | Audio Visualizer | Client-only | Web Audio + Canvas. |
| 14 | Typography Studio | Client-only | Local rendering. Font *files* would add ~MBs to the repo; system stacks avoid that. |
| 15 | Palette Architect | **Built** — client-only | Correct as shipped. |
| 16 | Pixel Art Studio | Client-only | Canvas + `localStorage`/PNG export. |
| 17 | Data Visualization Lab | Client-only | CSV/JSON in, SVG out. |
| 18 | Mind Map Builder | Client-only for v1 | Persistence via export/import file. Sync is later. |
| 19 | Virtual Terminal | **Needs backend, and should stay fake** | A real shell reachable from the internet is a remote-code-execution endpoint. The responsible version is a simulated shell over a fixed command set. See §8.5. |
| 20 | Collaborative Whiteboard | **Needs backend + realtime** | Multi-user state requires a server (WebSocket/Durable Object) and conflict handling. |
| 21 | Website Monitor | **Needs backend** | Checking a URL on a schedule from the browser is impossible when the tab is closed; outbound fetches from the server raise SSRF concerns (§8.2). |
| 22 | Authentication Lab | **Needs backend** | It exists to demonstrate auth; faking it with `localStorage` teaches the wrong lesson. |
| 23 | Database Explorer | **Needs backend**, sandboxed | Must query a disposable, per-session database, never the site's own. See §8.4. |
| 24 | Web Performance Lab | **Needs backend** for field data | Lab measurements are local; a shared corpus needs ingestion and aggregation. |

**Sequencing recommendation** (smallest useful slice first):

1. Rate limiting on `/api/contact` (no new UI, closes the largest existing risk).
2. **Knowledge Vault** — one user, D1, plain notes; exercises auth, CRUD, validation and
   offline handling with the least surface area.
3. **Authentication Lab** — reuses the same session plumbing and is a natural demo of it.
4. **Project Board** — shared rows, optimistic concurrency, membership checks.
5. **Website Monitor** — first outbound-fetch feature; do it only with the SSRF rules in §8.2.
6. **Collaborative Whiteboard** — last: realtime, presence and conflict resolution are the
   largest design and testing cost.

---

## 3. Conventions for every new endpoint

Inherited from `functions/api/contact.js`:

1. **JSON only.** `Content-Type: application/json; charset=utf-8` required → otherwise `415`.
   This also means a cross-origin HTML form cannot post without a preflight.
2. **Body cap before parsing.** Read text, measure `TextEncoder` byte length, refuse over the
   cap (`413`) before `JSON.parse`. Contact uses 16 KB; new endpoints 64 KB except the vault
   (128 KB, notes are longer).
3. **Shape before fields.** `null`, arrays and primitives are `400 invalid_payload` before any
   property is read.
4. **Field validation with codes.** Each failure returns one of a fixed set of codes; the
   client maps codes to translated strings. No server-side copy in the response beyond a
   human-readable `message` for developers.
5. **Same envelope.** Success: `{ ok: true, ... }`. Failure: `{ ok: false, error: "<code>" }`
   with an HTTP status. Provider bodies, stack traces and SQL errors never reach the client.
6. **UTF-8 byte lengths**, not character counts, for every stored limit.
7. **Idempotency.** Mutations accept an optional `Idempotency-Key`; the server stores the key
   with the response for 24 h so a retry cannot double-write.

Status codes: `200` success, `201` created, `204` deleted, `400` validation, `401`
unauthenticated, `403` not the owner, `404` missing, `409` conflict/version mismatch,
`413` too large, `415` wrong content type, `429` rate limited, `500` internal, `502`
upstream failure, `503` not configured.

---

## 4. Endpoint contracts

Only the ones that need a server. Each is written as the client would see it.

### 4.1 Session and identity

```
GET  /api/session          → { ok, user: { id, handle, createdAt } | null, csrf: "<token>" }
POST /api/auth/start       { email }        → 202 { ok }            (sends a code; always 202)
POST /api/auth/verify      { email, code }  → { ok, user }          (sets HttpOnly session cookie)
POST /api/auth/signout     (CSRF token)     → { ok }
```

- `202` for `start` regardless of whether the address exists — no account enumeration.
- Code: 6 digits, 10-minute TTL, 5 attempts, single use, stored hashed (§9).
- Session: opaque random 32-byte id, `HttpOnly; Secure; SameSite=Lax; Path=/`, 30-day
  rolling expiry, server-side revocation list in KV.

### 4.2 Knowledge Vault

```
GET    /api/vault/notes?cursor=&limit=50       → { ok, notes: [Note], nextCursor }
POST   /api/vault/notes     { title, body, tags }   → 201 { ok, note }
GET    /api/vault/notes/:id                     → { ok, note }
PATCH  /api/vault/notes/:id { title?, body?, tags?, version } → { ok, note }
DELETE /api/vault/notes/:id { version }         → 204
GET    /api/vault/search?q=                     → { ok, hits: [{ id, title, excerpt }] }
```

`Note = { id, title, body, tags: string[], version, createdAt, updatedAt }`.
`version` increments on every write; a PATCH with a stale version is `409`, which is how the
client resolves two tabs editing the same note.

### 4.3 Project Board

```
GET    /api/boards                       → { ok, boards: [{ id, name, role, updatedAt }] }
POST   /api/boards        { name }       → 201 { ok, board }
GET    /api/boards/:id                   → { ok, board: { ..., columns: [ ... cards ] } }
POST   /api/boards/:id/cards  { columnId, title, notes?, order }  → 201 { ok, card }
PATCH  /api/boards/:id/cards/:cardId { title?, notes?, columnId?, order?, version } → { ok, card }
DELETE /api/boards/:id/cards/:cardId { version } → 204
POST   /api/boards/:id/members { email, role }   → 201 (owner only)
```

Membership is checked on every request; `role` is `owner | editor | viewer`. Ordering uses
sparse integers (1000, 2000, …), rebalanced server-side when a gap closes to 1.

### 4.4 Website monitor

```
GET    /api/monitor/targets              → { ok, targets: [{ id, url, interval, paused }] }
POST   /api/monitor/targets { url, interval } → 201 { ok, target }
GET    /api/monitor/targets/:id/checks?limit=100 → { ok, checks: [{ at, status, ms, changed }] }
DELETE /api/monitor/targets/:id          → 204
```

Checks run in a scheduled Worker (Cron Trigger), not on request. Every outbound request is
made with the SSRF rules in §8.2.

### 4.5 Performance corpus (optional)

```
POST /api/perf/samples { url, metrics: { lcp, cls, inp, ttfb }, ua? } → 202 { ok }
GET  /api/perf/summary?url=                                          → { ok, p50, p75, n }
```

Samples are anonymous and aggregated; no cookie, no IP stored (§9).

### 4.6 Realtime (whiteboard)

```
POST /api/realtime/ticket { roomId }  → { ok, ticket, expiresAt }
WS   /api/realtime?ticket=...         (server upgrades)
```

The ticket is single-use, 30 seconds, and binds `userId` + room + capability. The client
never chooses its own userId. Authoritative board state lives in D1; the socket carries
ephemeral deltas and presence, and a reload always reconciles from storage.

---

## 5. Data model (D1 / SQLite)

Draft schema. Every table gets `created_at`/`updated_at` as ISO-8601 UTC text.

```sql
CREATE TABLE users (
  id            TEXT PRIMARY KEY,           -- random 16-byte hex, never the email
  handle        TEXT NOT NULL UNIQUE,        -- display handle, 3-32 chars
  email         TEXT NOT NULL UNIQUE,        -- lowercased, for sign-in only
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);

CREATE TABLE login_codes (
  email_hash    TEXT PRIMARY KEY,            -- sha256(email + pepper)
  code_hash     TEXT NOT NULL,               -- sha256(code + email_hash)
  expires_at    TEXT NOT NULL,
  attempts      INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE sessions (
  id            TEXT PRIMARY KEY,            -- random 32-byte hex, hashed before storage
  user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at    TEXT NOT NULL,
  expires_at    TEXT NOT NULL,
  revoked_at    TEXT
);

CREATE TABLE notes (
  id            TEXT PRIMARY KEY,
  user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title         TEXT NOT NULL,
  body          TEXT NOT NULL,
  tags          TEXT NOT NULL DEFAULT '[]',  -- JSON array, validated on write
  version       INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);
CREATE INDEX notes_user_updated ON notes(user_id, updated_at DESC);

CREATE TABLE boards (
  id         TEXT PRIMARY KEY,
  owner_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE board_members (
  board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  user_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role     TEXT NOT NULL CHECK (role IN ('owner','editor','viewer')),
  PRIMARY KEY (board_id, user_id)
);

CREATE TABLE cards (
  id         TEXT PRIMARY KEY,
  board_id   TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  column_id  TEXT NOT NULL,                  -- 'todo' | 'doing' | 'done' | custom
  title      TEXT NOT NULL,
  notes      TEXT NOT NULL DEFAULT '',
  position   INTEGER NOT NULL,
  version    INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX cards_board ON cards(board_id, column_id, position);

CREATE TABLE monitor_targets (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  url        TEXT NOT NULL,
  interval   INTEGER NOT NULL CHECK (interval BETWEEN 300 AND 86400),
  paused     INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE monitor_checks (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  target_id  TEXT NOT NULL REFERENCES monitor_targets(id) ON DELETE CASCADE,
  checked_at TEXT NOT NULL,
  status     INTEGER,
  duration_ms INTEGER,
  changed    INTEGER NOT NULL DEFAULT 0,
  error      TEXT                            -- code only, never the provider body
);
CREATE INDEX monitor_checks_target ON monitor_checks(target_id, checked_at DESC);
```

Deliberately **not** stored: raw request bodies, IP addresses, user-agent strings, email
content, provider responses. `notes.body` is the only free-text column, and it is stored as
plain text and escaped at render time — no HTML.

---

## 6. Validation rules

| Field | Rule | Failure code |
| --- | --- | --- |
| `email` | 3–254 bytes, single `@`, ASCII domain with a dot, lowercased before use | `invalid_email` |
| `code` | exactly 6 digits | `invalid_code` |
| `handle` | 3–32 chars, `[a-z0-9_-]`, not a reserved word (`api`, `admin`, …) | `invalid_handle` |
| `title` | 1–200 bytes after trim and control-character stripping | `invalid_title` |
| `body` | 0–64 000 bytes, control characters except `\n`/`\t` stripped | `invalid_body` |
| `tags` | array of ≤10 strings, each 1–32 chars, lowercased, deduplicated | `invalid_tags` |
| `version` | positive integer matching the stored row | `version_conflict` (409) |
| `url` (monitor) | `https:` only, no credentials, no IP literals, no `.local`/private suffixes, ≤2048 bytes | `invalid_url` |
| `interval` | 300–86 400 seconds | `invalid_interval` |
| `cursor` | opaque base64url, ≤256 bytes | `invalid_cursor` |
| Any id in a path | 8–64 hex chars | `invalid_id` |

Pattern reuse: `functions/api/contact.js` already strips control characters and trims
before composing; the same helper should move to a shared module when a second endpoint
needs it, rather than being copy-pasted a fourth time.

---

## 7. Authentication and authorisation

- **Who:** one account type. No roles beyond board membership. No admin panel.
- **How:** email code → session cookie. Cheaper to get right than passwords, and there is
  nothing to leak in a breach.
- **Authorisation:** every query that touches user data filters by `user_id` from the
  session — never by an id supplied in the body. For boards, the membership row is checked
  first and the role decides whether the mutation is allowed.
- **CSRF:** `SameSite=Lax` cookie plus a per-session `csrf` token required on every
  non-GET request, and an `Origin` check that must match the deployment origin.
- **Session storage:** KV with a TTL, so revocation is immediate and no cron is needed.
- **No client-side secrets.** The browser receives `user`, never a token it can replay
  against another origin.

---

## 8. Security boundaries and threat model

### 8.1 The general boundary

The browser is untrusted: every field is re-validated server-side, every id is re-checked
for ownership, and every response is limited to what the caller may see. Errors are codes;
details go to the server log only.

### 8.2 SSRF — Website Monitor and the REST proxy

An endpoint that fetches a user-supplied URL can be pointed at `http://169.254.169.254/`,
`http://localhost:8787/`, or an internal hostname. Rules, all enforced before the request:

1. Scheme must be `https:` (or `http:` only if explicitly allowed later).
2. Host must resolve to a public address — resolve first, reject loopback, private
   (10/8, 172.16/12, 192.168/16), link-local, CGNAT, multicast, and IPv6 equivalents,
   including IPv4-mapped forms.
3. No credentials in the URL, no non-standard ports (443 only).
4. Redirects are followed manually, maximum 3, re-validating each hop.
5. Response capped (1 MB) and time-limited (10 s); the body is not stored — only status,
   duration and a content hash.
6. Re-check the resolved address at connection time where the platform allows it, to close
   DNS-rebinding races.

If those rules cannot be enforced on the platform, **the feature should not ship** — a
best-effort SSRF filter is worse than no feature.

### 8.3 Injection

- All SQL uses bound parameters; no string concatenation, including `ORDER BY` (sort keys
  come from an allow-list).
- Notes are stored as text and escaped at render; the client never uses `innerHTML` for
  user content. The tools built in Phase 2 already follow this: the JSON tree and regex
  highlighter build DOM nodes, not markup strings.
- CSV export is client-side, so it cannot be used to inject a formula into someone else's
  spreadsheet by way of a shared server record.

### 8.4 Database Explorer

The only safe version queries a **disposable per-session database** created from a fixture,
with a read-only connection, a statement timeout, a row cap and no `ATTACH`/`PRAGMA`
access. The site's own D1 database is never reachable from this feature; the Worker that
serves it has no binding to it.

### 8.5 Virtual Terminal

A real shell is remote code execution. The version worth building is a simulated shell over
a fixed command table (`ls`, `cat`, `cd`, `help`) against a virtual filesystem held in
memory. Even then the command table must be an allow-list, not a parser.

### 8.6 Denial of service

- Body caps and field caps everywhere (as contact already does).
- Rate limits per IP and per user (§10).
- Server-side regex is **not** offered anywhere; the client-side tool caps its input and
  says so.
- Monitor checks are scheduled, not user-triggered, and per-target intervals are floored at
  5 minutes.
- Realtime rooms cap message rate and payload size at the socket layer.

### 8.7 Data exposure

- No secrets in the repo; keys live in the Pages project environment.
- Provider error bodies never reach the client (contact already does this).
- Logs exclude email bodies, note contents, cookies and IPs (§11).
- Deleting an account cascades: notes, boards, membership rows, targets, sessions.

---

## 9. Storage, retention and privacy

| Data | Store | Retention |
| --- | --- | --- |
| Users, notes, boards, cards | D1 | Until the user deletes them |
| Sessions | KV, TTL | 30 days rolling; revoked immediately on sign-out |
| Login codes | KV, TTL | 10 minutes, deleted on success or after 5 attempts |
| Monitor checks | D1 | 90 days, then pruned by a scheduled job |
| Perf samples | D1 (aggregated) | 180 days, no identifiers |
| Rate-limit counters | KV, TTL | Window length (60 s / 1 h) |
| Contact submissions | Not stored | Forwarded to email; nothing is written down |

No analytics, no third-party scripts, no cookies beyond the session. The privacy section of
`README.md` already states this for the static site and must be updated with the same
clarity when a backend ships.

---

## 10. Rate limiting

The contact endpoint has none today — the largest open risk in `AUDIT_REPORT.md` §4. Design
that covers it and the new endpoints:

| Scope | Limit | Storage |
| --- | --- | --- |
| `POST /api/contact` per IP | 3 / 10 min, 10 / day | KV counter, TTL window |
| `POST /api/auth/start` per IP | 5 / hour; per email 3 / hour | KV |
| `POST /api/auth/verify` per email | 5 attempts per code | KV (already part of the code record) |
| Authenticated writes per user | 60 / min | KV, sliding window |
| `GET` reads per user | 300 / min | KV |
| Monitor targets per user | 10 active | D1 check, not a counter |

Implementation notes: a fixed-window counter in KV is enough at this scale; a race can let a
few extra requests through, which is acceptable. If KV is unavailable, fail **closed** on
`/api/auth/*` and **open** on reads, with a logged warning — a broken limiter must not take
the site down. A Cloudflare WAF rule on `/api/contact` is the belt to this braces and is
worth adding on day one because it costs no code.

---

## 11. Logging and error handling

- One line per request: timestamp, method, route, status, duration, a hashed IP prefix, and
  the error code. No bodies, no emails, no note text, no cookies.
- Provider failures log status + provider error code only; the response says `send_failed`
  or `upstream_failed`.
- Client errors (`4xx`) are expected noise, not alerts. `5xx` should alert.
- The client distinguishes: offline (`navigator.onLine === false`), timeout (client-side
  abort at 10 s), rate limited (`429` + `Retry-After`), and generic failure. Each gets its
  own message and, where possible, a fallback — the contact form's GitHub-issue fallback is
  the model.

---

## 12. Frontend integration requirements

Before any of this is built, each backend feature needs these states designed, because they
are where "genuinely functional" is won or lost:

1. **Signed out** — the feature explains what signing in adds, and keeps whatever works
   locally (the task board already works with no account).
2. **Empty** — a real empty state, not a spinner forever.
3. **Loading** — a skeleton or a status line, with the controls disabled rather than
   silently failing.
4. **Error** — the error code mapped to a sentence, a retry button, and the data the user
   typed still on screen.
5. **Offline** — queued writes or an explicit "not saved" banner. Silently losing a note is
   the worst outcome available.
6. **Conflict** — `409` shows both versions or asks which to keep; it never overwrites.
7. **No backend present** — a static deployment without Functions must still render the
   demo and say that saving needs the API (the pattern used by the GitHub feed and the
   contact fallback).

For every demo, the same rules as the existing ones: self-contained folder, inline CSS,
no build step, and a visible note when something is simulated rather than real.

---

## 13. Open questions and blockers

| Item | Blocked on |
| --- | --- |
| Anything actually deployed | A Cloudflare Pages project and an account the operator controls. Nothing in this repository can create them. |
| Real email | `RESEND_API_KEY`, `CONTACT_TO`, optional `CONTACT_FROM`, as documented in `BACKEND.md`. |
| D1, KV, Cron, Durable Objects | Provisioning on that Pages project. The design above assumes they exist; it does not assume they exist yet. |
| Rate limiting "now" | Even without KV, a WAF rule can be added in the dashboard today. |
| Account model | Decision needed: single user (this is a portfolio) or open sign-up. The contracts above work for both, but the abuse plan differs. |
| Email-code delivery | Needs the same Resend account as the contact form; codes and contact mail must not share a rate-limit bucket. |
| Backup/export | Not designed yet. A per-account "export my data as JSON" endpoint should ship with the first stored feature, not after. |

---

## 14. Summary

Three features were built and refined entirely in the browser, because they needed nothing
else. Ten features genuinely need a server; this document gives them contracts, a schema,
validation rules, an auth model, a threat model and a rate-limit plan, in the order they
should be built. Nothing here has been deployed, and nothing here should be started before
the operator decides the account model and provides the Pages project.
