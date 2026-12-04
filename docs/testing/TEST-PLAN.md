# Test plan – Tapin

**📋 [Test plan](TEST-PLAN.md) · 🧪 [Test cases](TEST-CASES.md) · 📊 [Test report](TEST-REPORT.md) · 🔍 [Exploratory session](EXPLORATORY-TESTING.md) · 🐞 [Bug reports](../../BUG-REPORTS.md)**

> [!NOTE]
> **At a glance:** 7 test levels, from unit tests to an exploratory session · 30 documented test cases in 9 scenarios ·
> results in the [test report](TEST-REPORT.md).

```mermaid
flowchart LR
    A["📋 Plan<br/>scope, risks"] --> B["🧪 Design<br/>30 test cases"]
    B --> C["🤖 Automate<br/>unit · integration · API · rules · e2e · a11y"]
    C --> D["▶️ Run<br/>locally and in CI"]
    D --> E["📊 Report<br/>results, bugs"]
    F["🔍 Explore<br/>time-boxed session"] --> E
```

|                   |                                                                                                                                                            |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Product**       | Tapin 0.1.0 (`package.json`)                                                                                                                               |
| **Document date** | 2026-12-02                                                                                                                                                 |
| **Related**       | [TEST-CASES.md](TEST-CASES.md), [TEST-REPORT.md](TEST-REPORT.md), [EXPLORATORY-TESTING.md](EXPLORATORY-TESTING.md), [BUG-REPORTS.md](../../BUG-REPORTS.md) |

## 1. Product summary

Tapin is an app for event announcements with online sign-ups. The owner signs in to a panel
(`/panel`), creates an announcement or a visiting card in a 7-step creator (text, dates or a weekly
timetable, prices, sign-up poll, look), and publishes it. The app draws a poster image on a
`<canvas>` that can be downloaded or shared on WhatsApp. Clients open one public link
(`/<studio>`, e.g. `/pilates`), see the current poster and can sign up ("Idę") or decline
("Nie tym razem") with their first name. The owner sees visit statistics and sign-ups.

Data lives in Cloud Firestore and is read and written through the Firestore REST API
(`public/js/rest.js`). Access control is enforced by Firestore security rules (`firestore.rules`).
The UI is in Polish.

## 2. Scope

**In scope**

| Area                 | What is tested                                                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Creator              | All 7 steps, autosave of drafts, schedules (single dates and weekly timetable), prices, expiry date, look settings |
| Publishing           | One live announcement at a time, replacement, hiding, expiry at Polish midnight, fallback to the visiting card     |
| Public board         | What a client sees, sign-up and cancellation, error and retry states                                               |
| Privacy and security | Owner isolation, public projections without private fields, link sanitising                                        |
| Statistics           | Visit counters per day / week / month / year, sign-up totals                                                       |
| Poster and sharing   | Drawing of all backgrounds and layouts, download, share text                                                       |
| API                  | The REST contract between the app and its backend (see section 3)                                                  |
| Accessibility        | Automated WCAG 2.1 A/AA scan of key screens with axe-core                                                          |
| Phone layout         | Forms and timetables on a narrow phone screen                                                                      |

**Out of scope**

| Item                                                                          | Reason                                                                                    |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Real Google sign-in                                                           | Replaced by a fake sign-in in the local server; cannot be automated safely                |
| Production Firebase project                                                   | Tests never read or write production data (`TESTING.md`)                                  |
| Native iOS behaviour (Safari photo saving, WhatsApp app, home-screen install) | Needs a physical device; manual list in `docs/pilot-checklist.md`                         |
| Load and performance testing                                                  | Small single-studio product; no performance requirement written down                      |
| Pixel-perfect visual regression                                               | Poster tests check drawing commands; screenshots are review artifacts only (`TESTING.md`) |
| Browsers other than Chromium and WebKit (e.g. Firefox)                        | Target users are on phones (iPhone / Android); Firefox is not configured                  |

## 3. Test levels

| Level                       | Tool                                                                                           | Where                                                | What it proves                                                                                                                       |
| --------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 🧩 Unit                     | Node test runner (`node --test`)                                                               | `tests/unit/`                                        | Pure logic: dates and expiry, visibility, schedules, statistics, poster content, share text, number encoding                         |
| 🔌 Integration (API client) | Node test runner + in-memory fake of the Firestore REST API (`tests/support/rest-fixture.mjs`) | `tests/integration/*.test.mjs` except the file below | The real app modules send the right REST requests and handle responses, lost responses, conflicts and paging                         |
| 🔌 API (HTTP)               | Node test runner + real HTTP requests                                                          | `tests/integration/local-server-api.test.mjs`        | Contract of the local REST endpoint `/__local/documents/...`: status codes, preconditions, validation, security headers, persistence |
| 🔒 Security rules (API)     | Firestore emulator + `@firebase/rules-unit-testing`                                            | `tests/rules/`                                       | Who may read and write what, including real REST commits routed to the emulator                                                      |
| 🌐 End-to-end (UI)          | Playwright                                                                                     | `tests/e2e/*.spec.mjs`                               | Full user flows in a phone browser against the local server                                                                          |
| ♿ Accessibility            | Playwright + `@axe-core/playwright`                                                            | `tests/e2e/a11y.spec.mjs`                            | No WCAG 2.1 A/AA violations that axe can detect on key screens                                                                       |
| 🔍 Exploratory              | Manual, Playwright-driven browser                                                              | [EXPLORATORY-TESTING.md](EXPLORATORY-TESTING.md)     | Problems that scripted tests do not look for                                                                                         |

**Which tests count as API tests.** The app has no own backend; its "API" is the Firestore REST
API, plus a local server (`scripts/local-server.mjs`) that imitates it for development and the
browser tests.

- `tests/integration/local-server-api.test.mjs` (17 tests) sends real HTTP requests to the local
  server and checks status codes and bodies. These are API tests in the strict sense. Note that
  they test the local stand-in, not Google's servers.
- `tests/rules/firestore.test.mjs` (17 tests) checks the security rules at the database boundary.
  Several of them send real REST requests from the app's own client code to the Firestore emulator
  ("real REST signup commit…", "owner REST publication…"). They count as API security tests. They
  need Java 21 and were not run on this machine.
- The other integration tests (23) call the app's REST client functions while `fetch` is replaced
  by an in-memory fake. They check the requests the client builds (for example the `runQuery` body)
  and how it reacts to responses. They are client-side contract tests, not tests of a server.
- UI tests that read data through `request.get('/__local/...')` to check what was saved are still
  UI tests and are not counted as API tests.

## 4. Test design techniques

| Technique                | Where it is used (examples)                                                                                                                                         |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Equivalence partitioning | Valid / invalid prices (`120`, `120,50` valid; `-50`, `12 0`, `-50abc` invalid); live / draft / hidden / expired announcements                                      |
| Boundary value analysis  | Expiry at Polish midnight on both daylight-saving change days (unit); request body over 10 MB (API); 200-character title and 40-character name limits (exploratory) |
| State transitions        | Announcement: draft → live → hidden / expired → visiting card fallback; sign-up: none → "Idę" → cancelled                                                           |
| Error guessing           | Lost responses, double clicks, concurrent sign-ups and publications, blocked browser storage, spaces-only names                                                     |
| Decision tables          | Which item the board shows (announcement visible, expired, card checked / unchecked)                                                                                |
| Exploratory testing      | One time-boxed session, see [EXPLORATORY-TESTING.md](EXPLORATORY-TESTING.md)                                                                                        |
| Accessibility checks     | axe-core WCAG 2.1 A/AA scans of 7 owner and client screens (structure and colour contrast separately)                                                               |

## 5. Environments actually used

| Item                | Value                                                                                                                                                 |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| OS                  | Windows 11 Home (local run, 2026-12-02); Ubuntu (GitHub Actions CI, per `.github/workflows/ci.yml`)                                                   |
| Node.js             | v26.2.0 locally (project requires ≥ 22.14.0)                                                                                                          |
| Browsers (e2e)      | Playwright 1.63 projects `mobile-chromium` and `mobile-webkit`, both with the iPhone 13 device profile (viewport 390 × 664, touch, mobile user agent) |
| Exploratory browser | Chromium 158 via Playwright, viewports 390 × 844 and 1280 × 800                                                                                       |
| Backend             | Local server `scripts/local-server.mjs` with an isolated data folder; fake sign-in; no Firebase calls                                                 |
| Rules emulator      | Firestore emulator on `127.0.0.1:8188`, demo project `demo-tapin` (CI only; Java 21 not installed locally)                                            |

## 6. Entry and exit criteria

**Entry:** `npm ci` succeeds; Playwright browsers installed; lint and format checks pass; the local
server starts.

**Exit (release):**

- [x] All unit, integration and API tests pass.
- [x] All e2e tests pass, or a failure is shown to be a timing problem under machine load by re-running
      it alone (reported as flaky, not hidden).
- [ ] The rules suite passes in CI. _Not verified in the 2026-12-02 run: the suite was not run (no Java 21 locally) and the report has no CI result._
- [x] No open defect of severity Major or Critical. Minor defects are listed in the test report.

## 7. Risks and mitigations

| Risk                                             | Impact                                   | Mitigation                                                                               |
| ------------------------------------------------ | ---------------------------------------- | ---------------------------------------------------------------------------------------- |
| The local server does not enforce security rules | A rules mistake could pass e2e tests     | Separate rules suite on the real emulator in CI                                          |
| Rules suite cannot run without Java 21           | Rules not verified on every machine      | Runs in the CI `rules` job                                                               |
| Two owners or two tabs publish at once           | Two live announcements                   | Atomic commits with preconditions; integration tests for concurrent publication          |
| Lost network responses on phones                 | Double sign-ups or wrong counters        | Retry and reconciliation logic, covered by integration tests                             |
| Polish time zone and daylight saving             | Announcement expires a day early or late | Unit tests on both DST changes; e2e test for midnight without reload                     |
| WebKit on Windows differs from iPhone Safari     | Bugs only on real iPhones                | WebKit project in Playwright; manual pilot checklist for native features                 |
| Machine load causes slow WebKit runs             | False failures                           | 60 s timeout for WebKit, `retries: 2` in CI, failures re-run alone before being reported |

## 8. Tools

Node test runner, Playwright 1.63 (Chromium, WebKit), `@axe-core/playwright`,
`@firebase/rules-unit-testing` with the Firestore emulator, ESLint 10, Prettier 3, Husky and
lint-staged (pre-commit), GitHub Actions.
