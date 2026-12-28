import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('attendant navigation keeps only the workboard, attendance, cash handovers and support tools', () => {
  const layout = read('src/layouts/AppLayout.jsx');
  const routes = layout.match(/const attendantRoutes = new Set\(([\s\S]*?)\);/)?.[1] || '';
  assert.match(routes, /'\/'/);
  assert.match(routes, /'\/attendance'/);
  assert.match(routes, /'\/accountability'/);
  assert.doesNotMatch(routes, /'\/sales'/);
  assert.match(layout, /'My workboard'/);
  assert.match(layout, /'Cash handovers'/);
});

test('attendants record collections inside their workboard only against approved completed sessions', () => {
  const workboard = read('src/components/AttendantWorkboard.jsx');
  assert.match(workboard, /Submit sales collections/);
  assert.match(workboard, /Open my cashier shift/);
  assert.match(workboard, /\/controls\/cash-shifts\/open/);
  assert.match(workboard, /cashierUserId: me\.user\.id/);
  assert.match(workboard, /status === 'approved'/);
  assert.match(workboard, /session\.status === 'completed'/);
  assert.match(workboard, /attendant-sales-submissions/);
  assert.match(workboard, /cashAmount/);
  assert.match(workboard, /posAmount/);
  assert.match(workboard, /bankTransferAmount/);
  assert.match(workboard, /cashRecipientUserId/);
  assert.match(workboard, /cashShiftId|openShift\?\.id/);
  assert.doesNotMatch(workboard, /to="\/sales"/);
});
