# v2.47.6 — Branch Manager workspace scope

- Simplified Branch Manager dashboard navigation: branch expenses open the dedicated Payroll & branch expenses module.
- Fixed the Branch daily report shortcut to open the manager-authorized Daily operations route.
- Backend now fails closed if a legacy Branch Manager identity has multiple active branch assignments.
- Added Supabase migration 0113 to enforce one active branch per Branch Manager and expose existing conflicts for manual review.
- Added focused branch-scope and role-workspace contract tests.

Validation: backend syntax check passed; the new focused backend and frontend contract tests passed. Full frontend build and live Supabase migration validation remain required before production deployment.
