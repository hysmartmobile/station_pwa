# v2.47.7 — Company tank & fuel accountability centre

- Added a company-wide Owner/Director tank accountability centre covering every active branch tank.
- Displays recorded deliveries today, approved meter sales today, calculated book stock, latest physical stock check, latest ATG telemetry, measurement freshness and physical-versus-book variance.
- Keeps litres and kilograms separate and does not treat missing readings as zero.
- Adds Owner/Director approval and rejection controls for pending post-delivery gauge reviews using the existing protected backend review workflow; a reason of at least five characters is required in the UI.
- Provides direct access to formal manager queries and branch inventory records. Leadership does not perform physical branch measurements or attendant review tasks.
- No schema migration or production database change is required by this feature; it uses existing inventory RPCs and tables.
