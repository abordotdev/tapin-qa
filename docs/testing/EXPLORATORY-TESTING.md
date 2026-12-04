# Exploratory testing session – Tapin

**📋 [Test plan](TEST-PLAN.md) · 🧪 [Test cases](TEST-CASES.md) · 📊 [Test report](TEST-REPORT.md) · 🔍 [Exploratory session](EXPLORATORY-TESTING.md) · 🐞 [Bug reports](../../BUG-REPORTS.md)**

|                 |                                                                                                                                                             |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Date**        | 2026-12-02                                                                                                                                                  |
| **Tester**      | QA (portfolio project)                                                                                                                                      |
| **Time box**    | Planned 45 min; actual hands-on browser time about 20 min (13:47–14:07 UTC), plus about 15 min of reading code to triage the findings                       |
| **Build**       | Tapin 0.1.0, local copy                                                                                                                                     |
| **Environment** | Windows 11, Chromium 158 driven by Playwright; local server `scripts/local-server.mjs` on port 5321 with a separate data folder (fake sign-in, no Firebase) |
| **Viewports**   | Phone 390 × 844 (most of the session), desktop 1280 × 800                                                                                                   |
| **Test data**   | Seeded studio "Studio Lotos" (`/pilates`) with a visiting card; announcements and names created during the session                                          |

## Charter

> [!NOTE]
> Explore **creating, publishing and signing up for an announcement** as a studio owner and as a
> client, with a focus on **input validation, empty and boundary values, and what the client sees**,
> to find problems that the scripted e2e tests do not look for.

## Heuristics and techniques used

- **Boundary values:** price formats, past / today / far-future expiry date, maximum field lengths,
  one 120-character word in the title.
- **Empty and whitespace input:** empty title and description, empty button text, a name made only
  of spaces, an empty studio name.
- **Wrong types and bad files:** letters and minus signs in prices, `javascript:` and
  password-carrying links, a text file and a fake PNG / HEIC as a logo.
- **State transitions:** draft → published → replaced → hidden; sign-up → cancel; "Nie tym razem"
  → "Jednak idę".
- **Consistency (CRUD and naming):** does the same item look the same on the start screen, in
  history, in statistics and in dialogs?
- **Interruptions:** double-click on "Zapisz", page reloads after a sign-up.
- **Accessibility spot checks:** keyboard Tab order and visible focus on the public board,
  accessible names in the panel.

## Session notes

| #   | Area                 | What I did                                                                                           | What I saw                                                                                                                                                                              |
| --- | -------------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Creator, empty input | New announcement, left everything empty, jumped to step 7, "Zapisz"                                  | Saved and published. The board shows a poster with only the studio name plus the sign-up form. Allowed by design (e2e test "all empty fields support next, download, save and publish") |
| 2   | Replace dialog       | Published a second announcement "Joga dla początkujących"                                            | Dialog: „Zdjąć „” i wystawić to?” with empty quotes → **BUG-02**                                                                                                                        |
| 3   | Price field          | Typed `-50abc`, `-50`, `12 0`, `0`, `120,50`, `120.5`, `1000000` in "Jedno wejście"                  | Invalid values block moving to another step with a clear browser message; `0`, `120,50`, `120.5` and `1000000` accepted (pattern `[0-9]+([.,][0-9]{1,2})?`)                             |
| 4   | Poster look          | Step 5 → "Treść" → "Środek" / "Do lewej"                                                             | Description follows the setting; the price line stays left under a centered "CENNIK" → **BUG-03**                                                                                       |
| 5   | Sign-up, empty name  | Public board, "Idę" with an empty name                                                               | Browser message "Wypełnij to pole." – correct                                                                                                                                           |
| 6   | Sign-up, spaces      | Name = three spaces, "Idę"                                                                           | Nothing at all happens → **BUG-04**                                                                                                                                                     |
| 7   | Sign-up, happy path  | Name "Kasia", "Idę", confirmed, reloaded                                                             | "Kasia — Jesteś zapisana. Do zobaczenia!" kept after reload; owner panel showed 1 sign-up                                                                                               |
| 8   | Cancellation         | "Odwołaj obecność" → confirm                                                                         | Form returns; owner panel counter went back to 0                                                                                                                                        |
| 9   | History              | "Więcej" → "Historia"                                                                                | The untitled announcement is an empty tile with no text and no accessible name → **BUG-02**                                                                                             |
| 10  | Statistics           | "Więcej" → "Wejścia"                                                                                 | Counts by day / week / month / year matched my visits; the untitled announcement is shown as "Ogłoszenie" here (fallback exists here, not in history)                                   |
| 11  | Expiry date          | Step 3, date `2026-12-01` (yesterday), `2026-12-02` (today), `2099-12-31`                            | Yesterday blocked: "Musisz podać wartość 02.12.2026 lub późniejszą."; today and far future accepted                                                                                     |
| 12  | Long word            | Title = one 110-character word                                                                       | Word is broken across lines on the poster; nothing is cut off                                                                                                                           |
| 13  | Sign-up settings     | Step 4: cleared the "tak" button text, turned off "Poproś klientkę o imię", saved                    | Public button falls back to "Idę"; no name field. "Nie tym razem" → "Jednak idę" switched straight to signed up                                                                         |
| 14  | Keyboard (desktop)   | Tab through the public board                                                                         | Focus moves "Idę" → "Nie tym razem" with a visible outline                                                                                                                              |
| 15  | Account              | Empty and spaces-only studio name; HEIC, text file and broken PNG as logo                            | "Nazwa nie może być pusta." for both; clear Polish messages for each bad file                                                                                                           |
| 16  | Unknown board        | Opened `/nie-ma-takiego-studia`                                                                      | Friendly "Nie ma takiej tablicy" page                                                                                                                                                   |
| 17  | Poster link          | `javascript:alert(1)`, `https://user:haslo@example.com`, `example.com`, `https://example.com/zapisy` | First three rejected with "Wklej pełny link zaczynający się od https:// lub http://."; the last accepted and drawn underlined on the poster                                             |
| 18  | Weekly timetable     | "Grafik tygodniowy", Tuesday "Pilates" 18:00 60 min, Thursday left empty                             | Preview lists both days; Thursday has no time (by design: e2e "removing classes and leaving an hour blank still saves selected days")                                                   |
| 19  | Visibility switch    | Turned the announcement off: first "Anuluj", then "Zdejmij ogłoszenie"                               | Cancel keeps it on; confirm hides it and the board falls back to the visiting card with no sign-up form                                                                                 |
| 20  | Double click         | Double-clicked "Zapisz" on a new announcement                                                        | Exactly one new announcement saved and live (checked through the local API)                                                                                                             |
| 21  | Download             | "Pobierz" in step 7                                                                                  | PNG 1080 × 1350 downloaded as `ogloszenie.png`                                                                                                                                          |
| 22  | Visiting card        | Edited the description with an emoji and Polish letters, saved                                       | Shown correctly on the board and in the image's alt text                                                                                                                                |

## Findings

**Bugs (reported in [BUG-REPORTS.md](../../BUG-REPORTS.md))**

| ID     | Title                                                                                               | Severity          |
| ------ | --------------------------------------------------------------------------------------------------- | ----------------- |
| BUG-02 | An announcement without a title shows as a blank tile in "Historia" and as „” in the replace dialog | 🟡 Minor          |
| BUG-03 | Poster price line is always left-aligned under a centered "CENNIK" heading                          | 🟡 Minor (visual) |
| BUG-04 | A name made only of spaces silently blocks sign-up with no message                                  | 🟡 Minor          |

**Suspected issue, not reproduced**

- **Stale public index after expiry.** When an announcement expires by date, nothing deletes its
  entry in `publicIndex` (the index is only changed when the owner saves, `public/js/rest.js`). The
  public page then requests the expired announcement, and in production the security rules answer
  `403`. The code ignores that `403` on purpose (`rest.js`, "A stale index cannot expose an
  announcement hidden or expired"), so the client sees nothing wrong, but the browser console shows
  a red "403" error and one wasted request per expired item. I could not reproduce it: the local
  server does not enforce security rules, and the rules emulator needs Java 21, which is not
  installed here. Follow-up: check on the emulator in CI.

**Questions for the product owner**

- Should an announcement with no title and no text be publishable with sign-up buttons? It is
  allowed and tested on purpose, but the public board then shows an almost empty poster.
- "Nowe" reopens the last unsaved draft at its last step instead of a blank form. Intended (autosave)?
- After a successful "Zapisz", the creator keeps showing "Szkic zapisany. Kliknij Zapisz w ostatnim
  kroku, aby zmienić stronę." once the "Zapisano." note is gone. This can make the owner think the
  change is not live yet.
- Cancelling "Idę" asks for confirmation, but switching from "Nie tym razem" to "Jednak idę" does not.
  Intended?
- Price `0` passes validation (I did not check how the poster shows it). Should free entry be
  written differently, e.g. "bezpłatnie"?

**UX and other observations (not filed as bugs)**

- The downloaded poster is always called `ogloszenie.png`; several posters become
  `ogloszenie (1).png`, `ogloszenie (2).png`. Using the title in the file name would help.
- `example.com` without `https://` is rejected. The message is clear, but owners often paste links
  without the scheme; adding `https://` automatically would be friendlier.
- Reads of documents that do not exist yet (drafts, history, sign-up receipts) show as red "404"
  errors in the browser console. They are handled and harmless, but they hide real errors when
  debugging.
- The image alt text can end with a double full stop ("…Maty na miejscu..") when the description
  already ends with one.
- The MVP spec (`docs/specs/2026-09-11-mvp.md`) lists durations 30–120 min, but the UI also offers
  55 min and "Własny czas…". The spec is out of date, not the app.

## Follow-ups

1. Add an e2e test for a spaces-only name once BUG-04 is fixed.
2. The accessibility test for the history screen (`tests/e2e/a11y.spec.mjs`) is marked
   `test.fail()` until BUG-02 is fixed; remove the mark after the fix.
3. Run the rules suite with Java 21 and check the stale-index `403` on the emulator.
4. Ask the product owner the questions above.
