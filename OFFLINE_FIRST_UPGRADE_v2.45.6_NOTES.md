# HySmart Station v2.45.6 — Offline Queue Reliability Upgrade

This release builds on v2.45.5 performance and network resilience work.

## Implemented
- Added atomic IndexedDB queue claims so two open tabs do not intentionally submit the same queued operation concurrently.
- Added expiring synchronization leases. A record left in `syncing` by a closed/crashed tab can be reclaimed after its lease expires.
- Added persisted retry scheduling with exponential backoff (5 seconds, doubling to a 15-minute cap).
- Added a bounded 15-second synchronization check while Sales is open, alongside online/focus/visibility triggers.
- Preserved FIFO ordering: a claimed, deferred, or blocked earlier operation prevents later queued operations from overtaking it.
- Kept synchronization limited to the existing server-idempotent litre/kg meter reading and collection endpoints.
- Kept shift open/close, shift roster, stock checks, reconciliation, approvals, payments, payroll, and other sensitive operations online-only.
- Preserved user-scoped IndexedDB reads, immutable operation payloads, server-side validation, and manager approval requirements.

## Critical limitations
- This is not a claim that every HySmart workflow is available offline. It strengthens the existing Sales offline outbox only.
- Cached business/API responses are still not stored by the service worker. Offline users may see the app shell, but live dashboards and private records still require a server connection unless separately designed and secured for offline use.
- A saved meter reading is pending local data, not an official meter reading or sale. It becomes a server record only after synchronization and remains subject to manager approval.
- A saved collection is not confirmed revenue until the server accepts it. Server-side idempotency protects replay of the supported endpoints.
- Browser storage can be cleared by the user or browser. It is not a substitute for a server backup or durable central record.

## Verification
- `node --test test/*.contract.node.mjs`: 14/14 contract tests pass.
- `node --check src/lib/offlineQueue.js`, `node --check public/sw.js`, and `node --check vite.config.js` pass.
- Full Vitest and Vite production build were not run because the installed workspace has no `vitest` executable. Browser multi-tab, real-device offline/reconnect, weak-network, and staging API tests remain required.
