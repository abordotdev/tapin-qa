# Local development

Run `npm run dev` or `node scripts/local-server.mjs` from the repository root.
Panel: http://localhost:4173/panel. Board: http://localhost:4173/pilates.

Existing `.local-data/documents.json` is preserved. A new checkout starts with explicit development fixtures, without reading production. All local writes remain in that ignored file.
Authentication and REST endpoints are substituted in local HTTP responses only. Production source keeps Firebase authentication and endpoints. The server binds to loopback and validates Host and Origin. It never forwards writes to Firebase.
Do not use a generic static server: normal application source uses production Firebase.

The adapter supports queries, pagination, update masks, atomic commits, increments and version preconditions. It does not enforce security rules; use `npm run test:rules` for those.
`TAPIN_LOCAL_PORT` selects the port; `TAPIN_LOCAL_DATA_ROOT` selects a separate data directory. Browser tests use 4174 and `.local-data/e2e/`, leaving the interactive board intact.

With the interactive server running, `node scripts/check-local.mjs` checks local authentication, persistence and origin isolation using its own temporary records. Canonical regression suites are documented in `TESTING.md`.
