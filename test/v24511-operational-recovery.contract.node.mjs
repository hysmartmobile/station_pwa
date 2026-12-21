import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('operational recovery page reads branch-authorized station and control records', () => {
  const page = read('../src/pages/RecoveryDashboardPage.jsx');
  assert.match(page, /apiRequest\('\/stations'/);
  assert.match(page, /apiRequest\(`\/controls\?stationId=/);
  assert.match(page, /controls\?\.station_cash_shifts/);
  assert.match(page, /status === 'open'/);
  assert.match(page, /status === 'closed'/);
});

test('recovery dashboard is read-only and does not submit shift or financial mutations', () => {
  const page = read('../src/pages/RecoveryDashboardPage.jsx');
  assert.doesNotMatch(page, /method\s*:\s*['"]POST|method\s*:\s*['"]PATCH|method\s*:\s*['"]DELETE/);
  assert.doesNotMatch(page, /open_station_cash_shift|close_station_cash_shift|idempotencyKey/);
  assert.match(page, /does not open, close, or reconcile shifts/i);
});

test('recovery page refreshes on a timer and when the app returns to the foreground', () => {
  const page = read('../src/pages/RecoveryDashboardPage.jsx');
  assert.match(page, /setInterval\(refresh, 45000 \+ Math\.floor\(Math\.random\(\) \* 15000\)\)/);
  assert.match(page, /loadLock\.current/);
  assert.match(page, /addEventListener\('focus', refresh\)/);
  assert.match(page, /addEventListener\('visibilitychange', refresh\)/);
});

test('recovery page is routed and shown to owners and assigned managers only', () => {
  const app = read('../src/App.jsx');
  const layout = read('../src/layouts/AppLayout.jsx');
  assert.match(app, /path="recovery" element=\{<RecoveryDashboardPage \/>\}/);
  assert.match(layout, /\['\/recovery', 'Operational recovery', Activity\]/);
  assert.match(layout, /const managerRoutes = new Set\([\s\S]*?'\/recovery'/);
  assert.doesNotMatch(layout.match(/const attendantRoutes = new Set\(([\s\S]*?)\);/)[1], /'\/recovery'/);
});

test('recovery view clearly limits claims to server-confirmed and returned records', () => {
  const page = read('../src/pages/RecoveryDashboardPage.jsx');
  assert.match(page, /server-confirmed/);
  assert.match(page, /Device-local unsent entries[\s\S]*?not represented as server-confirmed events/);
  assert.match(page, /existing Controls API record limit/);
});
