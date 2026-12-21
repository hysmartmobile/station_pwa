import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('Group Enterprise owner workspace refreshes payment and invoice status while visible', async () => {
  const page = await read('../src/pages/GroupEnterprisePage.jsx');
  assert.match(page, /apiRequest\('\/group-enterprise\/requests',\{token\}\)/);
  assert.match(page, /window\.setInterval\(refreshWhenVisible,15000\)/);
  assert.match(page, /window\.addEventListener\('focus',refreshWhenVisible\)/);
  assert.match(page, /document\.addEventListener\('visibilitychange',refreshWhenVisible\)/);
  assert.match(page, /window\.clearInterval\(timer\)/);
  assert.match(page, /setPayments\(commercial\.payments\|\|\[\]\)/);
  assert.match(page, /setInvoices\(commercial\.invoices\|\|\[\]\)/);
  assert.match(page, /p\.status==='verified'/);
  assert.match(page, /i\.status==='paid'/);
});

test('Group Enterprise commercial API returns Paystack reference and review timestamp for owner dashboard', async () => {
  const route = await read('../../hysmart_station_backend/src/routes/groupEnterprise.js');
  assert.match(route, /paystack_reference/);
  assert.match(route, /reviewed_at/);
  assert.match(route, /group_enterprise_invoices/);
});
