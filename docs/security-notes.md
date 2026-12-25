# Security notes

This document states what the app actually enforces, what it deliberately does
not do, and what still needs a human decision before launch. If something here
disagrees with the code, the code is the bug.

---

## 1. Trust boundaries

| Boundary | Who can cross it | Mechanism |
| --- | --- | --- |
| Public pages | Anyone | Read-only queries that project explicit public fields from approved or published documents |
| Participant forms | Anyone, throttled | Server Actions → Zod → database after checks |
| Personal Wrapped | Holder of the link | 256-bit token, SHA-256 hash lookup, `noindex` |
| Ballot | Holder of a participant link | Token hash → profile → one vote per category |
| Admin desk | Signed-in admin with an active `admins` document | Signed JWT cookie + database re-check + role check on every page and action |
| Data export | Owner/admin | Authenticated route handler, audit entry |

MongoDB has no row-level security. Access control lives in the data layer:
admin reads go through `lib/data/admin.ts` after `requireAdminPage`, and public
reads are separate functions in `lib/data/campaign.ts` that name the fields they
return. Nothing imports the raw collections into a page.

---

## 2. What is enforced where

### Unique indexes (cannot be bypassed by a crafted request)

- `profiles.normalized_student_id` is unique: one entry per student.
- `submissions.profile_id` and `wrapped.profile_id` are unique: one entry and
  one card per participant.
- `wrapped.submission_id` and `wrapped.token_hash` are unique; the raw token is
  never stored.
- `nominations` unique on `(submission_id, category_id)`: one answer per
  category per entry.
- `votes` unique on `(voter_profile_id, category_id)`: one vote per participant
  per category.
- `admins.email`, `levels.code`, `categories.slug` are unique.
- A vote cannot name the voter as the nominee; the check runs in
  `lib/actions/voting.ts` before the insert.

### Server Actions

- Parse input with the shared Zod schema before touching the database. The same
  schema runs in the browser, so validation messages match.
- Questionnaire: honeypot field, minimum dwell time, connection rate limit,
  per-matric rate limit, Turnstile verification, duplicate check, and a
  compensating rollback across the four writes (profile, submission,
  nominations, wrapped card). MongoDB's free tier has no multi-document
  transactions, so each step is undone explicitly if a later one fails. The two
  limits count only completed submissions (30 per connection per hour, 3 per
  matric per hour), so a typo, photo error, duplicate or failed human check
  does not use up the allowance.
- Appreciation: honeypot, dwell time, rate limit, Turnstile, consent recorded
  only for public messages, private messages rejected from approval.
- Voting: campaign window, category window, category mode, nominee must be
  shortlisted in that category, token hash must resolve to a profile.
- Admin actions: `requireAdminAction([...roles])` before any write, then an
  audit entry with actor, action, entity and metadata.

### Public surfaces

Only these functions may be used by public pages:

- `getCampaignData` / `getCampaignSettings` / `getPublishedAnnouncements`
- `getPublicAppreciations` (visibility `public`, moderation `approved`)
- `getPublicNominees` (status `shortlisted`, active category)
- `getAwardResults` (global and per-category reveal rules both satisfied)
- `searchDirectory` (only when enabled, only names and levels)
- `getWrappedView` (token hash lookup)

Each maps documents to a narrow app type. `profiles`, `nominations`, `admins`
and the moderation fields of `appreciations` have no public type at all, so a
public page cannot accidentally render them.

Results require both the per-category flag and the global `results_visible` /
`results_revealed_at` settings, so setting a category flag early cannot leak
counts through the API.

---

## 3. Personal Wrapped links

- Generated with `randomBytes(32)` → base64url. That is 256 bits, twice the
  128-bit floor.
- Only `sha256(token)` is stored. A database dump does not reveal working links.
- The raw token appears only in: the confirmation page URL, the Wrapped page
  URL, and the message the participant copies. It is never logged. If you add
  logging, never include `params.token`.
- Wrapped pages set `robots: noindex, nofollow, nocache` and
  `Referrer-Policy: no-referrer`.
- Possession is authority. Anyone with the link can read the cards and vote. The
  UI says this plainly. Revocation today means disabling `wrapped_enabled`
  globally or deleting the document; per-link revocation is not built.

Known gap: a participant who loses the link cannot self-recover, because the
campaign team cannot read the hash back into a token. See
`docs/open-decisions.md`.

---

## 4. Privacy of questionnaire data

- Questionnaire answers live in `submissions` and `nominations`, readable only
  through the admin desk.
- Nominations are **not** auto-promoted. `nominees` is a separate collection. A
  public name requires an explicit admin action (`promoteNominationAction` or
  `createNomineeAction`), and both write an audit entry.
- The public nominees query only includes `status = 'shortlisted'`.
- Consent for public appreciation is stored as `consent_given_at` plus
  `consent_version`. Changing the consent wording means bumping
  `consent_version` in settings before publishing the change.
- `moderateAppreciationAction` refuses to approve a message whose visibility is
  `private`, even if the request is crafted.

---

## 5. Abuse controls

- Database-backed throttle (`request_throttle`), keyed by `bucket:ip_hash`. IPs
  are hashed with `THROTTLE_IP_SALT`; raw IPs are not stored. Each request
  counts existing timestamps in the window before writing a new one. The
  questionnaire uses a read-only check first and records a timestamp only after
  the submission is saved, at 30 completed entries per connection per hour and
  3 per matric per hour. Shared campus connections and retries after form errors
  are therefore not locked out by failed attempts.
- Directory search is throttled harder than submissions because it is
  unauthenticated and enumerable.
- Honeypot field (`company`) and a two-second minimum dwell time on both public
  forms.
- Cloudflare Turnstile on both forms when keys are configured. Without keys the
  check is skipped, which is fine locally and unacceptable publicly.
- CSV exports neutralise formula-leading cells and include a UTF-8 BOM.

Residual risk: a determined actor with many IPs can still submit multiple
entries under different student IDs. The unique student ID index stops the same
ID twice; it does not prove the ID belongs to the person. That is a deliberate
trade to avoid OTP friction, and it is documented as an open decision.

Two requests can race the throttle and both be allowed, which may let one extra
request through. Closing that gap needs a unique-index trick or a counter
document; it was not worth the extra failure mode for this campaign size.

---

## 6. Admin surface

- Sign-in is email + password against the `admins` collection. No public
  sign-up, no OAuth providers.
- Passwords are bcrypt hashes with cost 12, capped at 72 characters (bcrypt's
  limit). Plain passwords are never stored, logged, or returned by any query.
- A wrong password and an unknown email return the same message. The unknown
  email path still runs a bcrypt comparison against a dummy hash so the
  response time does not reveal whether the account exists.
- The session is a JWT (HS256, `AUTH_SECRET`) in an `httpOnly`, `SameSite=Lax`
  cookie, `Secure` in production, valid for 12 hours.
- `getCurrentAdmin` re-reads the `admins` document on every request, so
  deactivating an account ends access immediately instead of waiting for the
  cookie to expire.
- Middleware only checks the cookie signature and redirects. It is a
  convenience, not the gate. Every admin page and action re-checks the role.
- Roles: `owner` (settings, admins, everything), `admin` (content, awards,
  voting, analytics, export), `moderator` (submissions, nominations,
  appreciations).
- The last active owner cannot be deactivated or demoted by the UI.
- `DEV_ADMIN_BYPASS` only works when `NODE_ENV !== "production"`. It grants a
  synthetic owner with no database access; every query still returns empty.
- Audit log is append-only in practice: the app never updates or deletes
  documents, and only owners can read it in the UI.

Rotation: changing `AUTH_SECRET` invalidates every existing session. Changing a
password today means the owner adds the account again under the same email, or
runs a small script; a "change my password" screen is not built.

---

## 7. Headers and transport

`next.config.ts` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options:
DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and a restrictive
`Permissions-Policy`. Vercel terminates TLS; HSTS is provided by the platform
for custom domains (confirm after the domain is attached).

Not implemented: a full Content-Security-Policy. Turnstile and Next's inline
bootstrap scripts make a strict policy a separate piece of work. If you add one,
allow `https://challenges.cloudflare.com` for `script-src` and `frame-src`.

---

## 8. Retention and deletion

Settings hold `retention_days_after_campaign` (default 90). Nothing deletes
automatically; deletion is a deliberate operation with a record.

Run after the retention window, from a machine with `MONGODB_URI` set, as a
small Node script (order matters less than in SQL, but do it in this order so a
failure leaves no dangling references):

```js
const db = client.db(process.env.MONGODB_DB);

await db.collection("votes").deleteMany({});
await db.collection("nominees").deleteMany({});
await db.collection("nominations").deleteMany({});
await db.collection("wrapped").deleteMany({});
await db.collection("appreciations").deleteMany({});
await db.collection("submissions").deleteMany({});
await db.collection("profiles").deleteMany({});

// Expired throttle rows are not personal data, but there is no reason to keep them.
await db.collection("request_throttle").deleteMany({
  created_at: { $lt: new Date(Date.now() - 7 * 86_400_000) },
});
```

Then record the action in `audit_logs` (or keep a signed note outside the app).

Decisions left open: whether `audit_logs` and `announcements` are retained
longer than participant data, and whether aggregate counts may be kept. See
`docs/open-decisions.md`.

---

## 9. Deliberately out of scope

- Real-time chat or direct messaging between participants
- A social feed, likes, or follower graph
- AI analysis of nominations or messages
- Native mobile apps
- Additional auth providers
- Payment or ticketing

Adding any of these changes the privacy story and needs a new consent version.

---

## 10. Pre-launch security checklist

1. `MONGODB_URI` and `AUTH_SECRET` set in Vercel, never in `NEXT_PUBLIC_*`.
2. Atlas network access restricted to what Vercel needs, not `0.0.0.0/0`.
3. Turnstile keys configured and verified in production mode.
4. `THROTTLE_IP_SALT` set to a long random value.
5. `DEV_ADMIN_BYPASS` and `OWNER_*` absent from production environment variables.
6. At least two active owners exist.
7. Spot check: signed out, `/admin` redirects to `/admin/login`; the login
   form rejects a wrong password with no hint about the email.
8. Wrapped page shows `noindex` and sends no referrer.
9. Export CSV opens in a spreadsheet with names intact and no formula execution.
10. Retention window agreed with the association and recorded in settings.
