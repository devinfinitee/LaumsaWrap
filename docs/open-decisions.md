# Open decisions

Everything here is deliberately unresolved. Each item says what the app does
today, what is missing, and where the decision gets recorded once it is made.
Nothing in this file should be "fixed" by quietly changing behaviour.

Owners: Social Director (product), technical owner (implementation).

---
//repushing

## 1. Card eligibility: `card_requires_full_questionnaire`

**Where:** `campaign_settings.card_requires_full_questionnaire`
**UI:** Admin → Settings → Wrapped cards

**Today:** A Wrapped record is created for every successful submission, and the
card always renders the slides it has data for. The setting is stored and
editable but **not enforced anywhere in the code**. The settings hint ("Off
means a card is generated even if slides are sparse") describes intent, not
current behaviour.

**Decision needed:** What counts as "full"?

- A submitted (not withdrawn/flagged) questionnaire only?
- A minimum number of nominations on top of that?
- A minimum number of *distinct* slides filled?

**Recommendation:** Treat "full" as `status = 'submitted'` **and** at least
`nominations_minimum` nominations. If the flag is on and the bar is not met,
the personal link should return a clear "your card is still being prepared"
state, not a 404.

**Blocks:** Nothing at launch if the flag stays off. Do not turn it on before
the enforcement is written, or the UI will lie.

---

## 2. Duplicate identity and `duplicate_policy`

**Where:** `campaign_settings.duplicate_policy` (currently `"student_id"`)

**Today:** One entry per normalised student ID, enforced by a unique index.
Email is captured but not unique. The setting is stored but not read by any
code path; behaviour is fixed to student ID.

**Decision needed:** Are duplicate policy options part of this campaign at all,
or should the setting be removed from the schema so it cannot mislead a future
admin?

**Known weakness:** Student ID uniqueness does not prove the ID belongs to the
person. Someone with several plausible IDs can submit several times. Turnstile
and IP throttling raise the cost but do not close it.

**Options if this becomes a real problem:**
1. Accept it. The campaign is social, not a competition with prizes.
2. Cross-check submissions against the class list before shortlisting.
3. Add a one-time code (OTP) later. This changes the identity story and needs a
   new consent version.

**Recommendation:** Accept for 2026, state it plainly in the privacy note, and
keep human review at shortlisting.

---

## 3. Lost Wrapped link recovery

**Where:** `docs/security-notes.md` §3

**Today:** Only `sha256(token)` is stored. If a participant loses their link,
neither the participant nor an admin can recover it. The only remedies are: the
participant re-submits (blocked by the duplicate rule), or an admin deletes the
profile and lets them start again (loses their entry and votes).

**Decision needed:** What is the recovery path?

1. **No recovery.** State it clearly on the success page: "Save this link, we
   cannot resend it."
2. **Email the link.** Requires an email provider, a verified address, and a
   one-time recovery token. More build, new abuse surface.
3. **Admin re-issue.** Admin action that mints a fresh token for an existing
   profile and shows it once to the admin to pass on. Lowest build cost, but it
   means an admin can see a working link, which weakens the "admins cannot
   impersonate" property.

**Recommendation:** Option 1 for launch, with strong copy and a "copy link"
button. Revisit option 3 only if the Social Director accepts the trade.

---

## 4. Private appreciation delivery

**Where:** `appreciation_messages.recipient_profile_id`

**Today:** A private message appears on the recipient's Wrapped card if the
message is linked to a profile and is `pending` or `approved`. If the sender
typed a free-text recipient name that does not match a profile, the message is
visible **only** in the admin moderation list. There is no notification, no
inbox, and no delivery receipt.

**Decision needed:** Is "shows up on their card if they open it" acceptable
delivery for a private message?

- If **yes**: document it on the form ("They will see this on their Wrapped, if
  they open it") so senders are not misled.
- If **no**: needs an inbox or notification, which is a new surface and a new
  privacy conversation.

**Recommendation:** Keep as is for 2026, but change the form copy from "we will
pass it on" to the accurate version. Only one private message is shown on a
card (the most recent); decide whether that cap is acceptable or the card
should list up to three.

**Decided (December 2026):** Private messages need no admin approval to appear
on the recipient's card. Every `pending` or `approved` message linked to the
profile appears there; only `rejected` and `removed` messages stay hidden. The
participant's shared private link opens the same cards, so recipients they
choose see the same message.

---

## 5. Directory cold start

**Where:** `campaign_settings.directory_search_enabled`

**Today:** The nomination step searches existing `profiles`. On day one that
table is empty, so nobody can find anyone by search. Typing a name manually
still works and creates an unlinked nomination.

**Decision needed:** How do the first participants find each other?

1. **Manual names only until the directory fills.** Honest, zero extra work.
2. **Seed the roster.** Import the class list as `profiles` rows before launch.
   This is the best experience but means holding student data before anyone
   consents. Needs a lawful basis and a retention plan for non-participants.
3. **Level-based browse.** Show names by level without search terms. Same data
   problem as 2.

**Recommendation:** Option 1 unless the association already holds a consented
class list. If option 2 is chosen, the imported rows must be clearly separated
from participants who consented, and purged after the campaign.

---

## 6. Retention and audit duration

**Where:** `campaign_settings.retention_days_after_campaign` (default 90)

**Today:** Retention is a number in settings and a manual SQL runbook. Nothing
deletes automatically. `audit_logs` and `announcements` are not covered by the
purge SQL.

**Decision needed:**

- Final retention window after the campaign closes (30 / 90 / 180 days).
- Whether `audit_logs` are kept longer than participant data (recommended: yes,
  they contain admin actions, not participant content).
- Whether aggregate, non-identifying counts may be kept indefinitely.
- Who runs the purge, and where the proof of the run is stored.

**Recommendation:** 90 days for participant data, audit log kept for one year,
aggregates allowed. Put the purge date in a calendar at launch.

---

## 7. Exact campaign dates

**Where:** Admin → Settings (nomination window, voting window, reveal time)

**Today:** All times are `null`, so the site shows "Dates to be announced".

**Decision needed:** Four timestamps, Lagos time:

- Nominations open
- Nominations close
- Voting opens / closes
- Results reveal

Also decide whether voting opens immediately after nominations close or after
shortlisting is finished (it should be after — ballots need nominees).

**Recommendation:** Close nominations at least 48 hours before voting opens, and
leave a 24-hour gap between voting close and the reveal so results can be
checked.

---

## 8. Public wall policy

**Where:** `appreciation_public_enabled`, `anonymous_appreciations_enabled`

**Today:** Public messages are queued and require moderation; private messages
cannot be approved. Anonymous messages hide the sender everywhere, including
the wall.

**Decision needed:**

- Does every public message get read before it appears, or is there a trusted
  auto-approve path? **Today it is always manual** — that is a staffing
  commitment, not a technical limit.
- Are anonymous public messages allowed at all? They are the highest-risk
  content for abuse.
- Who moderates, and what is the response time promise?

**Recommendation:** Keep manual moderation for 2026. If anonymous public
messages cause trouble, turn them off in settings rather than building new
tooling.

---

## 9. Consent text and version

**Where:** `campaign_settings.consent_version` (currently `2026-1`)

**Today:** The version string is stored with each public message. The wording
itself lives in the form component, not in settings.

**Decision needed:** Sign off the exact consent sentence with the association.
If it changes after any message is published, bump `consent_version` so old
consents are not silently re-used for new wording.

**Recommendation:** Freeze the wording before launch, store a copy of the exact
text alongside the version in the association's records.

---

## 10. Award list and selection modes

**Where:** `award_categories`

**Today:** 12 seeded categories, all `admin` selection by default, voting off.

**Decision needed:** For each award, choose one:

- `admin` — Social Director decides (private nominations are input only).
- `public_vote` — students vote from a shortlist.
- `both` — shortlist by admin, winner by vote.

Also confirm the final names and meanings, and which awards get a Wrapped
slide. Private questionnaire nominations must never appear publicly without an
explicit promotion.

**Recommendation:** Vote on four to six awards at most. Too many ballots lowers
turnout and increases tie-handling work.

---

## 11. Turnstile in production

**Where:** `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`

**Today:** Without keys, the human check is skipped and the forms still work.

**Decision needed:** Confirm the Cloudflare account and keys exist before the
public link is shared. A launch without Turnstile relies on rate limiting alone.

**Recommendation:** Non-negotiable for a public launch. Test with Cloudflare's
always-pass keys on staging, real keys in production.

---

## 12. Tie handling for voted awards

**Where:** Voting results (`public_award_results`, admin voting page)

**Today:** Results are raw counts ordered by votes. A tie shows as a tie. There
is no tiebreak rule.

**Decision needed:** Is a shared award acceptable, or does the Social Director
break ties?

**Recommendation:** Allow shared awards and say so in the award rules. A
tiebreak that is invented after the votes are in will look rigged.

---

## 13. Participant deletion, questionnaire drafts and Wrapped sharing

**Decided:** December 2026, with the workspace owner.

### Permanent participant deletion

- **Who:** the Social Director is the existing `owner` admin role. Only `owner`
  sees the Delete action and passes the server check; `admin`,
  `wrap_publisher` and `moderator` cannot delete.
- **Confirmation:** the admin must type the participant's matric number in the
  dialog. The server checks the same value and rejects a mismatch.
- **Scope:** profile, submissions, nominations made by the participant,
  nominations/appreciations about the participant, votes cast, nominees and
  the participant's Wrapped card (including its publication fields). There is
  no soft delete and no undo.
- **Photos:** photos remain inline data URLs in MongoDB (no private bucket).
  Deleting the nomination and wrapped documents removes the embedded photos in
  the same operation. Because not every MongoDB deployment supports
  multi-collection transactions, the delete flow snapshots the documents first
  and restores them if any delete, photo-verification or audit step fails.
- **Audit:** one `participant.deleted` entry after success. It stores the admin
  id, time and an anonymised `p_<sha256 prefix>` participant reference only. It
  never stores the participant's name, matric number or email, and
  `actor_email` is left null. If the audit entry cannot be written, the snapshot
  is restored and the admin sees a retry message.

### Questionnaire drafts

- **Deviation from the original draft spec:** drafts live only in this
  browser's `localStorage` under `friendship-wrapped:questionnaire-draft:v1`.
  There is no server-side draft collection, no email OTP, and no private photo
  bucket for drafts. This was chosen over adding a new identity flow and email
  provider.
- Drafts autosave while the participant fills the form, on step change and when
  the page is hidden or closed. The resume screen shows the saved step, saved
  awards, photo count and last-saved time. "Start over" confirms and deletes
  the local draft.
- Drafts stay on the device: clearing browser data, switching device or opening
  a private window loses them. The draft is deleted after a successful submit
  and is never visible to admins or the public.

### Wrapped link sharing

- Participants can share a card image through the Web Share API where file
  sharing is supported. Elsewhere the card page offers WhatsApp and copy-link
  buttons for the participant's private link.
- The link uses the existing `/wrapped/<token>` path. It opens the same cards
  the participant sees, never includes matric number or email, and only includes
  nomination notes the participant marked to show on the Wrapped.
- Private appreciation messages need no admin approval (see decision 4). Pending
  and approved messages show on the same cards, so people the participant sends
  the link to see the same message. Rejected and removed messages never show.
- Participant share actions write `wrap.participant_share` audit entries with
  the wrap id, channel and optional slide number. The recipient is never stored.
- Card images decode before display, use explicit dimensions, load only for the
  visible slide and its neighbours, and fall back to a server WebP-to-JPEG
  conversion route if an older browser cannot decode WebP. The deck falls back
  to a vertical stack if CSS scroll-snap is unsupported and sizes the card from
  the visible viewport height with a JS fallback for `dvh`.

**Still manual:** live testing in WhatsApp/Instagram in-app browsers, older
Android Chrome and iOS Safari at 360px/390px widths. No device farm or MongoDB
integration environment is available in this workspace.

---

## Changing a decision

1. Write the decision and the date here.
2. If it is a setting, change it in Admin → Settings, not in code.
3. If it needs code, treat it as a scoped change with its own review and test.
4. If it affects what participants were told, update the privacy page and, where
   relevant, bump `consent_version`.
