import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const overview = readFileSync(path.join(root, 'src/pages/OverviewPage.jsx'), 'utf8');
const meRoute = readFileSync(path.join(root, '../hysmart_station_backend/src/routes/me.js'), 'utf8');

test('dashboard resolves /me role before waiting for billing status', () => {
  const roleResolution = overview.indexOf('setMe(profile);');
  const billingRequest = overview.indexOf("apiRequest('/billing/status', { token })");
  assert.ok(roleResolution >= 0, 'profile must be stored as soon as /me succeeds');
  assert.ok(billingRequest > roleResolution, 'billing must not delay role selection');
});

test('dashboard does not render an assumed staff workspace while /me is unresolved', () => {
  assert.match(overview, /if \(!me\)\s*\{\s*return <section className="content-card workspace-loading-card"/);
  assert.match(overview, /Workspace could not be identified/);
});

test('backend /me returns only active Owner/Admin/Director company memberships', () => {
  assert.match(meRoute, /from\('company_members'\)[\s\S]*?\.eq\('status','active'\)[\s\S]*?\.in\('role',\['COMPANY_OWNER','COMPANY_ADMIN','COMPANY_DIRECTOR'\]\)/);
});
