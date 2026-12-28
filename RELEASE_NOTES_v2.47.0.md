# HySmart Station v2.47.0 — Attendant attendance and sales accountability

- Added attendant check-in/check-out controls to My workboard.
- Pump/nozzle selection is disabled until attendance check-in.
- Closing meter entry is enabled only after attendance check-out.
- Attendant collections are entered separately as cash, POS, bank transfer and other.
- Physical cash requires selection of an authorized recipient and a separate recipient acknowledgement.
- Added attendant sales submission status, litre/kg totals, expected sales, collections and remaining difference.
- Added Branch Manager approval/rejection queue to Sales & Reconciliation. Variances require a manager explanation.
- Existing meter approval, nozzle reservation, litre/kg ledgers and cashier-shift reconciliation remain the authoritative records.

The frontend requires backend v2.47.0 and database migration 0110. Apply migration in staging and complete end-to-end tests before production deployment.
