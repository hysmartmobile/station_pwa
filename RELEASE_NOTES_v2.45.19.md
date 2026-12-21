# HySmart Station v2.45.19 — Company accountability and role separation

## Owner/Director workspace
- Removed attendant meter-reading approval actions from the Company Owner/Director approval queue. Attendant meter readings remain a Branch Manager review responsibility.
- Separated pending Branch Manager attendance (awaiting Owner/Director review) from pending Attendant attendance (awaiting Branch Manager review) in company-wide oversight metrics.
- Expanded the company daily closing report with per-branch approved meter sales, approved litre/kg volume, net collections after reversals, sales differences, cash variances, balance status, and manager daily-close submission status.
- Added per-attendant/cashier sales and collection summaries for each branch and reporting date.
- Shows the manager's submitted daily-close summary, handover note, submitter, timestamp and Owner/Director approve/reject actions once per branch submission.
- Requires a reason when an Owner/Director rejects a manager daily close.
- Open and unreconciled shifts remain provisional; only saved reconciliations can be labelled balanced. Live approved meter and net-collection rows remain visible alongside the saved reconciliation.

## Branch Manager workspace
- Branch daily operations now identifies each cashier/attendant by display name/email where available.
- Adds per-shift approved meter sales, net collections, sales difference, cash variance, balance status and approved litre/kg volume.
- Keeps attendant attendance and meter-reading approval tasks within the assigned Branch Manager workflow.

## Database migration
- Apply `hysmart_station_backend/supabase/migrations/0094_company_attendance_review_role_separation.sql` before relying on the separated attendance review counts. It updates the company manager attendance summary RPC to return manager-pending and attendant-pending counts separately.
- No new secrets or environment values are required.

## Verification
- Backend JavaScript syntax: 45 modules passed.
- Targeted accountability/role-separation contracts: 9 passed.
- Frontend contract tests: 49 passed.
- JSX syntax checks: 4 modified components/pages passed.
- Full backend Node contract suite: 419 passed; one Enterprise API integration test could not start because Express dependencies are not installed in this packaging environment.
- Vite production build and live Supabase integration were not run here. Install dependencies and apply migration 0094 in the target environment before deployment.
