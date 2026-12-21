# HySmart Station v2.45.18 — StrictMode-safe workspace bootstrap

## Fixed
- Removed the dashboard-wide boolean request lock that could suppress the active workspace request when React StrictMode replays effects in development.
- Added monotonically increasing request generations so the newest active session/request wins and stale responses cannot overwrite current workspace state.
- Applied the same current-request guard to station workspace, audit, billing, and error updates.
- Kept backend active company/station membership checks and role-specific authorization unchanged.

## Verification
- Frontend Node contract tests: 49 passed.
- Backend source syntax and live API/Supabase integration have not been verified in this packaging environment.
- Run the frontend production build and test with real Owner/Director, Branch Manager, and Attendant accounts before deployment.
