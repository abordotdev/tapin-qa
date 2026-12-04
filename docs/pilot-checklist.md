# Tapin — pre-pilot checklist

> Historical checklist from the pilot (September 2026). Current test status: [TEST-REPORT](testing/TEST-REPORT.md).

Status as of 11 September 2026. This list covers the first version of the app, not making the repository public.
An unchecked item means work still to do or confirm. It does not mean the feature is broken.

## What is already available

- Owner dashboard, public board, announcement and visiting card.
- Drafts and history, schedules, posters, custom photo and sharing.
- Client responses, and cancelling them in the same browser.
- The deployed Pearl look and the shared poster renderer.
- [User guide](user-guide.md) and [specification of the deployed version](specs/2026-09-11-mvp.md).

## Acceptance on a real phone

Test on a separate test board, with made-up content and an agreed recipient. Sending is done by the person testing.

- [ ] Sign in with the right Google account and open the studio.
- [ ] Save a draft, close the form and find the entry via "Więcej" → "Historia" → "Szkice" (More → History → Drafts).
- [ ] Check a schedule with several classes on one day, and switching back to single dates.
- [ ] Add a custom photo, a long description and a logo. Save, refresh and check that they were kept.
- [ ] Open the board in a second browser. Compare the poster with the editor, especially the description, logo, dates and price.
- [ ] Send the announcement on WhatsApp and check the received message: image, full text, working link.
- [ ] Repeat the send for the visiting card. Also check the help for copying the text.
- [ ] Open the link from WhatsApp. Save a test "Idę" ("I'm going") response, refresh, cancel it and check the result in the dashboard.
- [ ] Check the "Nie tym razem" ("Not this time") response and changing the decision.
- [ ] Check replacing the active announcement, and the board after its end date.
- [ ] Check a small screen, table scrolling, the phone keyboard and closing modals.

Record the result: date, phone model, browser, app version, action taken and outcome. Screenshots without personal data; keep test details outside the tracked repository docs.

## Before widening the pilot

The items below follow from the current implementation. Documentation does not replace doing them.

- [ ] Decide whether drafts should be private. They are currently hidden in the board view but publicly readable through the database; making them private needs a change to the data model/rules.
- [ ] Verify and tighten permissions for anonymous cancelling of responses, and protection against repeated or fake entries.
- [ ] Check the Firestore rules with permission tests, including access by another owner, reading names, and creating a studio outside the access list in the UI.
- [ ] Check an interrupted announcement replacement and simultaneous editing on two devices. Decide how to restore a correct board.
- [ ] Prepare a data processing notice based on actual decisions: who is responsible for the data, contact, purpose, retention period and how deletion requests are handled.
- [ ] Decide on and test how data is backed up and restored. A copy of the code alone does not protect client entries.
- [ ] Decide on a contact for reporting bugs and the person responsible for running the pilot.

## Order of further work

1. Finish acceptance on the phone, especially WhatsApp and client responses.
2. Tidy up data access boundaries and check the rules.
3. Decide on data handling, backups and bug reports.
4. Invite an agreed small group, collect problems, and only then decide on next features.

## Bug report template

```text
Screen:
Phone and browser:
Date and app version:
Steps to reproduce:
Expected result:
Actual result:
Does it happen again after refreshing:
Screenshot without client data, if needed:
```
