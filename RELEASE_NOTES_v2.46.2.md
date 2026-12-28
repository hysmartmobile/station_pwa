# HySmart Station Frontend v2.46.2

## Attendant pump-first selection correction

- Reworked the attendant start-operating form into an explicit two-step flow: select a configured pump, then select one of that pump’s nozzles.
- Pump choices retain the configured pump names and natural numeric order (for example Pump 1, Pump 2 … Pump 8 when those pumps exist). No pump records are fabricated.
- Each selected pump displays its configured nozzles as individual selectable choices. For pumps with two nozzles, the UI labels them Nozzle A and Nozzle B when the stored names are not already those labels.
- Nozzle tiles visibly distinguish Available from Occupied; occupied nozzles cannot be selected.
- Fully occupied pumps are disabled in the pump selector, and a clear message directs the attendant to another pump.
- Petrol and Diesel remain separate sections with litre readings; LPG remains separate with kilogram readings.
- Backend reservation and approval rules are unchanged; server-side locking remains authoritative.

## Verification

- Attendant workflow contract tests run with Node’s built-in test runner.
- Full Vite build not run because dependencies are not installed in this working environment. Run `npm ci`, `npm test`, and `npm run build` in `station_pwa` before deployment.
