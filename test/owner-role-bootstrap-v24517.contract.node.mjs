import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const overview = readFileSync(path.join(root, 'src/pages/OverviewPage.jsx'), 'utf8');
const route = readFileSync(path.join(root, '../hysmart_station_backend/src/routes/me.js'), 'utf8');
const layout = readFileSync(path.join(root, 'src/layouts/AppLayout.jsx'), 'utf8');
test('role bootstrap endpoint is registered before full profile enrichment', () => {
  assert.match(route, /r\.get\('\/role'/);
  assert.match(route, /\.from\('company_members'\)[\s\S]*?\.eq\('status','active'\)[\s\S]*?COMPANY_DIRECTOR/);
  assert.match(overview, /apiRequest\('\/me\/role'/);
  assert.ok(overview.indexOf("apiRequest('/me/role'") < overview.indexOf("apiRequest('/me', { token, timeoutMs: 20000 })"));
});
test('audit is not awaited before the role bootstrap is published', () => {
  assert.ok(overview.indexOf('setMe(roleProfile)') < overview.indexOf("apiRequest('/me', { token, timeoutMs: 20000 })"));
  assert.match(overview, /apiRequest\('\/companies\/audit', \{ token \}\)[\s\S]*?\.catch\(\(\) => \{ if \(isCurrentRequest\(\)\) setAudit\(\[\]\); \}\)/);
});
test('dashboard and sidebar ignore inactive company memberships', () => {
  assert.match(overview, /c\.status === 'active' && COMPANY_LEADER_ROLES\.has\(c\.role\)/);
  assert.match(layout, /company\.status === 'active' && \['COMPANY_OWNER'/);
});
test('optional team count RPC is bounded and cannot fail core /me profile', () => {
  assert.match(route, /Promise\.race\([\s\S]*?count_active_station_team_members[\s\S]*?2500/);
  assert.doesNotMatch(route, /if\(team\.error\)throw team\.error/);
});
test('dashboard bootstrap cannot deadlock under React StrictMode effect replay', () => {
  assert.match(overview, /dashboardRequestGeneration = useRef\(0\)/);
  assert.match(overview, /const requestGeneration = \+\+dashboardRequestGeneration\.current/);
  assert.match(overview, /const isCurrentRequest = \(\) => activeCheck\(\) && requestGeneration === dashboardRequestGeneration\.current/);
  assert.doesNotMatch(overview, /dashboardRefreshLock/);
  assert.doesNotMatch(overview, /if \(activeCheck\(\)\) setStationWorkspace/);
});
