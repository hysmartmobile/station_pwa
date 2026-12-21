# HySmart Station v2.45.20 — Owner/Director workflow correction

## Changes
- Owner/Director payroll workspace is now review-focused: salary and branch-expense entry forms are hidden for company leadership.
- Branch Manager payroll submission remains available; the backend now rejects payroll submissions by company leadership to preserve independent review and approval.
- Payroll API permissions explicitly report `canSubmit: false` for company leadership and `canSubmit: true` only for eligible branch-manager access.
- Owner/Director retains company-wide payroll/expense registers, approval/rejection and payment-evidence workflows.

## Verification boundaries
- Backend syntax and targeted regression tests should be run before deployment.
- A production Vite build and live Supabase/API verification are not represented as completed by this source change.
- The reported Inventory and Governance HTTP 500 request IDs require matching backend/server logs to identify the failing database query; they cannot be diagnosed from the browser text alone.
