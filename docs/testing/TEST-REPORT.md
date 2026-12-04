# Test summary report – Tapin

**📋 [Test plan](TEST-PLAN.md) · 🧪 [Test cases](TEST-CASES.md) · 📊 [Test report](TEST-REPORT.md) · 🔍 [Exploratory session](EXPLORATORY-TESTING.md) · 🐞 [Bug reports](../../BUG-REPORTS.md)**

> [!WARNING]
> **The four open defects are Minor and do not block a release for the pilot.** Recommended before a wider release: fix [BUG-04](../../BUG-REPORTS.md#bug-04-a-name-made-only-of-spaces-silently-blocks-sign-up-with-no-message) and [BUG-05](../../BUG-REPORTS.md#bug-05-grey-secondary-text-is-below-the-wcag-aa-contrast-ratio-on-every-main-screen), run the rules suite with Java 21, and keep an eye on the timing-sensitive WebKit tests in CI. Details in [Conclusion and recommendation](#7-conclusion-and-recommendation).

| Suite                                  | Result                                                                                      |
| -------------------------------------- | ------------------------------------------------------------------------------------------- |
| 🧩 Unit                                | ✅ 85 / 85                                                                                  |
| 🔌 Integration + API (HTTP)            | ✅ 40 / 40 (23 integration + 17 new API tests)                                              |
| 🌐 End-to-end (Playwright, 2 projects) | ⚠️ 115 passed · 6 timed out under load, all passed when re-run alone (flaky) · ⏭️ 1 skipped |
| ♿ Accessibility (axe-core)            | ✅ 26 / 26 (12 clean scans + 14 expected failures for BUG-02, BUG-05)                       |
| 🔒 Security rules                      | ⏸️ not run (needs Java 21)                                                                  |

```mermaid
pie showData title Open bugs by severity
    "Minor" : 4
```

|                 |                                                                                                                                                        |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Run date**    | 2026-12-02                                                                                                                                             |
| **App version** | 0.1.0 (`package.json`)                                                                                                                                 |
| **Related**     | [TEST-PLAN.md](TEST-PLAN.md), [TEST-CASES.md](TEST-CASES.md), [EXPLORATORY-TESTING.md](EXPLORATORY-TESTING.md), [BUG-REPORTS.md](../../BUG-REPORTS.md) |

## 1. Summary

All automated suites that can run on this machine pass. Six e2e tests timed out during the full
run while the machine was heavily loaded by other jobs; all six passed when re-run alone, so they
are reported as **flaky (timing)**, not as defects. The rules suite was not run (no Java 21).

Testing found **4 new defects, all Minor**: three in exploratory testing (BUG-02, BUG-03,
BUG-04) and one by the new accessibility tests (BUG-05). None blocks the main flows.

New in the 2026-12-02 run: **17 HTTP API tests** for the local REST server and **13 accessibility tests
per browser** with axe-core.

## 2. Environment

| Item         | Value                                                                                                                                                                                  |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OS           | Windows 11 Home                                                                                                                                                                        |
| Node.js      | v26.2.0                                                                                                                                                                                |
| Playwright   | 1.63.0; projects `mobile-chromium` and `mobile-webkit` (iPhone 13 profile, 390 × 664)                                                                                                  |
| axe-core     | `@axe-core/playwright` 4.14.1 (added as a dev dependency for the 2026-12-02 run)                                                                                                       |
| Backend      | `scripts/local-server.mjs`; e2e on port 4174 with `.local-data/e2e/`; API tests on their own port and a temporary folder; exploratory session on port 5321 with a separate data folder |
| Machine load | High (other test jobs ran in parallel), which made WebKit much slower than usual                                                                                                       |

## 3. Commands and results

| Suite                        | Command                                                                                                                                                          | Passed | Failed | Skipped | Flaky | Notes                                                                                             |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------ | ------- | ----- | ------------------------------------------------------------------------------------------------- |
| Unit                         | `npm.cmd test`                                                                                                                                                   | 85     | 0      | 0       | 0     | 15 files                                                                                          |
| Integration (API client)     | `npm.cmd run test:integration` (first run, before the new API file)                                                                                              | 23     | 0      | 0       | 0     | In-memory fake of the Firestore REST API                                                          |
| Integration + API            | `npm.cmd run test:integration` (with `TAPIN_API_TEST_PORT=5322`)                                                                                                 | 40     | 0      | 0       | 0     | 23 integration + 17 new HTTP API tests (`local-server-api.test.mjs`)                              |
| End-to-end (full run)        | `npm.cmd run test:e2e`                                                                                                                                           | 115    | 6      | 1       | –     | 122 tests, 25.5 min; the 6 failures were all test timeouts                                        |
| End-to-end (re-run of the 6) | `npm.cmd run test:e2e -- tests/e2e/creator-flow.spec.mjs:192 tests/e2e/creator-flow.spec.mjs:480 tests/e2e/creators.spec.mjs:79 tests/e2e/creators.spec.mjs:328` | 16     | 0      | 0       | 6     | Both projects for each test; all passed                                                           |
| Accessibility                | `npm.cmd run test:e2e -- tests/e2e/a11y.spec.mjs`                                                                                                                | 26     | 0      | 0       | 0     | 12 clean scans + 14 expected failures (known bugs BUG-02, BUG-05)                                 |
| Security rules               | `npm.cmd run test:rules`                                                                                                                                         | –      | –      | –       | –     | **Not run**: `spawn java ENOENT` – Java 21 is not installed; the suite runs in the CI `rules` job |
| Lint                         | `npm.cmd run lint`                                                                                                                                               | clean  |        |         |       | ESLint, `--max-warnings=0`                                                                        |
| Format                       | `npm.cmd run format:check`                                                                                                                                       | clean  |        |         |       | Prettier; the changed Markdown files were also formatted with Prettier                            |

**Skipped e2e test:** "validation reveals an invalid supplied expiry without requiring optional
fields" in WebKit. The test skips itself when the browser build has no real date input, which is
the case for WebKit on Windows; it passed in Chromium. TC-02's boundary values were also checked by
hand in Chromium.

**Flaky e2e tests (timed out under load, passed alone):**

| Test                                                                                                              | Project         | Full-run error                        | Re-run                |
| ----------------------------------------------------------------------------------------------------------------- | --------------- | ------------------------------------- | --------------------- |
| `creator-flow.spec.mjs` › "private step drafts, schedule switching, labelled prices and publication" (board, new) | mobile-chromium | 30 s test timeout                     | Pass (3.6 s, 4.4 s)   |
| `creator-flow.spec.mjs` › "custom wallpaper, long text, typography and exported image agree: board"               | mobile-webkit   | 60 s timeout while waiting for step 4 | Pass (21.8 s)         |
| `creators.spec.mjs` › "named link and text styles persist on the public board: new"                               | mobile-webkit   | 60 s timeout on a click               | Pass (24.4 s)         |
| `creators.spec.mjs` › "five selected days retain multiple classes and save" (board, new)                          | mobile-webkit   | 60 s timeout on a click               | Pass (28.4 s, 28.0 s) |

Interpretation: every failure was a timeout, not a wrong value, and every test passed when run
alone. In CI, `retries: 2` would catch this and still mark the tests as "flaky". Recommendation:
watch these four tests in CI; if they show up as flaky there too, split the long WebKit flows.

**Accessibility results in detail**

| Check (both browsers)                                                                                           | Result                                                                                                   |
| --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| 6 screens without the contrast rule (public board, start, creator step 1, creator step 5, statistics, "Więcej") | No violations                                                                                            |
| 6 screens, colour contrast only                                                                                 | Expected failures: grey text 3.72:1 – 4.38:1 (BUG-05)                                                    |
| History with an untitled announcement                                                                           | Expected failure: `button-name` on the empty tile (BUG-02); verified once without the `test.fail()` mark |

## 4. Defects

| ID                                                                                                                                    | Title                                                                                               | Severity       | Priority | Found by    | Status |
| ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | -------------- | -------- | ----------- | ------ |
| [BUG-02](../../BUG-REPORTS.md#bug-02-an-announcement-without-a-title-shows-as-a-blank-tile-in-historia-and-as--in-the-replace-dialog) | An announcement without a title shows as a blank tile in "Historia" and as „” in the replace dialog | Minor          | Low      | Exploratory | Open   |
| [BUG-03](../../BUG-REPORTS.md#bug-03-poster-price-line-is-always-left-aligned-under-a-centered-cennik-heading)                        | Poster price line is always left-aligned under a centered "CENNIK" heading                          | Minor (visual) | Low      | Exploratory | Open   |
| [BUG-04](../../BUG-REPORTS.md#bug-04-a-name-made-only-of-spaces-silently-blocks-sign-up-with-no-message)                              | A name made only of spaces silently blocks sign-up with no message                                  | Minor          | Medium   | Exploratory | Open   |
| [BUG-05](../../BUG-REPORTS.md#bug-05-grey-secondary-text-is-below-the-wcag-aa-contrast-ratio-on-every-main-screen)                    | Grey secondary text is below the WCAG AA contrast ratio on every main screen                        | Minor          | Medium   | a11y tests  | Open   |

BUG-01 (fixed earlier) is still guarded: its regression test passed on 2026-12-02.

**Suspected, not reproduced:** an expired announcement stays in `publicIndex`, so in production
the public page would make one request per expired item that the rules answer with `403` (a red
console error; the code ignores it on purpose). It needs the rules emulator, which could not run
here. Details in [EXPLORATORY-TESTING.md](EXPLORATORY-TESTING.md#findings).

## 5. Not tested and why

| Item                                                                     | Reason                                                                                              |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| Firestore security rules (17 tests)                                      | Java 21 is not installed on this machine; covered by the CI `rules` job, not verified on 2026-12-02 |
| Real Google sign-in                                                      | Replaced by the local fake sign-in; needs a real account                                            |
| Production Firebase                                                      | Tests never touch production by design                                                              |
| Native iPhone features (photo saving, WhatsApp app, home-screen install) | Need a physical device; listed in `docs/pilot-checklist.md`                                         |
| Firefox, desktop browsers in the e2e suite                               | Not configured; the product targets phones. Desktop was looked at only in the exploratory session   |
| `scripts/check-local.mjs`                                                | Development check bound to the dev server on fixed port 4173; not part of the test suites           |
| Load and performance                                                     | No requirement; small single-studio product                                                         |

## 6. Risks

- **Rules not verified on 2026-12-02.** A rules regression would only show up in CI. Run `npm run test:rules`
  with Java 21 before a release.
- **Local server is a stand-in.** The API tests prove the local server's contract, not Google's; the
  e2e tests do not enforce rules. The rules suite is the only real authorization check.
- **Timing-sensitive WebKit flows.** Long creator flows take 20–30 s in WebKit and hit the 60 s limit
  under load.
- **Contrast (BUG-05)** affects every screen; it matters for older clients reading on a phone outdoors.

## 7. Conclusion and recommendation

The main flows (create, publish, sign up, cancel, statistics, poster) work in both browsers, and the
new API and accessibility tests pass. The four open defects are Minor and do not block a release
for the pilot. Recommended before a wider release: fix BUG-04 (clients can get stuck without
feedback) and BUG-05 (contrast), run the rules suite with Java 21, and keep an eye on the four
timing-sensitive WebKit tests in CI.
