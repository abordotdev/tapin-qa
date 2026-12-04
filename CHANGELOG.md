# Changelog

All notable changes to this project are documented in this file. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/). The project has no release tags, so
older entries are grouped by date. Earlier history comes from the private development repository.

## [0.1.0] - 2026-12-02

### Added

- Test documentation: test plan, 30 test cases in 9 scenarios, test summary report, an exploratory
  session and bug reports (BUG-01 to BUG-05).
- 17 HTTP API tests for the local REST server.
- Accessibility tests with axe-core (WCAG 2.1 A/AA) on six main screens, on Chromium and WebKit.
- GitHub Actions CI: lint, unit, integration and API tests, Playwright e2e on two mobile browsers,
  and the Firestore security rules suite on the emulator.

### Fixed

- Live poster preview now redraws with the right font once Polish letters have loaded (BUG-01),
  with a regression test.

### Security

- The Firebase web configuration is not included in the public copy; set your own to run it.

## 2026-09-16

### Changed

- Visit statistics with live numbers and a chart-style loading state.
- Turning an announcement on or off now asks for confirmation; inactive announcements stay off the
  home screen.
- New wordmark and sign-in branding; consistent wording for cancelling attendance.

### Fixed

- Board visibility and saved data stay stable after reloads; studio data is kept separate and
  published panel updates are no longer lost.

## 2026-09-10

### Added

- Time slots, prices in złoty, ready-made fitness posters, take-down controls and a studio account.

## 2026-09-09

### Added

- First working version: owner panel, public board, sign-ups without an account ("Idę" /
  "Nie tym razem"), shareable posters, Firebase Hosting and Firestore security rules.
- Product plan, specification and screen mockups.
