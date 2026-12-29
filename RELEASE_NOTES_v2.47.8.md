# v2.47.8 — Visible Owner/Director tank accountability workspace

## Owner/Director experience
- Added a dedicated **Tank accountability** primary navigation destination, guarded to company leadership.
- Added a prominent dashboard entry and an embedded tank accountability overview near the company KPIs.
- Separated pending delivery-gauge decisions from active tank rows so pending approvals remain visible even when a tank is inactive or not configured.
- Added company totals for fuel received and approved fuel sold, keeping litres and LPG kilograms separate.
- Added configured opening stock to the branch tank table, clearly labelled as configured opening stock rather than a daily opening balance.
- Added an unresolved manager-query summary with branch, subject, assigned manager, status and update timestamp.
- Kept mandatory written review reasons for delivery-gauge approval and rejection.
- Kept prefilled formal management queries for missing physical checks, variances and ATG exceptions.

## Backend
- The company tank-accountability response now returns pending delivery-gauge reviews as a top-level collection, including branch and tank labels, rather than making the UI depend on the tank still being active.
- Added configured tank opening stock to each tank record.
- Existing company leadership authorization and protected gauge-review route remain authoritative.

## Verification
- Frontend Node contract tests are included and must be run after dependencies are installed.
- No production database migration is introduced or applied.
- Runtime validation against a staging Supabase project is still required.
