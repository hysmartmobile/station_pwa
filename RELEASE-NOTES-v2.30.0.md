# HySmart Station Frontend v2.30.0

- Added the Cash Flow & Price Intelligence owner/manager module.
- Added branch break-even, estimated procurement-cost basis, inventory cover, replacement-cost exposure, procurement recommendations and source-data quality labels.
- Added owner settings for monthly overhead, overhead-per-litre override and target gross margin.
- Added replacement-cost entry, competitor registry and observations, supplier lead-time configuration, procurement commitment register and read-only price scenario simulation.
- Added daily snapshot trigger and in-app alert review.
- Added responsive mobile layouts, formula explanations and an owner dashboard shortcut/navigation item.
- Existing station operations, price approval, inventory and billing pages are preserved.

Backend migration `0063_cash_flow_price_intelligence.sql` and backend v2.30.0 are required. Deploying only this frontend does not activate the feature.
