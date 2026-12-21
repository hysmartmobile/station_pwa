import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('uncertain shift open/close outcomes are recovered from authoritative server reads', async () => {
  const source = await read('../src/pages/ControlsPage.jsx');
  assert.match(source, /async function recoverShiftAfterUncertainResult/);
  assert.match(source, /apiRequest\(`\/operations\?stationId=/);
  assert.match(source, /apiRequest\(`\/controls\?stationId=/);
  assert.match(source, /freshControl\?\.station_cash_shifts/);
});

test('shift POST is never automatically replayed after timeout or network failure', async () => {
  const source = await read('../src/pages/ControlsPage.jsx');
  const recovery = source.slice(source.indexOf('async function recoverShiftAfterUncertainResult'), source.indexOf('async function submit'));
  assert.match(recovery, /No second opening request was sent/);
  assert.match(recovery, /No second close request was sent/);
  assert.match(recovery, /No automatic retry was sent/);
  assert.doesNotMatch(recovery, /method:\s*'POST'/);
});

test('uncertain close outcome distinguishes open, closed and unconfirmed states', async () => {
  const source = await read('../src/pages/ControlsPage.jsx');
  assert.match(source, /current\?\.status==='closed'/);
  assert.match(source, /current\?\.status==='open'/);
  assert.match(source, /result is uncertain/);
});

test('only network-uncertain shift actions enter recovery; other operation errors remain unchanged', async () => {
  const source = await read('../src/pages/ControlsPage.jsx');
  assert.match(source, /attemptedAction&&\(\['TypeError','TimeoutError','AbortError'\]/);
  assert.match(source, /await recoverShiftAfterUncertainResult\(attemptedAction,attemptedShiftId,attemptedCashierId\)/);
  assert.match(source, /else setError\(e\.message\)/);
});
