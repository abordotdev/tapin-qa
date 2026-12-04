# Test cases – Tapin

**📋 [Test plan](TEST-PLAN.md) · 🧪 [Test cases](TEST-CASES.md) · 📊 [Test report](TEST-REPORT.md) · 🔍 [Exploratory session](EXPLORATORY-TESTING.md) · 🐞 [Bug reports](../../BUG-REPORTS.md)**

30 test cases in 9 test scenarios. Each case names the feature it covers (traceability), the test
that automates it, and its real status on 2026-12-02.

**How to read the status**

- **Pass / Fail (automated run 2026-12-02)** – result of the suite run on 2026-12-02, see
  [TEST-REPORT.md](TEST-REPORT.md). An e2e test counts as Pass only if it passed in both Playwright
  projects (`mobile-chromium` and `mobile-webkit`); a re-run is mentioned when one was needed.
- **Pass / Fail (manual 2026-12-02)** – checked by hand in Chromium during the exploratory session,
  see [EXPLORATORY-TESTING.md](EXPLORATORY-TESTING.md).
- **Not run** – with the reason.

Types: **Positive** (valid use), **Negative** (invalid input or forbidden action), **Edge**
(boundary, concurrency, lost network response). Levels in "Automated by": unit, integration, api,
rules, e2e, a11y.

## At a glance

**30 test cases** · ✅ 22 pass · ⚠️ 2 pass, flaky · ❌ 4 fail (open bugs) · ⏸️ 2 not run (need Java 21)

```mermaid
pie showData title Test case status
    "Pass" : 22
    "Pass, flaky" : 2
    "Fail (open bug)" : 4
    "Not run" : 2
```

| ID                                                                                              | Test case                                                                      | Type                                | Priority | Status             |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------- | -------- | ------------------ |
| [TC-01](#tc-01--a-complete-announcement-is-saved-with-every-field)                              | A complete announcement is saved with every field                              | Positive                            | High     | ✅ Pass            |
| [TC-02](#tc-02--an-expiry-date-in-the-past-is-rejected-optional-fields-are-not-forced)          | An expiry date in the past is rejected; optional fields are not forced         | Negative (boundary)                 | High     | ✅ Pass            |
| [TC-03](#tc-03--price-field-accepts-only-numbers-with-up-to-2-decimals)                         | Price field accepts only numbers with up to 2 decimals                         | Negative (equivalence partitioning) | Medium   | ✅ Pass            |
| [TC-04](#tc-04--an-announcement-with-all-fields-empty-can-be-saved-and-published)               | An announcement with all fields empty can be saved and published               | Edge                                | Medium   | ✅ Pass            |
| [TC-05](#tc-05--a-failed-autosave-keeps-the-content-and-does-not-publish)                       | A failed autosave keeps the content and does not publish                       | Negative (error guessing)           | High     | ✅ Pass            |
| [TC-06](#tc-06--a-weekly-timetable-with-several-classes-a-day-survives-save-and-reopen)         | A weekly timetable with several classes a day survives save and reopen         | Positive                            | Medium   | ⚠️ Pass (flaky)    |
| [TC-07](#tc-07--publishing-a-new-announcement-hides-the-old-one-in-one-step)                    | Publishing a new announcement hides the old one in one step                    | Positive                            | High     | ✅ Pass            |
| [TC-08](#tc-08--if-replacing-fails-the-old-announcement-stays-live)                             | If replacing fails, the old announcement stays live                            | Negative                            | High     | ✅ Pass            |
| [TC-09](#tc-09--two-publications-at-the-same-moment-have-at-most-one-winner)                    | Two publications at the same moment have at most one winner                    | Edge (concurrency)                  | High     | ✅ Pass            |
| [TC-10](#tc-10--an-announcement-expires-at-polish-midnight-without-a-reload)                    | An announcement expires at Polish midnight without a reload                    | Edge (boundary)                     | High     | ✅ Pass            |
| [TC-11](#tc-11--hiding-the-announcement-needs-confirmation-and-falls-back-to-the-visiting-card) | Hiding the announcement needs confirmation and falls back to the visiting card | Positive (state transition)         | Medium   | ✅ Pass            |
| [TC-12](#tc-12--sign-up-and-cancellation-persist-across-reloads)                                | Sign-up and cancellation persist across reloads                                | Positive                            | High     | ✅ Pass            |
| [TC-13](#tc-13--an-empty-name-is-rejected-with-a-message)                                       | An empty name is rejected with a message                                       | Negative                            | Medium   | ✅ Pass            |
| [TC-14](#tc-14--a-name-made-only-of-spaces-is-rejected-with-a-message)                          | A name made only of spaces is rejected with a message                          | Negative (error guessing)           | Medium   | ❌ Fail            |
| [TC-15](#tc-15--a-sign-up-whose-response-was-lost-is-not-counted-twice)                         | A sign-up whose response was lost is not counted twice                         | Edge (lost response)                | High     | ✅ Pass            |
| [TC-16](#tc-16--expired-disabled-and-draft-announcements-reject-sign-ups)                       | Expired, disabled and draft announcements reject sign-ups                      | Negative                            | High     | ⏸️ Not run         |
| [TC-17](#tc-17--the-public-page-never-requests-owner-data)                                      | The public page never requests owner data                                      | Negative                            | High     | ✅ Pass            |
| [TC-18](#tc-18--links-that-could-run-code-or-carry-passwords-are-rejected)                      | Links that could run code or carry passwords are rejected                      | Negative                            | High     | ✅ Pass            |
| [TC-19](#tc-19--two-owners-cannot-read-or-change-each-others-data)                              | Two owners cannot read or change each other's data                             | Negative                            | High     | ⏸️ Not run         |
| [TC-20](#tc-20--a-visit-counts-only-for-the-studio-in-the-url)                                  | A visit counts only for the studio in the URL                                  | Positive                            | Medium   | ✅ Pass            |
| [TC-21](#tc-21--two-visits-at-the-same-moment-are-both-kept)                                    | Two visits at the same moment are both kept                                    | Edge (concurrency)                  | Medium   | ✅ Pass            |
| [TC-22](#tc-22--the-downloaded-image-matches-the-preview)                                       | The downloaded image matches the preview                                       | Positive                            | High     | ⚠️ Pass (flaky)    |
| [TC-23](#tc-23--the-price-line-is-aligned-like-its-cennik-heading)                              | The price line is aligned like its "CENNIK" heading                            | Positive (visual)                   | Low      | ❌ Fail            |
| [TC-24](#tc-24--preview-redraws-when-the-polish-letters-of-the-font-arrive-regression-bug-01)   | Preview redraws when the Polish letters of the font arrive (regression BUG-01) | Edge (regression)                   | Medium   | ✅ Pass            |
| [TC-25](#tc-25--an-untitled-announcement-has-a-readable-name-in-historia)                       | An untitled announcement has a readable name in "Historia"                     | Edge                                | Low      | ❌ Fail            |
| [TC-26](#tc-26--creating-a-document-twice-with-the-same-id-returns-409)                         | Creating a document twice with the same id returns 409                         | Negative (idempotency)              | High     | ✅ Pass            |
| [TC-27](#tc-27--a-commit-with-a-stale-precondition-writes-nothing)                              | A commit with a stale precondition writes nothing                              | Edge (atomicity)                    | High     | ✅ Pass            |
| [TC-28](#tc-28--requests-from-a-foreign-host-or-origin-are-refused)                             | Requests from a foreign host or origin are refused                             | Negative (security)                 | High     | ✅ Pass            |
| [TC-29](#tc-29--invalid-ids-and-paths-are-rejected-with-400-missing-documents-with-404)         | Invalid ids and paths are rejected with 400; missing documents with 404        | Negative                            | Medium   | ✅ Pass            |
| [TC-30](#tc-30--key-screens-have-no-wcag-21-aaa-violations-found-by-axe)                        | Key screens have no WCAG 2.1 A/AA violations found by axe                      | Positive                            | Medium   | ❌ Fail (contrast) |

## Traceability matrix

| Feature                            | Test cases                               |
| ---------------------------------- | ---------------------------------------- |
| F1 Creator and drafts              | TC-01, TC-02, TC-03, TC-04, TC-05, TC-06 |
| F2 Publishing and board visibility | TC-07, TC-08, TC-09, TC-10, TC-11        |
| F3 Client sign-ups                 | TC-12, TC-13, TC-14, TC-15, TC-16        |
| F4 Privacy and security            | TC-17, TC-18, TC-19                      |
| F5 Visit statistics                | TC-20, TC-21                             |
| F6 Poster and sharing              | TC-22, TC-23, TC-24                      |
| F7 Owner panel (history)           | TC-25                                    |
| F8 REST API (local server)         | TC-26, TC-27, TC-28, TC-29               |
| F9 Accessibility                   | TC-30                                    |

---

## TS-01 Creating an announcement (F1)

### TC-01 · A complete announcement is saved with every field

| Type     | Priority | Automated by                                                                                                             | Status                             |
| -------- | -------- | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------- |
| Positive | High     | e2e `tests/e2e/creators.spec.mjs` › "announcement steps preserve all fields, show one page and save the complete record" | ✅ Pass (automated run 2026-12-02) |

**Preconditions:** Owner is signed in to `/panel`; the studio has no live announcement.
**Steps:**

1. Tap "Nowe".
2. Step 1: "Tytuł" = `Joga dla początkujących`, "Opis" = `Spokojne zajęcia dla osób, które zaczynają.`
3. Step 2: one date, day "Sobota", 10:00, 60 min.
4. Step 3: "Jedno wejście" = `120`.
5. Go to step 7 and tap "Zapisz".

**Expected:** "Zapisano. Zmiany są widoczne na stronie." The saved record contains every field
exactly as typed, and the public board shows the poster.

### TC-02 · An expiry date in the past is rejected; optional fields are not forced

| Type                | Priority | Automated by                                                                                                                                 | Status                                                                                                                                        |
| ------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Negative (boundary) | High     | e2e `creators.spec.mjs` › "validation reveals an invalid supplied expiry without requiring optional fields"; boundary values checked by hand | ✅ Pass (automated run 2026-12-02, Chromium; skipped in WebKit, which has no real date input on Windows); boundaries Pass (manual 2026-12-02) |

**Preconditions:** Creator open at step 3. Today is 2026-12-02.
**Steps:**

1. Set "Ważne do" = `2026-12-01` (yesterday) and tap "Dalej".
2. Set it to `2026-12-02` (today), then `2099-12-31`.

**Expected:** Yesterday blocks the step with "Musisz podać wartość 02.12.2026 lub późniejszą.";
today and a far-future date are accepted. Empty optional fields never block the creator.

### TC-03 · Price field accepts only numbers with up to 2 decimals

| Type                                | Priority | Automated by | Status                      |
| ----------------------------------- | -------- | ------------ | --------------------------- |
| Negative (equivalence partitioning) | Medium   | Manual       | ✅ Pass (manual 2026-12-02) |

**Preconditions:** Creator open at step 3 "Cena i ważne do".
**Steps:**

1. In "Jedno wejście" type each value and try to go to another step: `-50abc`, `-50`, `12 0`,
   `120`, `120,50`, `120.5`, `0`, `1000000`.

**Expected:** `-50abc`, `-50`, `12 0` are invalid and the step does not change; a browser message
asks for the right format. `120`, `120,50`, `120.5`, `0`, `1000000` are accepted.

### TC-04 · An announcement with all fields empty can be saved and published

| Type | Priority | Automated by                                                                                       | Status                             |
| ---- | -------- | -------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Edge | Medium   | e2e `creators.spec.mjs` › "all empty fields support next, download, save and publish" (4 variants) | ✅ Pass (automated run 2026-12-02) |

**Preconditions:** Owner signed in.
**Steps:**

1. Open the creator, clear "Tytuł" and "Opis".
2. Tap "Dalej" through every step, then "Pobierz", "Zapisz", "Wyślij na WhatsApp".

**Expected:** Every action works; the saved fields stay empty (no default text is injected) and
stay empty after a reload.

### TC-05 · A failed autosave keeps the content and does not publish

| Type                      | Priority | Automated by                                                                                           | Status                             |
| ------------------------- | -------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------- |
| Negative (error guessing) | High     | e2e `tests/e2e/creator-flow.spec.mjs` › "failed autosave keeps content and retries without publishing" | ✅ Pass (automated run 2026-12-02) |

**Preconditions:** Creator open; the draft save request is made to fail.
**Steps:**

1. Type a title and move to the next step while the save fails.
2. Let the network recover.

**Expected:** The typed text stays in the form, the draft is saved on retry, nothing is published.

### TC-06 · A weekly timetable with several classes a day survives save and reopen

| Type     | Priority | Automated by                                                                                                                                                                             | Status                                                                                                                                                                  |
| -------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Positive | Medium   | e2e `creators.spec.mjs` › "five selected days retain multiple classes and save"; unit `tests/unit/weekly-slots.test.mjs` › "weekly days and multiple hours survive saving and reopening" | ⚠️ Pass (automated run 2026-12-02; the WebKit variants timed out in the full run and passed when re-run alone – flaky, see [TEST-REPORT.md](TEST-REPORT.md)); unit Pass |

**Preconditions:** Creator open at step 2.
**Steps:**

1. Choose "Grafik tygodniowy", select five days.
2. Add two classes on one day (e.g. "Pilates" 18:00 60 min and "Joga" 19:30 45 min).
3. Save, reopen the announcement.

**Expected:** All five days and both classes on that day are still there in the same order.

## TS-02 Publishing and what the board shows (F2)

### TC-07 · Publishing a new announcement hides the old one in one step

| Type     | Priority | Automated by                                                                                                                    | Status                             |
| -------- | -------- | ------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Positive | High     | integration `tests/integration/publication.test.mjs` › "replacement publishes the new item and hides the old one in one commit" | ✅ Pass (automated run 2026-12-02) |

**Preconditions:** One announcement is live.
**Steps:**

1. Publish a second announcement and confirm "Tak" in "Masz już ogłoszenie na tablicy".

**Expected:** One atomic commit makes the new item live and the old one hidden; never two live items.

### TC-08 · If replacing fails, the old announcement stays live

| Type     | Priority | Automated by                                                                               | Status                             |
| -------- | -------- | ------------------------------------------------------------------------------------------ | ---------------------------------- |
| Negative | High     | integration `publication.test.mjs` › "failed replacement leaves the old announcement live" | ✅ Pass (automated run 2026-12-02) |

**Preconditions:** One announcement is live; the commit request fails.
**Steps:** 1. Publish a replacement.
**Expected:** An error is reported, the old announcement is still live, no half-written state.

### TC-09 · Two publications at the same moment have at most one winner

| Type               | Priority | Automated by                                                                               | Status                             |
| ------------------ | -------- | ------------------------------------------------------------------------------------------ | ---------------------------------- |
| Edge (concurrency) | High     | integration `publication.test.mjs` › "simultaneous publications permit at most one winner" | ✅ Pass (automated run 2026-12-02) |

**Preconditions:** Two tabs of the same owner.
**Steps:** 1. Publish from both tabs at the same moment.
**Expected:** Exactly one live announcement afterwards; the losing request gets a conflict.

### TC-10 · An announcement expires at Polish midnight without a reload

| Type            | Priority | Automated by                                                                                                                                                                                                    | Status                             |
| --------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Edge (boundary) | High     | e2e `tests/e2e/board.spec.mjs` › "unchecked card appears automatically after midnight without reloading"; unit `tests/unit/visibility.test.mjs` › "expiry follows midnight in Poland including daylight saving" | ✅ Pass (automated run 2026-12-02) |

**Preconditions:** A live announcement with "Ważne do" = today; the visiting card is not checked.
**Steps:**

1. Open the public board shortly before midnight (Europe/Warsaw) and keep it open.
2. Let the clock pass midnight (fake clock in the test). Repeat on both daylight-saving days.

**Expected:** At 00:00 Polish time the board switches to the visiting card by itself.

### TC-11 · Hiding the announcement needs confirmation and falls back to the visiting card

| Type                        | Priority | Automated by                                                                                                                         | Status                                                       |
| --------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| Positive (state transition) | Medium   | e2e `creators.spec.mjs` › "visibility changes require confirmation and never promote drafts into the home slot"; checked by hand too | ✅ Pass (automated run 2026-12-02); Pass (manual 2026-12-02) |

**Preconditions:** One live announcement.
**Steps:**

1. On "Start", switch "Ogłoszenie na tablicy" off, tap "Anuluj".
2. Switch it off again, tap "Zdejmij ogłoszenie".
3. Open `/pilates`.

**Expected:** After "Anuluj" it is still on. After confirming, the start screen says "Brak
ogłoszenia", and the board shows only the visiting card without a sign-up form. No draft is
promoted to the board.

## TS-03 Client sign-ups (F3)

### TC-12 · Sign-up and cancellation persist across reloads

| Type     | Priority | Automated by                                                                 | Status                             |
| -------- | -------- | ---------------------------------------------------------------------------- | ---------------------------------- |
| Positive | High     | e2e `board.spec.mjs` › "signup and cancellation persist across page reloads" | ✅ Pass (automated run 2026-12-02) |

**Preconditions:** A live announcement with sign-ups on.
**Steps:**

1. On `/pilates` type `Kasia`, tap "Idę", confirm "Idę".
2. Reload. Tap "Odwołaj obecność", confirm. Reload.

**Expected:** After step 1: "Kasia — Jesteś zapisana. Do zobaczenia!" also after reload; the owner
sees 1 sign-up. After step 2 the form is back and the owner count is 0.

### TC-13 · An empty name is rejected with a message

| Type     | Priority | Automated by | Status                      |
| -------- | -------- | ------------ | --------------------------- |
| Negative | Medium   | Manual       | ✅ Pass (manual 2026-12-02) |

**Preconditions:** A live announcement that asks for a name.
**Steps:** 1. Leave "Twoje imię" empty and tap "Idę".
**Expected:** Browser message "Wypełnij to pole."; nothing is saved.

### TC-14 · A name made only of spaces is rejected with a message

| Type                      | Priority | Automated by | Status                                                                                                                                     |
| ------------------------- | -------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Negative (error guessing) | Medium   | Manual       | ❌ **Fail** (manual 2026-12-02) – [BUG-04](../../BUG-REPORTS.md#bug-04-a-name-made-only-of-spaces-silently-blocks-sign-up-with-no-message) |

**Preconditions:** A live announcement that asks for a name.
**Steps:** 1. Type three spaces in "Twoje imię" and tap "Idę".
**Expected:** The same message as for an empty name.
**Actual:** Nothing happens; no message, no dialog.

### TC-15 · A sign-up whose response was lost is not counted twice

| Type                 | Priority | Automated by                                                                                                        | Status                             |
| -------------------- | -------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Edge (lost response) | High     | integration `tests/integration/signup.test.mjs` › "lost commit response is reconciled without duplicating a signup" | ✅ Pass (automated run 2026-12-02) |

**Preconditions:** The commit succeeds on the server but its response never reaches the phone.
**Steps:** 1. Tap "Idę"; the app retries.
**Expected:** Exactly one sign-up is stored, and the answer saved in the browser is no longer
marked as pending.

### TC-16 · Expired, disabled and draft announcements reject sign-ups

| Type     | Priority | Automated by                                                                                            | Status                                                                                            |
| -------- | -------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Negative | High     | rules `tests/rules/firestore.test.mjs` › "expired, disabled and draft announcements reject new signups" | ⏸️ Not run – needs Java 21 for the Firestore emulator (not installed); runs in the CI `rules` job |

**Preconditions:** Firestore emulator with the project rules.
**Steps:** 1. As a guest, send a sign-up commit for an expired, a sign-up-disabled and a draft announcement.
**Expected:** All three are refused by the security rules.

## TS-04 Privacy and security (F4)

### TC-17 · The public page never requests owner data

| Type     | Priority | Automated by                                                                                                  | Status                             |
| -------- | -------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Negative | High     | e2e `board.spec.mjs` › "public page never requests owner documents or metrics and displays no response total" | ✅ Pass (automated run 2026-12-02) |

**Preconditions:** A studio with a live announcement and sign-ups.
**Steps:** 1. Open the public board and record every network request.
**Expected:** Only public projections are requested; no owner document, statistics or names.

### TC-18 · Links that could run code or carry passwords are rejected

| Type     | Priority | Automated by                                                                                                                                    | Status                                                       |
| -------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Negative | High     | unit `tests/unit/content-link.test.mjs` › "optional links accept web URLs and reject executable or credential-bearing URLs"; UI checked by hand | ✅ Pass (automated run 2026-12-02); Pass (manual 2026-12-02) |

**Preconditions:** Creator open at step 1, "Link na plakacie" expanded.
**Steps:** 1. Enter `javascript:alert(1)`, `https://user:haslo@example.com`, `example.com`, `https://example.com/zapisy`.
**Expected:** The first three are refused with "Wklej pełny link zaczynający się od https:// lub
http://."; the last is accepted.

### TC-19 · Two owners cannot read or change each other's data

| Type     | Priority | Automated by                                                                                       | Status                                 |
| -------- | -------- | -------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Negative | High     | rules `firestore.test.mjs` › "two owners cannot read, enumerate or change each other private data" | ⏸️ Not run – needs Java 21 (see TC-16) |

**Preconditions:** Two studios with different owners in the emulator.
**Steps:** 1. As owner A, read, list and update owner B's documents.
**Expected:** Every request is denied.

## TS-05 Visit statistics (F5)

### TC-20 · A visit counts only for the studio in the URL

| Type     | Priority | Automated by                                                                                        | Status                             |
| -------- | -------- | --------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Positive | Medium   | e2e `board.spec.mjs` › "clicked, pasted and legacy deep links count only for the studio in the URL" | ✅ Pass (automated run 2026-12-02) |

**Preconditions:** Two studios exist.
**Steps:** 1. Open studio A's link by click, by paste and by an old-style deep link.
**Expected:** Only studio A's visit counter goes up.

### TC-21 · Two visits at the same moment are both kept

| Type               | Priority | Automated by                                                                                                           | Status                             |
| ------------------ | -------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Edge (concurrency) | Medium   | integration `tests/integration/rest.test.mjs` › "concurrent views retry a stale document version and keep both visits" | ✅ Pass (automated run 2026-12-02) |

**Preconditions:** Two clients open the board at the same time.
**Steps:** 1. Both visits are written against the same document version.
**Expected:** The stale write is retried on the new version; the visit counter (total and today)
is 2 and two visit events are stored.

## TS-06 Poster and sharing (F6)

### TC-22 · The downloaded image matches the preview

| Type     | Priority | Automated by                                                                                     | Status                                                                                                                        |
| -------- | -------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| Positive | High     | e2e `creator-flow.spec.mjs` › "custom wallpaper, long text, typography and exported image agree" | ⚠️ Pass (automated run 2026-12-02; the WebKit "board" variant timed out in the full run and passed when re-run alone – flaky) |

**Preconditions:** Creator with a custom wallpaper, a long text and custom typography.
**Steps:** 1. Go to step 7 and tap "Pobierz".
**Expected:** The downloaded PNG (1080 × 1350 for a portrait poster) shows the same content as the preview.

### TC-23 · The price line is aligned like its "CENNIK" heading

| Type              | Priority | Automated by | Status                                                                                                                                           |
| ----------------- | -------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Positive (visual) | Low      | Manual       | ❌ **Fail** (manual 2026-12-02) – [BUG-03](../../BUG-REPORTS.md#bug-03-poster-price-line-is-always-left-aligned-under-a-centered-cennik-heading) |

**Preconditions:** Announcement with "Jedno wejście" = `120`.
**Steps:** 1. Step 5 → "Treść" → "Środek", then "Do lewej"; look at the preview.
**Expected:** "Jedno wejście: 120 zł" is centered under the centered "CENNIK".
**Actual:** It is always left-aligned.

### TC-24 · Preview redraws when the Polish letters of the font arrive (regression BUG-01)

| Type              | Priority | Automated by                                                                                          | Status                             |
| ----------------- | -------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Edge (regression) | Medium   | e2e `creator-flow.spec.mjs` › "live preview redraws when the Polish glyphs of the poster font arrive" | ✅ Pass (automated run 2026-12-02) |

**Preconditions:** The Polish part of the poster font is delayed.
**Steps:** 1. Type a title with "ś ć ł ż"; wait for the font.
**Expected:** The preview redraws with the real font, like the downloaded image.

## TS-07 Owner panel (F7)

### TC-25 · An untitled announcement has a readable name in "Historia"

| Type | Priority | Automated by                                                                                                                                 | Status                                                                                                                                                                  |
| ---- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Edge | Low      | Manual; a11y `tests/e2e/a11y.spec.mjs` › "history with an untitled announcement gives every entry an accessible name" (marked `test.fail()`) | ❌ **Fail** (manual 2026-12-02) – [BUG-02](../../BUG-REPORTS.md#bug-02-an-announcement-without-a-title-shows-as-a-blank-tile-in-historia-and-as--in-the-replace-dialog) |

**Preconditions:** An announcement with an empty title was published and then replaced.
**Steps:** 1. "Więcej" → "Historia".
**Expected:** The entry shows a fallback name such as "Ogłoszenie" (as on the statistics screen).
**Actual:** An empty tile without text or accessible name.

## TS-08 REST API of the local server (F8)

All four use real HTTP requests against `scripts/local-server.mjs` started on a free port with a
temporary data folder.

### TC-26 · Creating a document twice with the same id returns 409

| Type                   | Priority | Automated by                                                                                                                   | Status                             |
| ---------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------- |
| Negative (idempotency) | High     | api `tests/integration/local-server-api.test.mjs` › "POST creates a document once; repeating the same id is rejected with 409" | ✅ Pass (automated run 2026-12-02) |

**Steps:**

1. `POST /__local/documents/studios/pilates/announcements?documentId=api-create` with `{"fields":{"title":{"stringValue":"Joga"}}}`.
2. Send the same request again. 3. `GET` the document.

**Expected:** 1 → `200` with the full document name; 2 → `409` `ALREADY_EXISTS`; 3 → title still "Joga".

### TC-27 · A commit with a stale precondition writes nothing

| Type             | Priority | Automated by                                                                                               | Status                             |
| ---------------- | -------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Edge (atomicity) | High     | api `local-server-api.test.mjs` › "commit is atomic: a failed precondition writes nothing and returns 409" | ✅ Pass (automated run 2026-12-02) |

**Steps:**

1. `POST /__local/documents/:commit` with two writes: a new document, and an update of an existing
   one with `currentDocument.updateTime` = `2000-01-01T00:00:00Z`.
2. Repeat with the real `updateTime`.

**Expected:** 1 → `409` `FAILED_PRECONDITION`, the new document does not exist, the existing one is
unchanged. 2 → `200` with one write result.

### TC-28 · Requests from a foreign host or origin are refused

| Type                | Priority | Automated by                                                                                           | Status                             |
| ------------------- | -------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------- |
| Negative (security) | High     | api `local-server-api.test.mjs` › "requests with a foreign Host or Origin header are refused with 403" | ✅ Pass (automated run 2026-12-02) |

**Steps:**

1. `GET /__local/documents/studios/pilates` with `Host: evil.example:80`.
2. `POST` a document with `Origin: https://evil.example`.
3. `GET` with `Host` and `Origin` = `localhost:<port>`.

**Expected:** 1 → `403` "Local requests only"; 2 → `403` "Local origin required" and nothing
written; 3 → `200`.

### TC-29 · Invalid ids and paths are rejected with 400; missing documents with 404

| Type     | Priority | Automated by                                                                                                                                                                                                                       | Status                             |
| -------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Negative | Medium   | api `local-server-api.test.mjs` › "POST rejects a missing or invalid document id with 400", "paths outside studios/ or with unsafe characters are rejected with 400", "GET returns an existing document and 404 for a missing one" | ✅ Pass (automated run 2026-12-02) |

**Steps:**

1. `POST …/announcements` with no `documentId`, an empty one, `bad id!` and `a.b`.
2. `GET` `users/someone`, `panelAccess/owner`, `studios/pila.tes`.
3. `GET studios/pilates/announcements/does-not-exist`.

**Expected:** 1 and 2 → `400` with "Invalid document id" / "Invalid document path"; 3 → `404`.

## TS-09 Accessibility (F9)

### TC-30 · Key screens have no WCAG 2.1 A/AA violations found by axe

| Type     | Priority | Automated by                                                                                                                                                                                                   | Status                                                                                                                                                                                                                             |
| -------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Positive | Medium   | a11y `tests/e2e/a11y.spec.mjs` › "… has no WCAG A/AA violations (except contrast)" and "… has enough colour contrast" for 6 screens: public board, start, creator step 1, creator step 5, statistics, "Więcej" | ❌ Structure: Pass (automated run 2026-12-02). Contrast: **Fail** on all 6 screens – [BUG-05](../../BUG-REPORTS.md#bug-05-grey-secondary-text-is-below-the-wcag-aa-contrast-ratio-on-every-main-screen), kept as expected failures |

**Preconditions:** Seeded studio with one live announcement with sign-ups.
**Steps:** 1. Open each screen at iPhone 13 size. 2. Run axe with tags `wcag2a`, `wcag2aa`,
`wcag21a`, `wcag21aa`.
**Expected:** No violations.
**Actual:** No violations except `color-contrast` (grey text between 3.72:1 and 4.38:1, see BUG-05).
