# HySmart Station v2.45.7 — Secure offline branch snapshots and shift safeguards

## What changed

- Added a dedicated IndexedDB cache for a strict allowlist of read-only branch resources: `/stations`, `/operations?stationId=...`, and `/controls?stationId=...`.
- Snapshot payloads are encrypted with AES-GCM before being written to IndexedDB. The encryption key is held in the current browser tab's `sessionStorage`, scoped to the signed-in user and tab session. This is an at-rest protection layer, not protection against an active same-origin XSS attack or a compromised/unlocked device.
- Cache records are scoped by user, branch, resource and browser-tab session. A cache record cannot be used by a different user or a different tab session.
- Cached snapshots expire after two hours. Missing, rotated or unusable encryption keys fail closed; the application does not display undecryptable cached data.
- The Tank & Cash Controls page can display a clearly labelled, read-only snapshot when the server is unavailable. It refreshes from the server when connectivity returns.
- Shift opening/closing, daily close, physical stock submissions, stock adjustments, approvals, expenses and reconciliation remain online-only. Shift and daily-close workflows are hidden when showing a cached snapshot; submission handlers and controls also block writes while offline.
- On sign-out and account switching, the previous user's private snapshots are purged. Existing offline sales/meter outbox records are not silently deleted.
- Service worker cache version and frontend package version advanced to 2.45.7.

## Security and accounting boundaries preserved

- No private API responses are cached by the service worker.
- Offline snapshots are advisory, may be stale, and never authorize a write.
- The backend remains authoritative for branch membership, shift state, stock, sales, approval and reconciliation.
- Pending meter readings and collections continue to use the existing idempotent offline outbox; they do not become official until accepted by the server and subjected to normal server rules.
- No offline shift opening/closing, approval, stock adjustment, payroll or payment queue was introduced.

## Verification

- `node --test test/*.contract.node.mjs`: 19/19 contract tests passed.
- `node --check src/lib/privateOfflineCache.js`: passed.
- Full Vitest suite and Vite production build were not run because this extracted workspace does not contain executable Vite/Vitest dependencies.
- Browser integration, IndexedDB encryption/decryption on target Android devices, account switching, real network interruption/reconnection, and staging API/Supabase tests remain required before production release.

## Scope limitation

This is the secure read-only snapshot and shift-safety foundation for the Tank & Cash Controls area. It does not make every dashboard, inventory, attendance, or sales page fully available offline. Do not describe v2.45.7 as complete offline operation or production-certified.
