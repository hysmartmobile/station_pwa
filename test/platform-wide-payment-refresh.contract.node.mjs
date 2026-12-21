import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../src/', import.meta.url);
const layout = await readFile(new URL('layouts/AppLayout.jsx', root), 'utf8');
const billing = await readFile(new URL('pages/BillingPage.jsx', root), 'utf8');

test('global workspace monitors authoritative billing status for every plan', () => {
  assert.match(layout, /apiRequest\('\/billing\/status'/);
  assert.match(layout, /setInterval\(syncBillingState, 30000 \+ Math\.floor\(Math\.random\(\) \* 15000\)\)/);
  assert.match(layout, /hysmart:billing-updated/);
  assert.match(layout, /apiRequest\('\/me'/);
  assert.match(layout, /apiRequest\('\/billing\/enterprise'/);
  assert.match(layout, /apiRequest\('\/group-enterprise\/requests'/);
  assert.match(layout, /visibilitychange/);
  assert.match(layout, /addEventListener\('focus'/);
});

test('billing screen reloads subscription and payment records after global confirmation', () => {
  assert.match(billing, /addEventListener\('hysmart:billing-updated'/);
  assert.match(billing, /removeEventListener\('hysmart:billing-updated'/);
  assert.match(billing, /apiRequest\('\/billing\/status'/);
});
