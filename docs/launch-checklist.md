# Launch checklist

Owned by the Social Director. Do not open nominations until every item in
section 1 is true.

---

## 1. One week before

**Product decisions**

- [ ] Campaign dates agreed and entered in settings (nominations open/close,
      voting open/close, reveal time)
- [ ] Decision recorded on every item in `docs/open-decisions.md`
- [ ] Nominations minimum confirmed
- [ ] Award list reviewed: names, meanings, and which are admin-chosen vs voted
- [ ] Consent wording approved; `consent_version` bumped if it changed

**Data**

- [ ] MongoDB Atlas cluster created (free tier is enough)
- [ ] Atlas network access allows Vercel, not the whole internet
- [ ] `npm run db:setup` run against production: indexes, seed data, first owner
- [ ] Seed data reviewed (12 awards, 6 levels, settings)
- [ ] First owner can sign in at `/admin/login`
- [ ] Second owner added from `/admin/settings`
- [ ] `AUTH_SECRET` generated (32+ random characters) and kept in a password manager
- [ ] Test entries removed before real launch

**Configuration**

- [ ] `MONGODB_URI`, `MONGODB_DB`, `AUTH_SECRET` set in Vercel
- [ ] `NEXT_PUBLIC_SITE_URL` set to the final domain
- [ ] Turnstile keys set, widget visible on both forms
- [ ] `THROTTLE_IP_SALT` set to a long random value
- [ ] `DEV_ADMIN_BYPASS` absent from production
- [ ] Preview mode banner gone on the live site

**Content**

- [ ] Landing page copy reads correctly with the real association name
- [ ] Launch announcement written and ready to publish
- [ ] FAQ answers match the final rules
- [ ] Privacy page matches the final retention window

**Testing**

- [ ] `npm run check` passes locally
- [ ] `docs/pilot-test-script.md` completed on staging
- [ ] Mobile pass at 360 and 390 done on a real phone
- [ ] CSV export contains no test data

---

## 2. Launch day

- [ ] Confirm indexes and seed data exist in production (`npm run db:setup` is safe to re-run)
- [ ] Verify `/` loads with no preview banner
- [ ] Submit one real test entry end to end, then delete it
- [ ] Confirm the Wrapped link opens and exports a card
- [ ] Send one private and one public appreciation; approve the public one
- [ ] Signed out, `/admin` redirects to `/admin/login`; a wrong password shows one generic message
- [ ] Publish the launch announcement
- [ ] Share the link with class representatives
- [ ] Watch the first hour of submissions in `/admin`

---

## 3. During the campaign

- [ ] Moderate the appreciation queue at least once a day
- [ ] Review flagged submissions weekly
- [ ] Check for duplicate-looking entries (same name, different ID)
- [ ] Confirm nominations closing time is still correct
- [ ] Shortlist nominees before voting opens
- [ ] Send a reminder announcement 48 hours before nominations close

---

## 4. Voting and results

- [ ] Shortlist finalised and checked for consent
- [ ] Voting enabled, windows set, test vote cast and removed
- [ ] Close voting on time
- [ ] Results revealed only after the agreed moment
- [ ] Winners announcement published
- [ ] Card links remain available for the agreed period

---

## 5. Post-campaign

- [ ] Thank-you announcement published
- [ ] Export a final submissions CSV for the association's records
- [ ] Confirm the retention window and put the purge date in a calendar
- [ ] Disable public wall and voting
- [ ] Decide whether to keep Wrapped links open
- [ ] Purge data after the window, and log the purge
- [ ] Write a short retrospective: what worked, what to change next year

---

## 6. Rollback plan

If something breaks badly during launch:

1. **Turn off the damaged surface, not the whole site.** Settings can close
   nominations, pause the public wall, disable voting, or disable Wrapped
   independently.
2. **Do not delete rows to fix a display bug.** Flip a status or setting first.
3. **If the admin desk is unreachable**, update the `settings` collection in
   Atlas directly (`_id` is the setting key). The site reads it on the next
   request.
4. **If a bad announcement is published**, unpublish it; the public page reads
   only published rows.
5. **If a Wrapped token leaks**, delete that `wrapped` document. The link
   stops working immediately.
6. Record what happened and what changed in the audit log.

---

## 7. Contacts

| Role | Name | Contact |
| --- | --- | --- |
| Social Director | | |
| Owner (technical) | | |
| Association executive | | |
