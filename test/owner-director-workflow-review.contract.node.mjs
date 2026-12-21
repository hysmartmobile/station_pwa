import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('Owner dashboard retains an authoritative trial countdown when billing status is temporarily unavailable', () => {
  const overview = read('src/pages/OverviewPage.jsx');
  assert.match(overview, /profile\.access\?\.trialEndsAt\s*\|\|\s*membership\?\.companies\?\.trial_ends_at/);
  assert.match(overview, /subscriptionCountdown:\s*\{/);
  assert.match(overview, /kind:\s*'trial'/);
});

test('fast role bootstrap includes the company trial end date for a fallback countdown', () => {
  const me = read('../hysmart_station_backend/src/routes/me.js');
  assert.match(me, /companies\(id,name,currency,trial_started_at,trial_ends_at\)/);
});

test('Owner payroll register defaults to all company branches and preserves branch-manager branch selection', () => {
  const payroll = read('src/pages/PayrollPage.jsx');
  assert.match(payroll, /normalized\.permissions\.isLeader\s*\?\s*''/);
  assert.match(payroll, /All company branches/);
  assert.match(payroll, /!stationId\s*\|\|\s*p\.station_id===stationId/);
  assert.match(payroll, /data\.permissions\.canSubmit/);
});

test('workspace identity uses the verified role when no profile display name exists', () => {
  const layout = read('src/layouts/AppLayout.jsx');
  assert.match(layout, /const workspaceRoleLabel\s*=/);
  assert.match(layout, /user\?\.user_metadata\?\.full_name\s*\|\|\s*user\?\.user_metadata\?\.name\s*\|\|\s*workspaceRoleLabel/);
});
