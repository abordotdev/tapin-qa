# Tap In — board model and panel flow (round 3)

Status: agreed (mockups OK; implementing / deployed)
Agreed: 2026-09-10

## Problem

Standing text and announcements blurred into one thing. Public URLs duplicated
(`/pilates` vs per-announcement). Owner needs a simple mental model for a
phone-first, rarely used app.

## Who

Studio owner on phone (non-technical). Clients open one link and tap “Idę”.

## Done means

- [ ] Public site is only `tapin.app/<studio>` (e.g. `/pilates`)
- [ ] Owner picks with checkboxes what is on the board: visiting card and/or
      one announcement (both allowed)
- [ ] At most one announcement on the board; publishing a second asks to take
      the first down
- [ ] Start = dashboard of what is actually on the board (checkbox-driven),
      badges „Na tablicy” / „Niewidoczna” / „Szkic” / „Archiwum” — never „żywe”,
      never „Zawsze na tablicy” for visiting card. Stats strip on start; history
      and archive hidden behind menu. + opens new announcement.
- [ ] When both show: announcement (+ “Idę”) first, visiting card below (no sign-ups)
- [ ] Visiting card = poster + colour + price; no “Idę”; no own public URL
- [ ] Publish → success message → panel home (no “publish in X days” for now)
- [ ] Reuse / re-publish = new internal ID, zero views; old stats stay on old ID
- [ ] Sign-up names only in owner panel
- [ ] Poster: centered text, lower block, price circle bottom-right, cool palette only
- [ ] Mockups reviewed and OK before wiring the full panel/board code for this model

## Decisions

| Topic | Choice | Why |
| --- | --- | --- |
| Public URL | Only `/pilates` | One address to remember |
| Per-announcement public URL | Later (optional silent WhatsApp link) | Old WA message can wait |
| Board content | Checkboxes: visiting and/or announcement | Owner controls; both OK |
| Max live announcements | 1 | Less overwhelm |
| Second publish | Confirm dialog | No silent take-down |
| Order when both | Announcement then visiting | Action first |
| Visiting card | Poster + colour + price, no Idę | Backup / break message with look |
| Schedule publish | Out | Too much for rare use |
| After publish | Message → home | Clear feedback |
| Start screen | Only what’s checked onto the board + stats; history in Więcej | Visiting card is not always on |
| Panel chrome | Bottom nav: Start · Nowe · Więcej (full screen, not sheet) | Cleaner than expandable menu |
  | Public board | Plain page; art + soft gradient inside announcement/visiting cards | No poster wallpaper behind the block |
  | Share poster | Separate canvas image for WhatsApp / save only | Art + wash stays there |
| Reuse | Copy text, new ID | Hermetic stats/sign-ups |
| Price colours | Cool only (no orange/clay/apricot) | Owner preference |
| Poster layout | Centered copy, price right | Readability + share image |

## Out of scope (this round)

- Silent WhatsApp deep link for expired announcements
- Charts / weekly views (separate task; needs chart decision)
- Full creator simplification (mockups first)
- Production deploy (this round stays local)

## Platform

Phone PWA, Firebase Spark, no server code. Check on local demo; iPhone by owner.

## Mockups to review

`public/demo/runda3-review.html` (and linked screens).
