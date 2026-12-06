# Legacy Supabase schema

These four SQL files were the original database for Friendship Wrapped: the
Postgres tables, row-level security policies, public views and seed data.

**They are not used. Do not run them.** The app now runs on MongoDB Atlas. The
business rules from these files were carried over into:

- `scripts/mongo-setup.mjs` — collections, unique indexes, seed data, first owner
- `lib/data/admin.ts` and `lib/data/campaign.ts` — what each surface may read
- `lib/actions/*` — duplicate, consent and moderation rules
- `docs/security-notes.md` — the access model that replaced RLS

They are kept only so the original intent is still reviewable. If you need the
rules, read the document above instead.
