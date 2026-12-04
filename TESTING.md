# Testing

During development, run focused tests for the changed code; run the full suites, browser tests and emulator tests before merging. Never use production writes or production data in automated tests.

## Suites

| Command | Scope | Environment |
| --- | --- | --- |
| `npm test` | `tests/unit/**/*.test.mjs` | Node, no network or database |
| `npm run test:integration` | `tests/integration/**/*.test.mjs` | Real modules with in-memory REST adapter |
| `npm run test:rules` | `tests/rules/firestore.test.mjs` | Real Firestore emulator, demo-tapin, loopback 8188 |
| `npm run test:e2e` | `tests/e2e/**/*.spec.mjs` | Mobile Chromium and mobile WebKit (iPhone 13), isolated local server on 4174 |
| `npm run lint` | Application, scripts and tests | ESLint |
| `npm run format:check` | Application JS, scripts, tests and root configuration | Prettier |

Use `npm.cmd` on Windows PowerShell. Install with `npm ci`.
Install the browsers with `npx playwright install chromium webkit`.
Rules require Java 21 on PATH or `TAPIN_JAVA`, and the emulator from `firebase setup:emulators:firestore` or `TAPIN_FIRESTORE_JAR`.
An optional runtime in `.local-data/tools/java/` is detected automatically.

Focused commands:

```sh
node --test tests/unit/visibility.test.mjs
node --test --test-name-pattern="lost commit response" tests/integration/signup.test.mjs
npm run test:e2e -- tests/e2e/board.spec.mjs
```

The browser runner owns and stops its Node server directly, avoiding Windows shell teardown issues. Browser fixture data stays in ignored `.local-data/e2e/`; each test uses independent browser state and records. Shared helpers live in `tests/support/`.
Only the rule suite verifies authorization. The local REST adapter does not enforce Firestore rules.

## Covered behavior

- Inclusive Polish-midnight expiry, optional dates and visiting-card fallback.
- Shared schedule persistence, weekly layouts, poster content and styles.
- Atomic publication, concurrent replacement conflicts and paginated lists.
- Signup retries, dropped responses, concurrent participants and cancellation.
- Complete private history, migration and rejecting oversized schedules.
- Atomic counters and rollover without owner-triggered resets.
- Owner isolation, private names/history, hidden drafts and expiry enforcement.
- Real REST commits against Firestore rules, public request failures and mobile forms.

## Limits

Mobile Chromium is not a physical iPhone. Native Safari photo saving, WhatsApp and home-screen installation require `docs/pilot-checklist.md` checks.
Poster tests inspect drawing commands and content; screenshots are review artifacts, not a cross-platform pixel baseline.
Production Google login is not exercised locally.
GitHub Actions run on every push to `main`, on pull requests and on manual dispatch (`.github/workflows/ci.yml`): job `test` runs lint, unit, integration and browser tests (Chromium and WebKit); job `rules` runs the Firestore rule suite with Java 21 and the Firestore emulator. No automated deployment is configured. Ad-hoc exploratory checks run outside these suites are not part of the repository coverage.
