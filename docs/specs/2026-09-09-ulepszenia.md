# Improvements batch — 2026-09-09

Status: done (code + unit tests + deploy pending confirmation)
Scope: all fixes and features listed below, delivered as one batch.

## DoD — done means

### Fixes
- [x] Public board never shows an empty white poster frame; if draw fails, plain card shows
- [x] WhatsApp share always includes the announcement URL; on capable phones shares poster image too
- [x] Studio logo upload rejects HEIC / empty files with a clear Polish message
- [x] No “Panel studia” label on sign-in or landing; home control available whenever not on start
- [x] Poster typography spacing stays readable (logo / title / when)

### Features
- [x] Public board shows a “Ten tydzień” strip built from standing + live announcements
- [x] Start screen flags announcements whose sign-ups end today or tomorrow
- [x] New announcement offers 2–3 ready templates (slots + title filled)
- [x] Ready screen: one action sends poster + text to WhatsApp (share API or wa.me fallback)
- [x] Owner can move a live announcement up/down (sortOrder); board respects order
- [x] “Co u nas teraz” keeps last 3 saves; owner can restore previous

**Out of scope:** Cloud Storage OG images, push, Fitssey, raising the 2-announcement cap.
**Platform:** phone PWA, Firebase Spark.
