import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const workboard = fs.readFileSync(path.join(root, 'src/components/AttendantWorkboard.jsx'), 'utf8');
const overview = fs.readFileSync(path.join(root, 'src/pages/OverviewPage.jsx'), 'utf8');

test('attendant workboard provides the pump, nozzle, opening and closing meter workflow', () => {
  for (const text of ['Select pump', 'Select nozzle', 'Opening meter reading', 'Submit closing meter', 'Sales balance', 'Nozzle is still locked']) {
    assert.ok(workboard.toLowerCase().includes(text.toLowerCase()), `missing UI workflow text: ${text}`);
  }
  assert.match(overview, /nozzle-sessions\?stationId=/);
  assert.match(overview, /token=\{session\?\.access_token\}/);
});

test('attendant equipment selectors use configured pumps and nozzles rather than hardcoded pump names', () => {
  assert.match(workboard, /const pumps = \(ops\.station_pumps \|\| \[\]\)\.filter/);
  assert.match(workboard, /const nozzles = \(ops\.pump_nozzles \|\| \[\]\)\.filter/);
  assert.match(workboard, /n\.pump_id === pumpId/);
  assert.match(workboard, /const pumpLabel = pump =>/);
  assert.match(workboard, /pumpsForFuel\.map\(p =>/);
});

test('attendant pump selection is separated into petrol, diesel and LPG sections', () => {
  for (const text of ['Petrol', 'Diesel', 'Gas (LPG)', 'Fully occupied', 'nozzles on']) {
    assert.ok(workboard.includes(text), `missing fuel selection behavior: ${text}`);
  }
  assert.match(workboard, /getNozzleFuelType\(n, tanks, products\) === fuelType/);
  assert.match(workboard, /freeCount === 0/);
  assert.ok(workboard.includes("index === 0 ? 'A' : 'B'"));
  assert.match(workboard, /id="attendant-nozzle-select"/);
  assert.match(workboard, /<option key=\{n\.id\} value=\{n\.id\} disabled=\{occupied\}>/);
  assert.match(workboard, /\{label\} — \{occupied \? 'Occupied' : 'Available'\}/);
  assert.doesNotMatch(workboard, /attendant-nozzle-option/);
  assert.match(workboard, /availableForPump\.some\(n => n\.id === nozzleId\)/);
  assert.match(workboard, /fuelType === 'gas' \? 'kg' : 'litres'/);
});
