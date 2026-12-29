# HySmart Station Frontend v2.47.11 — Network recovery

## Changes
- Added a top-level React error boundary so render failures and failed lazy chunks show a usable recovery screen instead of a theme-coloured blank page.
- Added bounded retry handling for lazy-loaded route modules, including waiting briefly for connectivity to return.
- Updated the service worker to retry missing static assets and avoid returning a cacheable plain-text 503 response for failed JavaScript/CSS chunks.
- Extended safe GET API retries to two bounded retries and included gateway timeout/bad-gateway responses.
- Preserved the existing rule that business mutations are not automatically retried by the API client.

## Safety
- No private API or business responses are cached by the service worker.
- No financial, inventory, attendance, role or approval rules were changed.
- Existing IndexedDB offline transaction queue and idempotency behaviour are unchanged.

## Validation
Run `npm ci`, `npm test`, and `npm run build` in this frontend folder on the target machine.
