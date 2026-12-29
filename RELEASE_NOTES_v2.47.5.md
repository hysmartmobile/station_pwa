# HySmart Station PWA v2.47.5 — Simpler Owner/Director workspace

## Owner/Director usability improvements

- Reorganized the executive overview around company-wide sales, collections, branch performance and pending leadership approvals.
- Moved deeper financial risk, price intelligence, manager oversight, manager submissions, operational intelligence and daily-close review into one clearly labelled expandable Leadership tools section. The underlying modules and their existing workflows remain available.
- Grouped secondary Owner/Director navigation links under More tools while keeping the most-used company, team, inventory, sales, controls, governance, financial and alert destinations visible.
- Clarified that sales KPIs use approved meter readings and that daily collections account for reversals posted that day.
- Preserved the existing Owner/Director role checks, branch scoping, approval endpoints and audit requirements; no new permissions or approval bypasses were introduced.

## Setup and security

- Added `.env.example` files for frontend and backend local setup. The uploaded archive's real `.env` files are intentionally excluded from this source bundle.
- Backend remains v2.47.8; no backend migration is introduced by this frontend usability update.
- Apply the backend migrations included in the backend project through migration 0116 before using the matching backend features. Test migrations against staging first.
