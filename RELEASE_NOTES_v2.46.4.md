# HySmart Station v2.46.4 — Attendant workspace simplification

- Renamed the attendant Overview navigation item to **My workboard**.
- Removed the general **Sales & reconciliation** page from attendant navigation and blocked direct attendant navigation to that manager/cashier workspace.
- Added a simple attendant collection form to the workboard. Attendants can record cash, POS, bank-transfer or other collections only against their own manager-approved nozzle checkout readings in the current open cashier shift.
- Collection submission continues to use the existing server endpoints, cashier-shift validation and idempotency keys.
- Retained Attendance for clock-in/clock-out and Cash handovers for recording/acknowledging physical cash transfers. Support, account security and the attendant manual remain available.
- No backend schema or financial approval rules were changed.

## Validation

Run `npm ci`, `npm test`, and `npm run build` from `station_pwa` before deployment. Test collection posting with approved litre and kilogram closing readings in staging.
