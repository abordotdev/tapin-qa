# Studio data isolation

## Acceptance criteria

- Public board URLs remain usable without login, whether clicked or pasted.
- Only published content is sent to visitors; owner identity, statistics,
  response counts, signup names, drafts and history are owner-only.
- Every visit is associated with the studio slug in the visited URL, never
  with the account currently signed into the browser or the referring site.
- Anonymous users and other studio owners cannot read, enumerate or modify
  private records. Only the participant's random cancellation capability can
  withdraw that participant's response.
- Historical statistics and owner content survive the transition.
- Test isolation using two owners and an unauthenticated client against real
  Firestore rules. Test clicked and direct navigation in a local browser.

## Storage

`studios/{slug}` and its `announcements`, `private` and `viewEvents` collections
are readable only by the account whose Firebase UID equals `ownerUid`.
Public reads use `studios/{slug}/public/board` and `publicAnnouncements/{id}`.
The `publicIndex` collection contains only published ids and a visibility marker;
content reads independently check publication state and expiry, including stale ids.
An explicit allowlist of fields is enforced both in projection code and rules.
Owner writes update these projections in the same commit, with a source-version
precondition to prevent publishing stale content during concurrent edits.

Visits append anonymous immutable events with a server timestamp and a target
(`board`, `standing`, or a specific announcement). Visitors cannot read these
events, including the one they submitted. Retries reuse one random id.
The owner aggregates only their own events, adding preserved historical totals.
Periods use Europe/Warsaw. These count page visits, not unique people: refreshing
or reopening counts again. The referring page is neither required nor recorded.

Signup totals are derived privately from signup records rather than public
counters. The public board no longer displays how many other people responded.
An individual participant can still read their anonymous receipt using its
unguessable id; receipts contain no names and cannot be publicly enumerated.

The owner panel reloads on an account change to discard pending screens and data
from the previous login. It does not persist owner records in browser storage.
Invited email addresses are no longer shipped in public JavaScript. Admission
records under `panelAccess/{email}` are readable only by the corresponding
verified Google account, and studio creation checks admission in database rules.

## Release

1. Run the focused integration, rule and browser checks.
2. Preview `scripts/migrate-private-data.mjs` with an administrator access token
   in `TAPIN_MIGRATION_TOKEN` and the private admission list in
   `.local-data/privacy-migration/access-emails.json`. The script never prints or
   stores the token, and email addresses are never included in public assets.
3. With explicit release authorization, run the script with `--apply`. It backs
   up the affected source records under ignored `.local-data/privacy-migration/`
   and prepares public projections without deleting historical owner data.
4. Deploy the new rules and Hosting as one coordinated release. Close canonical
   reads before serving the new client. Cached clients may need a refresh.
5. Verify public projections and rejected private reads on production without
   creating test customers or modifying production content.

Do not roll back to rules that make canonical documents publicly readable.
Firebase project administrators retain privileged access through IAM; this is
account isolation for application users, not encryption against project admins.

## Limits

Public submissions are not bot-proof analytics. No visitor identifiers, IP
addresses or referrers are stored. Event documents cost one write per counted
display, and owner refreshes currently read the studio's event history; monitor
the Spark quota before higher traffic and add private aggregation if required.
Local browser tests do not exercise Google login or physical iPhone behavior.
