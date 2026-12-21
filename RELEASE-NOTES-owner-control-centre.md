# HySmart Station Frontend v2.30.0 addendum

- Added an owner-only consolidated Pending Owner Approvals panel to the company overview.
- The panel aggregates pending post-delivery physical gauge reviews, fuel-price requests, litre/kg meter readings and litre/kg stock-adjustment requests across the authenticated company’s branches.
- Each queue item links to its existing protected review workflow; the dashboard does not bypass approval RPCs, self-approval checks or audit logging.
- Added responsive approval count tiles and clear data freshness messaging.
- Existing branch, staff, billing, inventory, sales, controls, Price Intelligence and Enterprise workflows remain in place.
