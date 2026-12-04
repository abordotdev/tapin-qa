# Board visibility and persistence contract

## Visibility

- The visiting card has no expiry or signup deadline and never accepts signups.
- An announcement can have an optional `signupsUntil` date. The legacy field name
  is retained for compatibility; the UI consistently calls it **Ważne do**.
- The date is inclusive and uses `Europe/Warsaw`, including daylight saving.
- Without a date, a live announcement remains current until the owner hides it.
- With a current announcement, `standingOnBoard` controls whether the card also appears.
- Without a current live announcement, the card appears regardless of that preference.
- A card without saved content falls back to the existing studio name. No fictional
  studio description is generated.
- Open public pages check for calendar rollover and replace expired announcements
  with the card without requiring an owner visit or page reload.
- A failed announcement request shows the card plus an explicit retry message.

## Data changes and compatibility

- New and edited announcements also store `expiresAtMillis`, the same inclusive
  deadline expressed as the next Polish midnight. Security rules reject signups
  after this instant or when signups are disabled.
- The owner panel normalizes legacy announcements missing `visibility` or
  `expiresAtMillis` on load, preserving their existing content and dates.
- Canonical studio documents, announcements, statistics and history are owner-only.
  Public pages query a content-free index, then fetch allowlisted public projections.
  Each fetch checks publication state and expiry in the database rules. A stale
  index cannot expose hidden or expired content. Owner records are retained.
- Visiting-card history is stored at `studios/{slug}/private/history`, readable only
  by the owner. Each save keeps at most three complete snapshots, including styles
  and custom art. Oversized schedules are rejected instead of truncated.
- On owner-panel load, legacy public `standingHistory` is copied to the private
  document and removed from the studio in one commit. The original raw value is
  retained privately as `legacy`, including previously truncated invalid JSON.
- The privacy release closes all canonical reads, including any remaining legacy
  history fields. Preparing projections for every existing studio is required;
  changing Hosting alone does not enforce isolation. See [data-isolation.md](data-isolation.md).
- Publication updates the previous announcement, the new announcement and a studio
  version guard in one commit. A concurrent change aborts the whole replacement.
- Signup names and anonymous capability receipts are committed together. Counts
  are derived from the owner-only signup records and never sent to public pages.
  The browser persists a pending retry id before writing to the network.
  Receipts contain only status/active, have no names and cannot be publicly listed.
  Legacy browser cancellation ids remain supported.
- Deleting an announcement removes its signup and receipt subcollections as well.
- Visitors append anonymous, immutable, write-only view events with server timestamps.
  The owner aggregates their studio's events into Polish calendar periods and adds
  preserved legacy counters; opening the owner panel does not reset statistics.
  Studio totals count board visits; announcement totals count displayed announcements.
  The `standingViews*` fields count visiting-card displays independently, starting
  with the loading/statistics release. They never inherit historical board totals.
  Owner charts refresh on navigation, focus, and every 30 seconds while visible.
  Historical counters cannot reconstruct previously missed visits.

## Deployment sequence

1. Run local unit, integration, rule and browser checks.
2. Run `npm run version:app` after the final source/asset changes.
3. Follow the privacy migration and admission-record steps in `data-isolation.md`
   for every existing studio, using an authorized administrator session and backup.
4. Deploy the new rules and Hosting as one planned release, closing canonical reads
   first. Cached clients must refresh; never revert to public canonical reads.
5. Verify public content and rejected private reads. Test signup and cancellation
   in the isolated emulator, not against customer data.

Local automated tests never modify production data. An authorized release smoke test
can create a temporary technical studio and remove it in a final cleanup step.
Deployment, Git commit and push are separate release actions, not part of local tests.
