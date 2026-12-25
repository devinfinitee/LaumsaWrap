# Pilot test script

Run this against a staging MongoDB database (`npm run db:setup` already applied)
with one owner, one moderator and two test entries. Tick each item. If a step
fails, stop and fix before launch.

Set up:

- `NEXT_PUBLIC_SITE_URL` pointing at the staging URL
- Turnstile test keys (Cloudflare publishes always-pass keys for testing)
- At least two shortlisted nominees in one vote-enabled award
- One announcement published, one draft

---

## A. Public pages (no sign-in)

| # | Step | Expected |
| --- | --- | --- |
| A1 | Open `/` at 390px wide | Hero readable, no horizontal scroll, CTA visible above the fold |
| A2 | Open `/` at 1440px | Layout uses the width without oversized empty space |
| A3 | Check the marquee | Pauses under "reduce motion", no layout jump |
| A4 | Open `/awards` | 12 categories, each shows mode and nominee count |
| A5 | Open an award with no shortlist | "Shortlist not published" message, no fake names |
| A6 | Open `/appreciation` with no approved messages | Empty state says the wall is empty |
| A7 | Open `/privacy` | Contains retention days and consent version from settings |
| A8 | Open `/announcements` | Published item visible, draft item absent |
| A9 | Tab through the header and footer | Focus ring visible on every link; skip link works |
| A10 | Open `/wrapped/[token]` with a valid link | Cards render, page is `noindex`, no referrer |
| A11 | Open `/wrapped/not-a-real-token` | Friendly not-found page, no error trace |

---

## B. Questionnaire

| # | Step | Expected |
| --- | --- | --- |
| B1 | Open `/participate` while nominations are open | Start button enabled, phase label correct |
| B2 | Close nominations in settings, reload | Start button replaced with a closed notice |
| B3 | Reopen, start the form | Step 1 of 3 shown |
| B4 | Submit step 1 empty | Inline errors on name, level, student ID, email, consent |
| B5 | Enter a student ID with spaces or symbols | Rejected with the allowed-character message |
| B6 | Try to continue without a nomination | "Nominate at least one person" error |
| B7 | Nominate yourself by typing your own name | "You cannot nominate yourself" error |
| B8 | Search the directory with 2+ characters | Results appear; no other data than name and level |
| B9 | Pick a directory student, add a note, change the pick | Row updates, note is preserved |
| B10 | Submit a valid entry | Redirected to success page with a personal link |
| B11 | Copy the link, open it | Wrapped deck loads with cover, chosen awards, closing |
| B12 | Submit the same student ID again | Blocked as a duplicate; message says one entry per student |
| B13 | Submit more than 30 valid entries from one IP in an hour | Rate-limit message appears; failed or duplicate attempts do not count |
| B14 | View source on the success page | Token is in the URL only; no token in HTML meta or scripts |
| B15 | Open `/participate/form` while the DB is unconfigured | Banner says preview, submit disabled |

---

## C. Appreciation

| # | Step | Expected |
| --- | --- | --- |
| C1 | Send a private message | Confirmation says it stays private |
| C2 | Send a public message without consent | Consent error blocks submission |
| C3 | Send a public message with consent | Confirmation says it is queued for review |
| C4 | Check the wall | Neither message appears yet |
| C5 | Sign in as moderator, open `/admin/appreciations` | Both messages listed as pending |
| C6 | Try to approve the private message | Button disabled, explanation shown |
| C7 | Approve the public message | Appears on `/appreciation` with the chosen name |
| C8 | Send anonymously with a name typed earlier | Wall shows "from someone who meant it" |
| C9 | Reject a pending message with a note | Disappears from the queue; note stored |
| C10 | Turn off public messages in settings, reload the form | Public option disabled, private still works |

---

## D. Awards and voting

| # | Step | Expected |
| --- | --- | --- |
| D1 | Open `/admin/awards`, shortlist two nominees | Both appear on the public award page |
| D2 | Turn on voting globally and set a window that includes now | Award page shows "Voting open" |
| D3 | Vote with a valid personal link | Confirmation names the nominee |
| D4 | Vote again in the same award | "You have already voted in this category" |
| D5 | Vote with a fabricated token | "Link not recognised" |
| D6 | Paste a full URL instead of a raw token | Still accepted |
| D7 | Set the category window to closed, vote | "Voting for this award has closed" |
| D8 | Set an admin-only category, vote | "Decided by the Social Director" |
| D9 | Turn results visible, reveal time in the past | Winner and counts shown on the award page |
| D10 | Turn results visible with reveal time in the future | Counts stay hidden |
| D11 | Request `/awards` data through the page while results are hidden | No winners or counts rendered |

---

## E. Admin desk

| # | Step | Expected |
| --- | --- | --- |
| E1 | Sign out, open `/admin` | Redirected to `/admin/login` |
| E2 | Sign in with a deactivated admin account | Rejected: "do not match an active account" |
| E3 | Sign in as moderator | Awards, voting, analytics, announcements and settings are absent |
| E4 | Open `/admin/settings` as moderator by URL | Redirected with the denied notice |
| E5 | Open submissions, search a name, filter a level | Correct subset; pagination works |
| E6 | Export CSV with filters | Only filtered rows; opens cleanly in Excel |
| E7 | Flag a submission with a note | Status becomes flagged; note visible on the detail page |
| E8 | Promote a nomination | Nominee appears on the public award page; audit entry written |
| E9 | Disqualify a nominee without a reason | Blocked until a reason is entered |
| E10 | Create an announcement as draft | Not on the public site |
| E11 | Publish it | Appears on `/announcements` and the home page |
| E12 | Change the comedy slide label, open a card with that slide | Label matches the setting |
| E13 | Disable Wrapped, open an existing link | Not-found page |
| E14 | Try to demote the only owner | Blocked: "At least one active owner must remain" |
| E14a | Add an admin with a 12-character temporary password, sign in as them | Sign-in works; the password is never shown again |
| E15 | Check the audit log after the above | Each action present with actor and time |

---

## F. Mobile and accessibility pass

Run at 360px, 390px, 768px and 1024px:

| # | Step | Expected |
| --- | --- | --- |
| F1 | Questionnaire, all three steps | No clipped text, buttons full width, combobox usable by touch |
| F2 | Wrapped deck | Swipe snaps to one card; Save exports a 1080Ã—1920 PNG |
| F3 | Admin tables | Horizontal scroll inside the panel, page itself does not scroll sideways |
| F4 | Keyboard only: complete the whole questionnaire | Every control reachable, errors announced |
| F5 | Screen reader on an error summary | Error text is exposed via `role="alert"` |
| F6 | Reduced motion enabled | Marquee and card transitions stop |
| F7 | Zoom to 200% | No overlapping text or hidden actions |

---

## G. Failure behaviour

| # | Step | Expected |
| --- | --- | --- |
| G1 | Remove `MONGODB_URI` in staging | Preview banner, forms disabled, no crash |
| G2 | Wrong Turnstile secret | Submission fails with a human-check message, not a stack trace |
| G3 | Point `MONGODB_URI` at a bad host temporarily | Submission returns a friendly retry message |
| G4 | Open an admin page with an expired session | Redirected to sign in, no partial data flash |

---

## Sign-off

- Tester:
- Date:
- Environment:
- Failures found:
- Fixed and retested:
