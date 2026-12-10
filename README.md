# Friendship Wrapped 2026

A mobile-first campaign site for LAUMSA medical students: a short questionnaire,
private nominations, a consented appreciation wall, twelve friendship awards
with optional public voting, personal downloadable Wrapped cards, and a
role-based admin desk.

Built as a single Next.js app on Vercel with MongoDB Atlas for data and
built-in email/password admin sign-in. No separate backend.

---

## What is in here
just note
| Area | Route | Notes |
| --- | --- | --- |
| Landing | `/` | Campaign pitch, awards preview, deadlines, announcements, FAQ |
| Take part | `/participate`, `/participate/form` | Three-step questionnaire with a review step |
| Entry confirmation | `/participate/success` | One-time display of the personal Wrapped link |
| Find my Wrapped | `/wrapped` | Paste a link or full URL |
| Personal cards | `/wrapped/[token]` | Private, `noindex`, `no-referrer`, PNG export |
| Awards | `/awards`, `/awards/[slug]` | Shortlists, voting, revealed results |
| Appreciation wall | `/appreciation`, `/appreciation/submit` | Public wall plus private or public message form |
| Announcements | `/announcements` | Published campaign updates |
| Privacy | `/privacy` | Plain-language data note driven by settings |
| Admin | `/admin/*` | Overview, submissions, nominations, appreciations, awards, voting, analytics, announcements, settings |
| CSV export | `/api/admin/submissions/export` | Authenticated, filtered, formula-injection safe |

The admin area lives under `app/admin/(dashboard)` so the guarded layout does
not wrap `/admin/login`.

---

## Stack

- Next.js 15.5 (App Router, Server Actions, async `params`/`searchParams`)
- TypeScript in strict mode
- Tailwind CSS v4 with `@theme` tokens
- MongoDB Atlas (driver, not an ORM). Cards are rendered and exported in the
  browser. Photos are compressed and metadata-stripped in the browser, then
  stored inline in the Wrapped and nomination documents; there is no external
  file bucket. Images are data URLs, so keep them small (the browser targets
  under 400 KB each, with a 1 MB server-side limit).
- Admin auth is built in: bcrypt password hashes in the `admins` collection and
  a signed JWT session cookie (`jose`).
- React Hook Form + Zod (the same schemas run in the browser and on the server)
- Lucide icons, html-to-image for PNG export, Recharts for admin charts
- Vercel for hosting

---

## Local setup

```bash
npm install
cp .env.local.example .env.local   # then fill in values
npm run db:setup                   # indexes, reference data, first owner
npm run dev
```

`npm run db:setup` needs `MONGODB_URI`. To create the first owner in the same
run, also set `OWNER_EMAIL`, `OWNER_PASSWORD` and optionally `OWNER_NAME`
(Windows PowerShell):

```powershell
$env:OWNER_EMAIL="you@example.com"; $env:OWNER_PASSWORD="a-long-password"; npm run db:setup
```

Without MongoDB values the app runs in **preview mode**:

- Reference categories and levels render from `lib/data/reference.ts`
- Every public page works and can be reviewed
- Forms validate but refuse to submit, with a visible banner
- No fake people, messages, results or metrics are ever shown
- `DEV_ADMIN_BYPASS=true` in `.env.local` opens the admin shell for layout review
  (development only; the guard checks `NODE_ENV`)

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | Yes | Atlas connection string |
| `MONGODB_DB` | Yes | Database name, e.g. `friendship_wrapped` |
| `AUTH_SECRET` | Yes | Signs the admin session cookie. 32+ random characters. |
| `NEXT_PUBLIC_SITE_URL` | Production | Absolute URL used in the Wrapped link |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Recommended | Cloudflare Turnstile widget |
| `TURNSTILE_SECRET_KEY` | Recommended | Server verification of the token |
| `THROTTLE_IP_SALT` | Recommended | Salt for hashed IP rate-limit keys |
| `DEV_ADMIN_BYPASS` | Local only | `true` opens `/admin` without auth in development |

`OWNER_EMAIL`, `OWNER_PASSWORD` and `OWNER_NAME` are read only by
`scripts/mongo-setup.mjs`. Never add them to Vercel.

If the Turnstile keys are absent, the widget is not rendered and the server
skips the human check. That is acceptable for local work and **not** for a
public launch.

---

## Database

MongoDB Atlas, one database (`MONGODB_DB`), fourteen collections:

| Collection | Holds |
| --- | --- |
| `admins` | Email, bcrypt hash, role, active flag |
| `levels` | Academic levels (100-600) |
| `categories` | The twelve awards and their voting rules |
| `profiles` | Participant identity (private) |
| `submissions` | One entry per participant |
| `nominations` | Private answers, one per category per entry |
| `nominees` | Public shortlist, created by promotion only |
| `appreciations` | Messages with consent and moderation state |
| `votes` | One vote per participant per category |
| `wrapped` | Slide payload, token hash, view count |
| `announcements` | Published updates |
| `settings` | Key/value campaign configuration |
| `audit_logs` | Append-only admin trail |
| `request_throttle` | Rate-limit timestamps |

Run `npm run db:setup` once. It creates indexes, seeds reference data and, if
credentials are provided, the first owner. It is safe to re-run: seeding uses
`$setOnInsert` and never overwrites edits made in `/admin/settings`.

Duplicate and integrity rules live in unique indexes, not only in the UI:

- one profile per normalised student ID
- one submission and one Wrapped card per profile
- one nomination per entry per category
- one vote per participant per category
- one admin per email, one award per slug, one level per code
- Wrapped link token hash must be unique

There are no row-level security policies. MongoDB has no equivalent, so access
control moved into the data layer: every admin read goes through
`lib/data/admin.ts` after `requireAdminPage`, and the public pages read explicit
field projections from approved or published documents only.

### Bootstrapping the first owner

There is no public sign-up. Either:

```bash
OWNER_EMAIL="you@example.com" OWNER_PASSWORD="a-long-password" npm run db:setup
```

or sign in as an existing owner and add the next person at
`/admin/settings`, where you set a temporary password. Only owners can add
administrators, and the app refuses to deactivate or demote the last active
owner. Passwords are stored as bcrypt hashes (cost 12) and are never shown
again.

---

## Campaign configuration

Nothing operationally important is hardcoded. The `settings` collection is
read at request time and edited at `/admin/settings`:

- association name and Social Director
- nomination status, closing time
- voting master switch, voting window, results visibility and reveal time
- Wrapped enabled, which slides exist, the comedy slide label
- directory search on/off, minimum nominations
- public wall and anonymous messages on/off
- consent version, retention days

If a decision is still open, it belongs in `docs/open-decisions.md` and is
changed here, not in code.

---

## Design direction

Palette (WCAG AA checked against body text):

| Token | Value | Use |
| --- | --- | --- |
| Deep Espresso | `#291D1C` | Primary text, dark sections |
| Burgundy | `#803B4A` | Primary actions, accents |
| Dusty Rose | `#D5A89A` | Secondary accent, italic emphasis |
| Warm Cream | `#F3E9DC` | Page background |
| Muted Gold | `#D6B56D` | Highlights, winner marks |

Fraunces for display, DM Sans for body. Mobile-first from 360px, checked at
390, 768, 1024 and 1440. Motion is short and disabled under
`prefers-reduced-motion`. Interactive elements have visible focus rings and the
layout is keyboard navigable, including the nomination combobox.

---

## Privacy and security posture

Short version:

- Questionnaire answers and private nominations are never public. Read them only
  on the server, after an admin check, through `lib/data/admin.ts`.
- Public pages read only approved public messages, shortlisted nominees and
  revealed results, and only explicit fields. The `profiles`, `nominations`,
  `admins` and raw `appreciations` documents are never mapped to a public type.
- Wrapped links carry 256 bits of entropy; only a SHA-256 hash is stored.
- Public messages require recorded consent (timestamp + consent version). A
  private message cannot be approved for the wall.
- Retry, duplicate and vote-integrity rules are enforced by unique indexes, not
  just the UI.
- Admin actions write to an append-only audit log.

Details, threat notes and the known gaps are in
[`docs/security-notes.md`](docs/security-notes.md).

---

## Scripts

```bash
npm run dev        # local development
npm run db:setup   # create indexes, seed data, create the first owner
npm run typecheck  # tsc --noEmit
npm run build      # production build
npm run start      # run the production build
npm run check      # typecheck + build
```

### Build and load notes

- `npm run dev` uses Turbopack. First visit to a route compiles it; later visits are fast.
- Public pages are static with a 30-second revalidation window. Admin pages stay
  dynamic. The admin actions call `revalidatePath` so edits show up immediately.
- Fonts load from Google Fonts at runtime (the same families the Stitch design
  uses), so `next build` does not need network access. If you need fully
  self-hosted fonts, install the `@fontsource` packages and swap the `<link>`
  in `app/layout.tsx` for local `@font-face` rules.
- Landing photos live in `public/images/` and are served through `next/image`.
  The source files are already resized to ~180 KB; keep new uploads under
  300 KB.

---

## Docs

- [`docs/security-notes.md`](docs/security-notes.md) — controls, access model, threat notes, retention
- [`docs/pilot-test-script.md`](docs/pilot-test-script.md) — end-to-end pilot runbook
- [`docs/launch-checklist.md`](docs/launch-checklist.md) — pre-launch and launch-day checks
- [`docs/open-decisions.md`](docs/open-decisions.md) — unresolved product decisions and where to change them
- [`docs/legacy-supabase/`](docs/legacy-supabase/) — the original SQL schema, kept for reference only
