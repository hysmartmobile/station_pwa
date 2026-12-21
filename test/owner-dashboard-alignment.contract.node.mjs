import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8');

test('Owner/Director dashboard shows backend subscription countdown with explicit loading and failure states', () => {
  const overview = read('src/pages/OverviewPage.jsx');
  const billing = read('../hysmart_station_backend/src/routes/billing.js');
  assert.match(overview, /apiRequest\('\/billing\/status',\s*\{\s*token\s*\}\)/);
  assert.match(overview, /owner\s*&&\s*billing\?\.subscriptionCountdown/);
  assert.match(overview, /billingLoading/);
  assert.match(overview, /billingError/);
  assert.match(billing, /subscriptionCountdown\s*=\s*buildSubscriptionCountdown/);
  assert.match(billing, /subscriptionCountdown,\s*paidActive/);
});

test('Owner/Director executive overview does not expose attendance KPIs or branch-table attendance columns', () => {
  const overview = read('src/pages/OverviewPage.jsx');
  assert.doesNotMatch(overview, /StatCard\s+label="Attendance today"/);
  assert.doesNotMatch(overview, /<th>Attendance today<\/th>/);
  assert.doesNotMatch(overview, /totals\.attendanceToday/);
  assert.match(overview, /<BranchManagerOversight\s+token=/);
});

test('Owner/Director navigation excludes the standalone attendance module while manager and attendant routes remain available', () => {
  const layout = read('src/layouts/AppLayout.jsx');
  const overview = read('src/pages/OverviewPage.jsx');
  assert.match(layout, /links\.filter\(\(\[to\]\) => to !== '\/attendance' && \(to !== '\/management-queries' \|\| isManagementLeader \|\| stationRole === 'STATION_MANAGER'\)\)/);
  assert.match(layout, /isOwner\s*&&\s*location\.pathname\s*===\s*'\/attendance'[\s\S]*?<Navigate to="\/" replace \/>/);
  assert.match(overview, /\{!owner\s*&&\s*<Link to="\/attendance"/);
  assert.match(layout, /const managerRoutes = new Set\([\s\S]*?'\/attendance'/);
  assert.match(layout, /const attendantRoutes = new Set\([\s\S]*?'\/attendance'/);
});
