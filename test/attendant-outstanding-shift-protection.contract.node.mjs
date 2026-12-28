import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const attendance = readFileSync(new URL('../src/pages/AttendancePage.jsx', import.meta.url), 'utf8');
const workboard = readFileSync(new URL('../src/components/AttendantWorkboard.jsx', import.meta.url), 'utf8');

test('attendant and manager attendance screens expose outstanding shift controls', () => {
  assert.match(attendance, /attendance\/outstanding/);
  assert.match(attendance, /Authorize one-time attendance exception/);
  assert.match(attendance, /cashHandovers/);
  assert.match(attendance, /nozzleSessions/);
  assert.match(workboard, /Outstanding shift issues/);
  assert.match(workboard, /Resolve these previous records before starting another shift/);
});
