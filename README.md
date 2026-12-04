# Tapin

[![CI](https://github.com/abordotdev/tapin-qa/actions/workflows/ci.yml/badge.svg)](https://github.com/abordotdev/tapin-qa/actions/workflows/ci.yml)

Event announcements with online sign-ups. The organizer creates an announcement in a step-by-step
editor, publishes it on a public page and shares one link; people open it and sign up. The owner panel
shows visits and sign-ups. The demo data uses a pilates studio.

**Live demo board:** [tapin-studio.web.app/pilates](https://tapin-studio.web.app/pilates)
(public, read-only, shows the demo studio's current board). The owner panel is at `/panel` and needs
a Google account with granted access.

<img src="docs/screenshots/demo.gif" width="400" alt="Phone tour of the app with fictional local data: the owner start screen for Pilates studio with visit and sign-up counters, the announcement creator stepped through to the live poster preview of Warsztaty oddechu (Poniedziałek 18:00, 30 min), visit and sign-up statistics, the Witamy! visiting card preview, and the public board with the poster and the sign-up buttons Idę and Nie tym razem">

The app is built for the Polish market, so the whole UI is in Polish.

<p>
  <img src="docs/screenshots/owner-dashboard.png" alt="Owner panel start screen for Pilates studio: board address, total visits, visits and sign-ups for the current announcement, and a visibility switch" width="260">
  <img src="docs/screenshots/poster-editor-preview.png" alt="Announcement creator, step 5 of 7 Wygląd: live poster preview of Warsztaty oddechu (Poniedziałek 18:00, 30 min) above the background and text style tabs" width="260">
  <img src="docs/screenshots/visit-statistics.png" alt="Visit statistics for the announcement Warsztaty oddechu: visits today, this week, this month and in total, plus sign-up answers Idę and Nie tym razem" width="260">
</p>

_Owner panel: start screen with key numbers · poster editor with a live preview · visit statistics._

<p>
  <img src="docs/screenshots/phone-public-announcement.png" alt="Public board of Pilates studio on a phone: the Warsztaty oddechu poster, an empty first-name field and the sign-up buttons Idę and Nie tym razem" width="200">
  <img src="docs/screenshots/phone-poster-editor.png" alt="Poster editor on a phone: live preview of Warsztaty oddechu with the style tabs and background choices below" width="200">
  <img src="docs/screenshots/phone-price-editor.png" alt="Price step on a phone: price description, a single-entry price of 55 zł and a pass of 10 entries" width="200">
  <img src="docs/screenshots/phone-owner-dashboard.png" alt="Owner start screen for Pilates studio on a phone with visit and sign-up counters and the bottom menu" width="200">
</p>

_On a phone: what the client sees and signs up on · poster editor · price editor · owner start screen._

<p>
  <img src="docs/screenshots/poster-final.png" alt="Finished poster image: Pilates studio, title Warsztaty oddechu, a two-line invitation with emoji and the time Poniedziałek 18:00, 30 min on a floral background" width="300">
</p>

_The finished poster image the owner downloads or shares on WhatsApp._

## Tech stack

- Plain HTML, CSS and JavaScript ES modules, no framework and no build step.
- Firebase Hosting, Cloud Firestore through its REST API, Firebase Authentication (Google
  sign-in) with the SDK bundled locally in `public/vendor/`.
- Firestore security rules in `firestore.rules`.
- Poster images drawn on `<canvas>`; sharing through the Web Share API.
- Dev tooling: Node 22.14+, Playwright, axe-core, ESLint, Prettier, Husky with lint-staged.

## Quick start

**Prerequisites**

- Node.js 22 (`.node-version`; `package.json` requires `>=22.14.0`) and npm.
- Java 21 only for the Firestore security rules suite (`npm run test:rules`), which also needs the
  Firestore emulator.

**Install and run the app**

```sh
npm ci
npm run dev
```

Open `http://localhost:4173/panel` (owner panel) or `http://localhost:4173/pilates` (public
board). The local server replaces Google sign-in and the Firestore REST API with a local store in
`.local-data/` and never writes to Firebase. See [local development](scripts/LOCAL-DEVELOPMENT.md).

**Firebase config:** the web config values (`apiKey`, `appId`, `messagingSenderId`) were removed
from this public copy. Local development and all test suites do not need them (they use the local
server, in-memory adapters and the emulator). To run the app against your own Firebase project, set
your config in `public/js/firebase.js` and the API key in `public/js/rest.js`.

## Testing at a glance

Results of the run on 2026-12-02 (Windows 11, Node 26). Details:
[test report](docs/testing/TEST-REPORT.md).

**Re-run on 2026-12-04** before publishing, with the same commands as CI: unit 85 / 85, integration 40 / 40, end-to-end 147 passed and 1 skipped by design.

| Level                    | Tool                                                           | What it covers                                                                           | Result (2026-12-02)                                                                                                     |
| ------------------------ | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Unit                     | Node test runner (`node --test`)                               | Dates and expiry, visibility, schedules, statistics, poster content, share text          | 85 / 85 passed                                                                                                          |
| Integration (API client) | Node test runner + in-memory fake of the Firestore REST API    | Publication, sign-ups, drafts, history, paging, concurrency and lost responses           | 23 / 23 passed                                                                                                          |
| **API**                  | Node test runner + real HTTP requests to the local REST server | Status codes, validation, preconditions, atomic commits, Host/Origin checks, persistence | 17 / 17 passed                                                                                                          |
| End-to-end               | Playwright, iPhone 13 profile in Chromium and WebKit           | Owner panel and creator flows, public board, sign-ups, poster preview                    | 115 passed, 1 skipped, 6 timed out under machine load; all 6 passed when re-run alone (flaky)                           |
| Accessibility            | Playwright + `@axe-core/playwright` (WCAG 2.1 A/AA)            | Public board, owner start, creator, statistics, menu, history                            | 26 / 26 passed: 12 scans clean (6 screens × 2 browsers), 14 known violations kept as expected failures (BUG-02, BUG-05) |
| Security rules (API)     | Firestore emulator + `@firebase/rules-unit-testing`            | Owner isolation, private data, public projections, sign-up and counter rules             | 17 tests, not run locally (needs Java 21); runs in CI                                                                   |
| Static checks            | ESLint, Prettier                                               | Application code, scripts and tests                                                      | Clean                                                                                                                   |
| Exploratory              | Manual, Playwright-driven Chromium                             | Creator, publishing, sign-ups, account; phone and desktop                                | 1 session, 3 new bugs (BUG-02 to BUG-04)                                                                                |

## Test documentation

| Document                                                   | What it contains                                                                                                    |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| [Test plan](docs/testing/TEST-PLAN.md)                     | Scope, test levels (including which tests count as API tests), techniques, environments, entry/exit criteria, risks |
| [Test cases](docs/testing/TEST-CASES.md)                   | 30 test cases in 9 scenarios with steps, expected results, the automating test and a real status                    |
| [Test report](docs/testing/TEST-REPORT.md)                 | The 2026-12-02 run: commands, numbers per suite, flaky tests, defects, what was not tested                          |
| [Exploratory testing](docs/testing/EXPLORATORY-TESTING.md) | One time-boxed session: charter, notes, findings, questions                                                         |
| [Bug reports](BUG-REPORTS.md)                              | One fixed bug found by the e2e suite, three open bugs from exploratory testing and one from the accessibility tests |
| [Changelog](CHANGELOG.md)                                  | What changed in each release, including the QA work                                                                 |

## What is tested

Tests are grouped by feature. Each group lists what must work (positive checks) and what must
fail safely (negative and edge cases). The level is shown in brackets: unit, integration, api,
e2e (browser), a11y or rules (database security). Test-case IDs link to
[TEST-CASES.md](docs/testing/TEST-CASES.md).

### 1. Creating an announcement or a visiting card

The owner fills in a step-by-step creator: text, dates or a weekly timetable, prices, look.

- **Positive:** every step keeps its fields and the whole record is saved (e2e, TC-01); a draft is
  saved automatically between steps (e2e, integration); weekly timetables with several classes a
  day survive save and reopen (unit, e2e, TC-06); hours typed on a numeric keyboard become a
  24-hour clock (unit); an uploaded logo keeps its detail (e2e).
- **Negative and edge cases:** an invalid expiry date is flagged, but optional fields are not
  forced (e2e, TC-02); empty fields stay empty instead of being filled with defaults (unit, rules,
  TC-04); removing classes or leaving an hour blank still saves the chosen days (e2e); a failed
  autosave keeps the content and retries without publishing (e2e, TC-05); an oversized timetable
  is rejected before anything is written, not cut short (integration); invalid numbers never reach
  the database (unit).

### 2. Publishing and what the board shows

Only one announcement is live at a time; when none is live, the board shows the visiting card.

- **Positive:** publishing a new announcement hides the old one in a single step (integration,
  TC-07); "Zapisz" publishes immediately (e2e); a hidden or expired announcement falls back to the
  visiting card (unit, e2e, TC-11).
- **Negative and edge cases:** if replacing fails, the old announcement stays live (integration,
  TC-08); two publications at the same moment have at most one winner (integration, TC-09);
  drafts and hidden announcements never reach the board (unit, rules); expiry happens at midnight
  Polish time, including both daylight-saving changes, without reloading the page (unit, e2e,
  TC-10); a deleted draft cannot be brought back by publishing it (integration).

### 3. Client sign-ups

A client opens the link, types a first name and taps "Idę" or "Nie tym razem".

- **Positive:** sign-up and cancellation persist across page reloads (e2e, TC-12); two clients
  signing up at the same moment are both counted (integration); a real REST sign-up commit, retry
  and cancellation keep the counter consistent (rules, api).
- **Negative and edge cases:** expired, disabled and draft announcements reject sign-ups (rules,
  TC-16); a sign-up whose response was lost is not counted twice (integration, TC-15); a
  cancellation whose response was lost lowers the counter only once (integration); a failed
  sign-up writes neither the name nor the counter (integration); blocked browser storage does not
  leave a broken sign-up (integration); guests cannot make counters negative (rules).

### 4. Privacy and security

- **Positive:** the owner sees sign-up names and their own history (rules); the public page reads
  only public data (e2e, integration).
- **Negative and edge cases:** two owners cannot read, list or change each other's data (rules,
  TC-19); guests cannot change studio content or the owner (rules); the public page never
  requests owner documents or statistics (e2e, TC-17); private fields cannot leak into public
  data, including fields added in the future (unit, rules); links that could run code or carry
  passwords are rejected (unit, TC-18); after switching accounts, the previous studio's data is
  cleared (e2e).

### 5. Visit statistics

- **Positive:** visits are counted per day, week and month using the Polish calendar (unit); the
  board and the visiting card have separate counters (unit, integration).
- **Negative and edge cases:** a visit counts only for the studio in the URL (e2e, TC-20); two
  visits at the same moment are both kept (integration, TC-21); a lost visit response is retried
  once (integration); opening the statistics screen does not change or reset them (unit).

### 6. Poster and sharing

The app draws a poster image that the owner downloads or shares on WhatsApp.

- **Positive:** all backgrounds and layouts render (unit); the downloaded image matches the
  preview (e2e, TC-22); the share sends one image and one board link (unit); the preview redraws
  when Polish letters of the font arrive (e2e, regression test for BUG-01, TC-24).
- **Negative and edge cases:** long titles and descriptions wrap without being cut off (unit);
  "Pobierz" (download) does not save the announcement, while sharing saves first (e2e).

### 7. Phone layout and loading

- **Positive:** forms, timetable controls and a large seven-day timetable fit a narrow phone
  screen (e2e).
- **Negative and edge cases:** a failed load shows a clear "try again" action instead of a
  technical error (e2e); both creators load without script errors (e2e).

### 8. REST API (local server)

The app talks to Firestore through its REST API. In development and in the browser tests, the
local server `scripts/local-server.mjs` answers the same requests at `/__local/documents/...`.

- **Positive:** a document is created, read, updated with an update mask, listed page by page and
  deleted (api); `runQuery` returns only matching documents (api); a commit increments a counter
  (api); writes survive a server restart (api); the served REST client and sign-in module point
  at the local API and never at Firebase (api).
- **Negative and edge cases:** a duplicate id returns `409` (api, TC-26); a commit with a stale
  precondition returns `409` and writes nothing (api, TC-27); a foreign `Host` or `Origin` returns
  `403` (api, TC-28); invalid ids and paths return `400`, missing documents `404` (api, TC-29);
  a write outside `studios/` returns `400`; an unsupported method returns `405`; a body over 10 MB
  returns `413`; a path that tries to leave the `public/` folder returns `403` (api).

### 9. Accessibility

- **Positive:** the public board with its sign-up form, the owner start screen, two creator steps,
  the statistics screen and the "Więcej" menu have no WCAG 2.1 A/AA violations that axe can find,
  apart from colour contrast (a11y, TC-30).
- **Negative and edge cases:** known violations are kept visible as expected failures with
  `test.fail()`, not hidden: grey secondary text below the 4.5:1 contrast ratio on all six
  screens (BUG-05), and a history entry for an untitled announcement without an accessible name
  (BUG-02, TC-25) (a11y).

## Bugs found

| ID     | Title                                                                                               | Severity | Found by         | Status                 |
| ------ | --------------------------------------------------------------------------------------------------- | -------- | ---------------- | ---------------------- |
| BUG-01 | Live poster preview keeps Polish letters in the fallback font                                       | Minor    | e2e suite        | Fixed, regression test |
| BUG-02 | An announcement without a title shows as a blank tile in "Historia" and as „” in the replace dialog | Minor    | exploratory      | Open                   |
| BUG-03 | Poster price line is always left-aligned under a centered "CENNIK" heading                          | Minor    | exploratory      | Open                   |
| BUG-04 | A name made only of spaces silently blocks sign-up with no message                                  | Minor    | exploratory      | Open                   |
| BUG-05 | Grey secondary text is below the WCAG AA contrast ratio on every main screen                        | Minor    | a11y tests (axe) | Open                   |

Full reports with steps, expected and actual results and screenshots: [BUG-REPORTS.md](BUG-REPORTS.md).

## Test automation architecture

| Part                        | How it works                                                                                                                                                                                     |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unit and integration runner | Node's built-in test runner (`node:test`, `node:assert/strict`); no extra framework                                                                                                              |
| Browser tests               | Playwright 1.63, `workers: 1`, two projects: `mobile-chromium` and `mobile-webkit`, both with the iPhone 13 profile (390 × 664 viewport, touch, mobile user agent)                               |
| Isolated backend            | `scripts/test-browser.mjs` starts the local server on port 4174 with its own data folder `.local-data/e2e/`, deletes old data first, runs Playwright and stops the server                        |
| Fake sign-in                | The local server serves `/__local/auth.js` instead of Google sign-in. Each e2e test creates its own studio with a random id and rewrites the fake user id to match, so tests never share data    |
| No production traffic       | Every e2e test blocks `https://firestore.googleapis.com/**`; the integration fake throws on any other network destination                                                                        |
| In-memory REST fake         | `tests/support/rest-fixture.mjs` replaces `fetch` with the same store the local server uses (`scripts/local-store.mjs`), records every request and lets a test inject failures or lost responses |
| Fake clock                  | Midnight expiry is tested with Playwright's `page.clock`, without waiting for real time                                                                                                          |
| Rules emulator              | `scripts/test-rules.mjs` starts the Firestore emulator on `127.0.0.1:8188` (project `demo-tapin`); some rules tests send the app's real REST requests to it                                      |
| Test data                   | Created per test through the local REST API (`request.post('/__local/documents/...')`) and checked the same way; no shared fixtures                                                              |
| Helpers                     | `tests/support/date-input.mjs` fills date inputs the same way in Chromium and WebKit                                                                                                             |

```text
tests/
├── unit/          15 files – pure logic: dates, visibility, schedules, poster content, statistics, share text
├── integration/   7 files – app REST client against an in-memory fake + HTTP API tests of the local server
├── e2e/           4 specs – Playwright flows on the phone profile, plus the axe accessibility spec
├── rules/         1 file  – Firestore security rules on the emulator
└── support/       shared helpers: REST fake, date input
```

The test files sit in `tests/`, not next to the code, because the app has no build step and
`public/` is deployed as it is.

## API testing

Tapin has no own backend. The browser calls the **Firestore REST API** directly
(`public/js/rest.js`: document `GET`/`PATCH`/`POST`, `:runQuery`, `:commit` with preconditions and
field transforms). There is no OpenAPI or Swagger file, because the API is Google's. API-level
testing is done in three places:

| Suite                                                    | Calls                                                  | What it proves                                                                                                |
| -------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `tests/integration/local-server-api.test.mjs` (17 tests) | Real HTTP to `scripts/local-server.mjs`                | The local stand-in follows the request/response contract the app relies on, and refuses unsafe requests       |
| `tests/rules/firestore.test.mjs` (17 tests)              | App REST client and Firestore SDK against the emulator | Security rules at the database boundary, including real REST commits                                          |
| Other `tests/integration/*.test.mjs` (23 tests)          | App REST client with `fetch` replaced by a fake        | The requests the client builds and how it handles conflicts, paging and lost responses (client-side contract) |

Endpoints covered by the HTTP API tests:

| Endpoint                                                 | Positive checks                                                                                  | Negative checks                                                                                                                                                                                         |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /__local/documents/{path}`                          | Existing document `200`; collection paging with `pageSize` and `nextPageToken`; empty collection | Missing document `404`; path outside `studios/` or with unsafe characters `400`; foreign `Host` `403`                                                                                                   |
| `POST /__local/documents/{collection}?documentId=`       | Create `200` with full document name                                                             | Duplicate id `409 ALREADY_EXISTS`; missing or invalid id `400`; foreign `Origin` `403`; body over 10 MB `413`                                                                                           |
| `PATCH /__local/documents/{path}?updateMask.fieldPaths=` | Only masked fields change                                                                        | Missing document `404 NOT_FOUND`                                                                                                                                                                        |
| `DELETE /__local/documents/{path}`                       | Document gone afterwards                                                                         | `PUT` `405`                                                                                                                                                                                             |
| `POST /__local/documents/{parent}:runQuery`              | Only documents matching the field filter                                                         | –                                                                                                                                                                                                       |
| `POST /__local/documents/:commit`                        | Increment transform; write with a fresh `updateTime`                                             | Stale `updateTime` `409` and nothing written; `exists:false` on an existing document `409`; `exists:true` on a missing one `400`; increment on a missing document `404`; write outside `studios/` `400` |

Example (from TC-27):

```http
POST /__local/documents/:commit
{"writes":[
  {"update":{"name":".../studios/pilates/announcements/api-commit-new","fields":{...}}},
  {"update":{"name":".../studios/pilates/announcements/api-commit","fields":{...}},
   "currentDocument":{"updateTime":"2000-01-01T00:00:00Z"}}]}

HTTP/1.1 409
{"error":{"message":"FAILED_PRECONDITION"}}   – and neither document was written
```

The API tests start their own server on a free port with a temporary data folder, so they can
run next to the dev server and the e2e server. Set `TAPIN_API_TEST_PORT` to choose the port.

## Accessibility and device coverage

- **Accessibility:** `tests/e2e/a11y.spec.mjs` runs axe-core with the tags `wcag2a`, `wcag2aa`,
  `wcag21a` and `wcag21aa` in both browsers: for 6 screens one scan without the contrast rule and
  one contrast-only scan, plus the history screen with an untitled entry (13 tests per browser).
  Known violations stay visible as `test.fail()` with the bug ID; once a bug is fixed, the test
  reports "expected to fail, but passed" and the mark must be removed. The e2e flows also find elements by role and accessible name
  (`getByRole`), so missing labels break them.
- **Browsers and devices:** Chromium and WebKit with the iPhone 13 profile. Firefox and real
  devices are not automated; native iPhone features (photo saving, WhatsApp, home-screen install)
  are on the manual [pilot checklist](docs/pilot-checklist.md).
- **Visual checks:** poster tests check drawing commands and content, not pixels. Some e2e tests
  save review screenshots to `.local-data/e2e/`; they are not a pixel baseline.

## CI pipeline

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on pushes to `main`, on pull requests
and on manual dispatch. Older runs of the same branch are cancelled.

| Job                                        | Steps                                                                                                                                                                                                            |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `test` (Ubuntu, Node from `.node-version`) | `npm ci` → lint → unit → integration (includes the API tests) → install Chromium and WebKit → e2e with the `list` and `html` reporters → on failure, upload `playwright-report/` and `test-results/` for 14 days |
| `rules` (Ubuntu, Java 21)                  | `npm ci` → download and cache the Firestore emulator → rules tests                                                                                                                                               |

**Flaky-test policy:** in CI Playwright retries a failed test up to 2 times (`retries: 2` when
`CI` is set); a test that passes on a retry is still reported as "flaky", so retries never hide a
problem. Locally there are no retries. WebKit tests have a 60 s timeout because WebKit is several
times slower on the same machine.

## How to run the tests

```sh
npm ci
npx playwright install chromium webkit   # once
npm test                                  # unit
npm run test:integration                  # integration + HTTP API tests
npm run test:e2e                          # Playwright (starts its own server on port 4174)
npm run test:e2e -- tests/e2e/a11y.spec.mjs   # accessibility only
npm run test:rules                        # Firestore rules; needs Java 21 and the emulator
npm run lint
npm run format:check
```

Run the browser tests with `npm run test:e2e`, not `npx playwright test`: the script starts the
isolated test server first. On Windows PowerShell use `npm.cmd`.

**Reports:** the local reporter is `list` (console). Add `-- --reporter=html` for an HTML report in
`playwright-report/`. Traces are kept for failed tests (`trace: 'retain-on-failure'`) and
screenshots are taken on failure, both in `test-results/`; open a trace with
`npx playwright show-trace <file>`. More detail in [TESTING.md](TESTING.md).

## Known limitations

- Firefox and desktop browsers are not in the e2e suite; it runs only Chromium and WebKit with the
  iPhone 13 profile.
- Real devices are not automated; native iPhone features (photo saving, WhatsApp, home-screen
  install) are checked by hand with the [pilot checklist](docs/pilot-checklist.md).
- The Firestore security rules suite was not run locally on 2026-12-02 (Java 21 is not installed);
  it runs in the CI `rules` job.
- Real Google sign-in and production Firebase are not exercised by the tests; the local server
  replaces them.
- Poster tests check drawing commands and content, not pixels; there is no visual baseline.
- No load or performance testing.

Details: [Not tested and why](docs/testing/TEST-REPORT.md#5-not-tested-and-why).

## Architecture

Plain HTML, CSS and JavaScript ES modules, served as they are. There is no framework and no build
step. Two pages share the modules in `public/js/`:

| Page                                    | Entry module | Role                                                                                   |
| --------------------------------------- | ------------ | -------------------------------------------------------------------------------------- |
| Public board `/<studio>` (`board.html`) | `board.js`   | No sign-in. Reads public projections, records a visit, handles sign-ups                |
| Owner panel `/panel` (`panel.html`)     | `panel.js`   | Google sign-in, hash routes (`#/`, `#/new`, `#/edit/...`, `#/history`, `#/stats`, ...) |

| Module group       | Files                                                                                                                                         | Responsibility                                                                                                                            |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Data access        | `rest.js`                                                                                                                                     | The only place that talks to Firestore (REST, not the SDK streaming connection)                                                           |
| Domain logic       | `studio.js`, `signup.js`, `statistics.js`, `private-metrics.js`, `public-data.js`, `dates.js`, `when.js`, `week.js`, `price.js`, `history.js` | Publishing, sign-ups, counters, public projections, Polish dates, schedules, prices. Mostly pure functions, unit-tested without a browser |
| Poster and sharing | `poster.js`, `share.js`                                                                                                                       | Draws the poster on `<canvas>`; prepares the Web Share request                                                                            |
| UI                 | `panel-ui.js`, `creators.js`, `creator-*.js`, `schedule-editor.js`, `price-editor.js`, `stats-ui.js`, `account-ui.js`, `pearl*.js`, `dom.js`  | Screens and form controls                                                                                                                 |
| Sign-in            | `firebase.js`                                                                                                                                 | Firebase Authentication only; the SDK is bundled in `public/vendor/`                                                                      |

```mermaid
flowchart LR
  subgraph Browser
    Panel[Owner panel<br/>panel.js + UI modules]
    Board[Public board<br/>board.js]
    Domain[Domain logic<br/>studio, signup, statistics, public-data]
    Rest[rest.js]
  end
  Panel --> Domain
  Board --> Domain
  Domain --> Rest
  Rest -->|Firestore REST API| FS[(Cloud Firestore<br/>+ security rules)]
  Rest -.->|development and tests| Local[scripts/local-server.mjs<br/>/__local/documents]
```

Key design decisions visible in the code:

- **Owner data and public data are separate documents.** `public-data.js` builds explicit public
  projections from an allow-list of fields, so a new private field cannot become public by
  accident (unit and rules tests check this).
- **Writes that must happen together use one atomic `:commit`** with preconditions
  (`currentDocument`), e.g. replacing the live announcement or a sign-up plus its counter.
- **Clients have no account.** A sign-up is identified by a random id kept in the client's
  browser, which allows changing the answer later.
- **Security is enforced by Firestore rules** (`firestore.rules`), not by the client.
- **The local server swaps only two things** in its responses: the REST base URL and the sign-in
  module. Production source in `public/` contains no test switches.

## Code quality and conventions

| Tool                | Configuration                                                                                                                         | How it is enforced                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| ESLint 10           | `eslint.config.mjs`: recommended rules, browser globals for `public/js`, Node globals for scripts and tests, `eslint-config-prettier` | `npm run lint` with `--max-warnings=0`; pre-commit hook; CI                                     |
| Prettier 3          | `.prettierrc.json`: single quotes, semicolons, width 100                                                                              | `npm run format:check`; pre-commit hook                                                         |
| Husky + lint-staged | `.husky/pre-commit` runs `npx lint-staged`                                                                                            | Staged `*.js`/`*.mjs` get `eslint --fix` and Prettier; `*.css`, `*.html`, `*.json` get Prettier |
| Node version        | `.node-version` (22) and `engines` `>=22.14.0` in `package.json`                                                                      | CI uses `.node-version`                                                                         |

There is no type checker (no TypeScript, no `checkJs`), no coverage measurement and no
`.gitattributes` file.

Lint and format checks passed on 2026-12-02 (`npm run lint`, `npm run format:check`).

## Quality gates

Before a change is merged, the CI workflow must pass both jobs: `test` (lint, unit, integration
with API tests, e2e with accessibility checks in Chromium and WebKit) and `rules` (Firestore
security rules on the emulator). Locally, the pre-commit hook blocks a commit with lint errors
in staged files. Branch protection settings are not part of the repository, so they cannot be
shown here.

## Good practices in this code base

- **Pull requests:** In the original, private repository, feature work was done on a separate branch and merged into `main` through a pull request. This public copy starts with a fresh history, so that pull request is not visible here.
- **Separation of concerns:** one data-access module (`rest.js`), domain logic in small modules,
  UI separate; the public board does not load the owner panel or the sign-in SDK.
- **Test isolation:** each e2e test has its own studio and browser state; the e2e server has its
  own data folder; API tests use a temporary folder and a free port.
- **No production data in tests:** Firestore calls are blocked in e2e tests and the fake refuses
  any non-Firestore destination.
- **No secrets in the repository:** the Firebase web config values were removed from this public
  copy; `.gitignore` excludes `.env*`, keys and service-account files.
- **Error handling for phones:** retries for lost responses, preconditions against conflicts, a
  clear "try again" screen instead of a technical error, Polish messages for bad files and links.
- **Accessible markup:** buttons and switches have roles and labels (`role="switch"`,
  `aria-label`), the poster image has a text alternative, tests use accessible names.
- **Self-hosted SDK:** the Firebase SDK is served from the app's own domain (`public/vendor/`),
  not from a CDN.

## Project structure

| Path            | Contents                                                                   |
| --------------- | -------------------------------------------------------------------------- |
| `public/`       | The deployed app (board, owner panel, assets)                              |
| `tests/`        | `unit/`, `integration/`, `e2e/`, `rules/` and shared helpers in `support/` |
| `scripts/`      | Local server and store, test runners, release version script               |
| `docs/testing/` | Test plan, test cases, test report, exploratory session, bug evidence      |
| `docs/`         | Specs, user guide (Polish), pilot checklist, screenshots                   |

## License

© 2026 abordotdev. All rights reserved. The code is shared for portfolio review.
