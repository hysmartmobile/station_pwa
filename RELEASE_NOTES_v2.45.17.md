# HySmart Station v2.45.17 — Reliable Owner/Director role bootstrap

- Added authenticated `GET /api/me/role`, a lightweight active-membership endpoint for immediate role resolution.
- Overview now publishes the verified role before requesting the full profile, billing, audit or dashboard data.
- A slow audit request can no longer delay the role display.
- Full profile enrichment failures retain the verified role and surface an actionable error rather than reverting to a staff dashboard.
- Removed an unused station-team aggregate RPC from the core `/api/me` identity path.
- Made Enterprise restriction metadata best-effort in `/api/me`; protected backend routes remain authoritative for access enforcement.
- Aligned sidebar and dashboard role checks to active company memberships only.
- Added regression contract tests for role bootstrap ordering and active-membership consistency.

Validation in this package: source-level contract tests and syntax checks are run separately; full Vite build and live Supabase verification require the deployment environment.
