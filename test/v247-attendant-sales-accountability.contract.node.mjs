import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');

test('attendant workboard requires attendance before pump selection and closing meter entry', async () => {
  const ui = await read('src/components/AttendantWorkboard.jsx');
  assert.match(ui, /Check in before selecting a pump/);
  assert.match(ui, /disabled=\{!ownAttendance\}/);
  assert.match(ui, /Check out from attendance before entering the closing meter reading/);
  assert.match(ui, /clockAttendance\('clock-out'\)/);
});

test('attendant submits separate payment channels and selects a physical cash recipient', async () => {
  const ui = await read('src/components/AttendantWorkboard.jsx');
  for (const field of ['cashAmount','posAmount','bankTransferAmount','cashRecipientUserId']) assert.match(ui, new RegExp(field));
  assert.match(ui, /attendant-sales-submissions/);
  assert.match(ui, /Submit sales report for manager approval/);
  assert.doesNotMatch(ui, /cashAmount \+ posAmount \+ bankTransferAmount \+ otherAmount <= 0/);
});

test('manager review dashboard displays meter quantity, payment split and variance', async () => {
  const ui = await read('src/components/AttendantSalesSubmissionReview.jsx');
  for (const field of ['expected_quantity','expected_sales','cash_amount','pos_amount','bank_transfer_amount','sales_variance']) assert.match(ui, new RegExp(field));
  assert.match(ui, /VARIANCE_REVIEW_NOTE_REQUIRED|variance/);
  assert.match(ui, /attendant-sales-submissions/);
});

test('overview passes the attendance records returned by the attendance API', async () => {
  const ui = await read('src/pages/OverviewPage.jsx');
  assert.match(ui, /attendance: Array\.isArray\(attendance\?\.records\) \? attendance\.records : \[\]/);
  assert.match(ui, /attendanceRecords=\{stationWorkspace\?\.attendance \|\| \[\]\}/);
});

test('sales page mounts the manager submission review queue', async () => {
  const ui = await read('src/pages/SalesPage.jsx');
  assert.match(ui, /AttendantSalesSubmissionReview/);
  assert.match(ui, /data\?\.permissions\?\.isManager/);
});
