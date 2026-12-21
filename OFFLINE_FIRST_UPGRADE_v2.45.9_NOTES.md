# HySmart Station v2.45.10 — Cash-shift outcome recovery

## Scope
This is a frontend-only compatibility release built on the v2.45.8 package. It addresses a specific reliability failure: an open/close shift POST can reach the backend and commit, while the response is lost because the browser connection drops or the request times out.

## Implemented
- When a shift open/close request fails due to a network/timeout/abort condition, the client performs fresh authenticated GET requests to the existing `/operations?stationId=...` and `/controls?stationId=...` endpoints.
- The current authoritative shift ledger is refreshed in the UI and in the existing encrypted private snapshot cache.
- For shift opening, the operator is told whether the server currently shows an open shift for the selected cashier. The UI does not claim the request created that shift.
- For shift closing, the operator is told whether the server currently shows the selected shift as closed, still open, or not found in the refreshed ledger. If closed, the server-returned cash figures are shown.
- If the verification GET requests also fail, the UI explicitly warns that the outcome is unknown and tells the operator not to repeat the action until the ledger is verified.
- The failed shift POST is never automatically replayed.
- Non-network validation, authorization and business-rule errors retain the existing error path.
- Existing shift routes, schemas, RPCs, role rules, meter approval gates, reconciliation calculations, database migrations and backend behaviour are unchanged.
- Service-worker and generated asset manifest versions are advanced to v2.45.10.

## Safety boundaries
- This release does **not** enable offline shift opening or closing.
- It does **not** queue or replay shift actions while offline.
- It does **not** infer success from a client-side timestamp or optimistic state.
- It does **not** alter manager/attendant permissions or allow Company Owners/Directors to perform restricted cashier actions.
- If the server cannot be queried, the state remains unconfirmed; the user is told not to submit a duplicate action until verification.

## Verification completed
- `node --test test/*.contract.node.mjs`: 27/27 contract tests passed.
- TypeScript parser JSX transform for `src/pages/ControlsPage.jsx`: passed.
- `node --check src/lib/api.js`, `public/sw.js`, `vite.config.js`: passed.
- ZIP integrity: checked after packaging.

## Not verified / release gates
- Full `npm ci`, Vitest suite, Vite production build, Android browser test, low-bandwidth device test, and staging Supabase end-to-end tests have not been completed in this environment.
- This is a prepared integration candidate, not a deployed or production-certified release.

## Integration instruction
Merge the frontend changes into the existing `station_pwa` branch after reviewing the diff. Backend files are included unchanged in the complete archive. Run `npm ci`, `npm test`, and `npm run build`, then test network interruption after the server commits a shift open/close request on staging before production deployment.
