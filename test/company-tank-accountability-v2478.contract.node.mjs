import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');

test('Owner/Director overview includes the company-wide tank accountability centre', () => {
  const overview = read('src/pages/OverviewPage.jsx');
  const component = read('src/components/CompanyTankAccountabilityCentre.jsx');
  assert.match(overview, /<CompanyTankAccountabilityCentre token=\{session\?\.access_token\}/);
  assert.match(component, /\/companies\/tank-accountability/);
  for (const field of ['receivedTodayUnits', 'soldTodayUnits', 'bookStockUnits', 'physicalCheck', 'atgReading', 'pendingDeliveryReviews']) assert.ok(component.includes(field), `missing ${field}`);
});

test('Owner/Director delivery gauge decisions require an explanation and use the protected review API', () => {
  const component = read('src/components/CompanyTankAccountabilityCentre.jsx');
  assert.match(component, /trim\(\)\.length < 5/);
  assert.match(component, /\/operations\/deliveries\/gauge-reviews/);
  assert.match(component, /approve, note/);
  assert.match(component, /Reject with reason/);
});

test('tank exception links prefill the formal manager query with branch and evidence context', () => {
  const component = read('src/components/CompanyTankAccountabilityCentre.jsx');
  const queries = read('src/pages/ManagementQueriesPage.jsx');
  assert.match(component, /management-queries\?stationId=/);
  assert.match(component, /Tank accountability:/);
  assert.match(queries, /useSearchParams/);
  assert.match(queries, /searchParams\.get\('stationId'\)/);
  assert.match(queries, /searchParams\.get\('details'\)/);
});


test('tank accountability has a dedicated Owner/Director navigation destination and page route', () => {
  const layout = read('src/layouts/AppLayout.jsx');
  const app = read('src/App.jsx');
  const page = read('src/pages/CompanyTankAccountabilityPage.jsx');
  assert.match(layout, /\['\/tank-accountability', 'Tank accountability'/);
  assert.match(layout, /ownerOnlyRoutes\.has\(location\.pathname\)/);
  assert.match(app, /path="tank-accountability" element=\{<CompanyTankAccountabilityPage \/>\}/);
  assert.match(page, /CompanyTankAccountabilityCentre token=\{session\?\.access_token\}/);
});

test('pending delivery-gauge decisions render independently of active tank rows', () => {
  const component = read('src/components/CompanyTankAccountabilityCentre.jsx');
  const backend = read('../hysmart_station_backend/src/routes/companies.js');
  assert.match(component, /data\?\.pendingDeliveryReviews/);
  assert.match(component, /Pending delivery-gauge decisions/);
  assert.match(component, /No pending delivery-gauge decisions/);
  assert.match(backend, /pendingDeliveryReviews,\s*totals:/);
  assert.match(backend, /Tank no longer active \/ not configured/);
});


test('tank accountability centre surfaces unresolved manager queries and response states', () => {
  const component = read('src/components/CompanyTankAccountabilityCentre.jsx');
  assert.match(component, /apiRequest\('\/management-queries'/);
  assert.match(component, /managerQueries\.filter\(query => query\.status !== 'resolved'\)/);
  assert.match(component, /Branch accountability queries/);
  assert.match(component, /managerName/);
  assert.match(component, /updated_at/);
});

test('tank accountability rejects null API payloads and renders a recoverable error instead of dereferencing generatedAt', () => {
  const component = read('src/components/CompanyTankAccountabilityCentre.jsx');
  assert.match(component, /!result \|\| typeof result !== 'object' \|\| Array\.isArray\(result\)/);
  assert.match(component, /error && !data/);
  assert.match(component, /Retry loading report/);
  assert.match(component, /data\.generatedAt/);
});

test('tank accountability 404 explains backend route deployment mismatch without crashing the page', () => {
  const component = read('src/components/CompanyTankAccountabilityCentre.jsx');
  assert.match(component, /e\?\.status === 404/);
  assert.match(component, /endpoint is not available on the connected backend/);
});
