# Bug reports

**📋 [Test plan](docs/testing/TEST-PLAN.md) · 🧪 [Test cases](docs/testing/TEST-CASES.md) · 📊 [Test report](docs/testing/TEST-REPORT.md) · 🔍 [Exploratory session](docs/testing/EXPLORATORY-TESTING.md) · 🐞 [Bug reports](BUG-REPORTS.md)**

> [!IMPORTANT]
> **4 open bugs, all 🟡 Minor.** 1 more (BUG-01, Minor) is fixed and guarded by a regression test.

```mermaid
pie showData title Open bugs by severity
    "Minor" : 4
```

| ID                                                                                                                | Title                                                                                               | Severity | Status   |
| ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | -------- | -------- |
| [BUG-01](#bug-01-live-poster-preview-keeps-polish-letters-in-the-fallback-font)                                   | Live poster preview keeps Polish letters in the fallback font                                       | 🟡 Minor | ✅ Fixed |
| [BUG-02](#bug-02-an-announcement-without-a-title-shows-as-a-blank-tile-in-historia-and-as--in-the-replace-dialog) | An announcement without a title shows as a blank tile in "Historia" and as „” in the replace dialog | 🟡 Minor | 🆕 Open  |
| [BUG-03](#bug-03-poster-price-line-is-always-left-aligned-under-a-centered-cennik-heading)                        | Poster price line is always left-aligned under a centered "CENNIK" heading                          | 🟡 Minor | 🆕 Open  |
| [BUG-04](#bug-04-a-name-made-only-of-spaces-silently-blocks-sign-up-with-no-message)                              | A name made only of spaces silently blocks sign-up with no message                                  | 🟡 Minor | 🆕 Open  |
| [BUG-05](#bug-05-grey-secondary-text-is-below-the-wcag-aa-contrast-ratio-on-every-main-screen)                    | Grey secondary text is below the WCAG AA contrast ratio on every main screen                        | 🟡 Minor | 🆕 Open  |

BUG-01 was found by the automated test suite, reported, fixed, and is now guarded by a regression test.

## BUG-01: Live poster preview keeps Polish letters in the fallback font

|              |                                                                                                                            |
| ------------ | -------------------------------------------------------------------------------------------------------------------------- |
| **Severity** | 🟡 Minor                                                                                                                   |
| **Status**   | Fixed                                                                                                                      |
| **Found by** | automated test `tests/e2e/creator-flow.spec.mjs` › "live preview redraws when the Polish glyphs of the poster font arrive" |
| **Area**     | Announcement creator, live poster preview                                                                                  |

**Steps to reproduce**

1. Open the creator (`/panel#/board/edit`) on a slow connection, so the Polish part of the Manrope font arrives late.
2. Type a title with Polish letters, e.g. "Zajęcia: ś ć ł ż".
3. Go to the final preview step and wait until the font has loaded.
4. Download the poster ("Pobierz") and compare it with the preview.

**Expected:** Once the font arrives, the preview redraws and shows ś, ć, ł, ż in Manrope, the same as the downloaded image.
**Actual:** The preview keeps ś, ć, ł, ż in the fallback font and differs from the downloaded image.

**Cause:** The browser loads the font's Polish letters as a separate file only when they are first drawn, and the preview was never redrawn after that file arrived.
**Fix:** After each draw, if fonts are still loading, the preview redraws once they finish (`public/js/creator-controls.js`). Regression test: `tests/e2e/creator-flow.spec.mjs` › "live preview redraws when the Polish glyphs of the poster font arrive".

---

The bugs below were found on 2026-12-02: BUG-02 to BUG-04 in the manual exploratory session (see
[docs/testing/EXPLORATORY-TESTING.md](docs/testing/EXPLORATORY-TESTING.md)), BUG-05 by the new
accessibility tests. They are open: the application code was not changed.

Environment for all four: Windows 11, Chromium 158 driven by Playwright, local server
(`scripts/local-server.mjs`) with a separate data folder, viewports 390 x 844 (phone) and
1280 x 800 (desktop), app version 0.1.0.

## BUG-02: An announcement without a title shows as a blank tile in "Historia" and as „” in the replace dialog

|              |                                                        |
| ------------ | ------------------------------------------------------ |
| **Severity** | 🟡 Minor                                               |
| **Priority** | Low                                                    |
| **Status**   | Open                                                   |
| **Found by** | manual exploratory testing                             |
| **Area**     | Owner panel: history list, publish confirmation dialog |

An empty title is allowed on purpose (covered by the e2e test "all empty fields support next,
download, save and publish"). The problem is how the panel shows such an announcement later.

**Steps to reproduce**

1. Open the owner panel (`/panel`) and tap "+ Dodaj nowe ogłoszenie".
2. Leave "Tytuł" and "Opis" empty, go to step 7 and tap "Zapisz".
3. Create a second announcement with the title "Joga dla początkujących" and tap "Zapisz".
4. Read the confirmation dialog.
5. Tap "Tak", then open "Więcej" → "Historia".

**Expected:** The untitled announcement has a fallback name everywhere, as the statistics screen
already does ("Ogłoszenie"). The dialog reads e.g. „Zdjąć „Ogłoszenie” i wystawić to?”. The history
tile shows a readable label and has an accessible name.
**Actual:** The dialog reads „Zdjąć „” i wystawić to?” (empty quotes). In "Historia" the entry is an
empty, unlabeled tile: no text and no accessible name for screen readers. Tapping it still opens the
announcement.

**Evidence:** [blank history tile](docs/testing/evidence/bug-02-blank-history-tile.png),
[dialog with empty quotes](docs/testing/evidence/bug-02-empty-title-dialog.png).
**Probable cause (from reading the code):** `screenHistory` in `public/js/panel-ui.js` renders
`entry.title` with no fallback, while `public/js/stats-ui.js` falls back to "Ogłoszenie".

## BUG-03: Poster price line is always left-aligned under a centered "CENNIK" heading

|              |                                                                  |
| ------------ | ---------------------------------------------------------------- |
| **Severity** | 🟡 Minor (visual)                                                |
| **Priority** | Low                                                              |
| **Status**   | Open                                                             |
| **Found by** | manual exploratory testing                                       |
| **Area**     | Poster drawing (creator preview, public board, downloaded image) |

**Steps to reproduce**

1. In the owner panel start a new announcement. Title "Joga dla początkujących", description
   "Spokojne zajęcia dla osób, które zaczynają. Maty na miejscu."
2. Step 3: "Jedno wejście" = 120.
3. Step 5 → tab "Treść" → choose "Środek" (center), then "Do lewej" (left), and look at the live
   preview each time.

**Expected:** The price line follows the layout of the rest of the poster. Title, description,
"KIEDY", "WAŻNE DO" and the "CENNIK" heading are centered, so "Jedno wejście: 120 zł" should be
centered under its heading (the spec `docs/specs/2026-09-11-mvp.md` says ordinary text is centered).
**Actual:** "Jedno wejście: 120 zł" is always drawn from the left margin, in both settings, while its
"CENNIK" heading is centered. The "Cena" tab has no alignment option. The same image is shown on the
public board and in the downloaded poster.

**Evidence:** [description centered](docs/testing/evidence/bug-03-price-left-description-center.png),
[description left](docs/testing/evidence/bug-03-price-left-description-left.png).
**Note:** "Wyrównanie opisu" (description alignment) is labeled as a description setting, so it not
moving the price is acceptable. The defect is the mismatch between the price line and its own
centered heading. `public/js/poster.js` sets `align: 'left'` for each price row. Product owner to
confirm whether a left-aligned list was intended for several passes.

## BUG-04: A name made only of spaces silently blocks sign-up with no message

|              |                                   |
| ------------ | --------------------------------- |
| **Severity** | 🟡 Minor                          |
| **Priority** | Medium                            |
| **Status**   | Open                              |
| **Found by** | manual exploratory testing        |
| **Area**     | Public board, client sign-up form |

**Steps to reproduce**

1. Open the public board (`/pilates`) while an announcement with sign-ups is live.
2. In "Twoje imię" type three spaces.
3. Tap "Idę".

**Expected:** The same message as for an empty field ("Wypełnij to pole.") or another clear hint
that a name is needed.
**Actual:** Nothing happens: no message, no confirmation dialog, no sign-up. A client may think the
button is broken. With an empty field the browser does show "Wypełnij to pole.".

**Evidence:** [screen after tapping "Idę"](docs/testing/evidence/bug-04-spaces-only-name.png).
In the browser, `checkValidity()` on the field returned `true` and `validationMessage` was empty.
**Probable cause (from reading the code):** `public/js/board.js` trims the name and then calls
`input.reportValidity()`, but the untrimmed value " " passes the `required` check, so the browser
has nothing to report.

## BUG-05: Grey secondary text is below the WCAG AA contrast ratio on every main screen

|              |                                                                                                                 |
| ------------ | --------------------------------------------------------------------------------------------------------------- |
| **Severity** | 🟡 Minor (accessibility, WCAG 2.1 SC 1.4.3)                                                                     |
| **Priority** | Medium                                                                                                          |
| **Status**   | Open                                                                                                            |
| **Found by** | automated accessibility test `tests/e2e/a11y.spec.mjs` (axe-core), confirmed with a manual axe scan in Chromium |
| **Area**     | Public board footer, owner panel (start, creator, statistics, menu), bottom menu                                |

Environment: as above; also both Playwright projects (iPhone 13 profile in Chromium and WebKit).

**Steps to reproduce**

1. Run `npm run test:e2e -- tests/e2e/a11y.spec.mjs` and read the "has enough colour contrast"
   tests (they are marked as expected failures), or
2. Open `/pilates` and `/panel` at 390 px width and run axe with the rule `color-contrast`.

**Expected:** Normal-size text has a contrast ratio of at least 4.5:1 with its background.
**Actual:** Several grey texts on the light grey background (`#e8e9ec`) are below 4.5:1, for example:

| Screen            | Element                                                   | Colour    | Ratio             |
| ----------------- | --------------------------------------------------------- | --------- | ----------------- |
| Public board      | board address in the footer (`#address`)                  | `#64798b` | 3.72:1            |
| Owner start       | labels under the numbers ("Łącznie wejść", …)             | `#636f80` | 4.2:1             |
| Owner start       | subtitle (`.sub`)                                         | `#616c7c` | 4.38:1            |
| All panel screens | bottom menu labels ("Start", "Nowe", "Odśwież", "Więcej") | `#587387` | 4.1:1             |
| Creator           | page heading and "Krok 1 z 7"                             | –         | below 4.5:1 (axe) |
| Statistics        | chart row labels ("Dziś", "W tym tygodniu", …)            | –         | below 4.5:1 (axe) |

On the public board in Chromium axe also flags the "when" line (`.when`).

**Evidence:** test output of `tests/e2e/a11y.spec.mjs` (12 expected failures, one per screen and
browser); manual axe scan values in the table above.
**Note:** the ratios are close to the limit, so a slightly darker grey would fix most of them. The
contrast tests are marked `test.fail()` so the suite stays green while the bug is open; they will
report "expected to fail, but passed" once it is fixed.
