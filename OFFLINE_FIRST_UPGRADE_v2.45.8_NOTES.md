# HySmart Station v2.45.8 — Inventory and Attendance offline read-only extension

## Implemented
- Extended the existing encrypted, session-scoped IndexedDB snapshot allowlist to include attendance records.
- Inventory now caches the existing authorized `/operations?stationId=...` response after a successful online load and can display that snapshot during a network outage.
- Inventory cached permissions are forcibly reduced to read-only (`canManage`, `isManager`, `isOwner`, and company leadership flags disabled). Mutation handlers independently reject offline writes.
- Attendance now caches the existing authorized `/attendance?stationId=...` records and can display them during a network outage.
- Cached attendance permissions are not trusted for actions; member roster data is not cached; clock-in, clock-out, review, correction and resubmission remain unavailable offline.
- Branch lists are cached using the existing encrypted `stations` resource.
- Service-worker public-static-only cache policy is unchanged; no private API responses were added to service-worker caching.
- Existing API endpoints, response contracts, server permissions, meter approval gates, shift state, inventory rules, and financial logic were not changed.

## Shift recovery assessment
The existing backend uses authoritative server-side cash-shift records, unique open-shift constraints, shift-linked meter-reading RPCs, opening-meter approval gates, and close/reconciliation RPCs. There is no safe generic offline shift replay contract in the supplied backend. This release therefore does not queue or synthesize clock-in/out, cashier shift open/close, approvals, meter readings beyond the existing approved outbox, stock changes, reconciliation, payroll or payments. A true shift recovery workflow requires a dedicated backend design with immutable intent IDs, server-side conflict detection, device/event timestamps, explicit manager resolution and audited transitions; it must not be approximated in the frontend.

## Compatibility and safety
- Existing routes and UI flows are preserved; the extension only adds a stale-data read-only fallback when the network request fails.
- Snapshot TTL remains two hours, and encryption/session scoping remains as implemented in v2.45.7.
- Offline attendance approvals may be stale; no approval action is exposed from cached records.
- Cached inventory is advisory and cannot authorize stock, delivery, price or asset mutations.

## Verification
- Contract tests are included for resource allowlisting, encrypted cache boundaries, inventory/attendance read-only fallback and service-worker API cache exclusion.
- This source archive does not include installed node_modules. Run `npm ci`, `npm test`, and `npm run build` in the frontend directory before merging/deployment.
- Browser/device integration tests, Android storage quota/eviction tests, account switching tests, and staging Supabase permission tests remain release gates.

## Release status
Prepared source upgrade; not deployed and not production-certified. Do not claim that all operations work offline. The supported additions are encrypted read-only snapshots for Inventory and Attendance.
