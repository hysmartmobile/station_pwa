import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const daily = read('../src/pages/BranchDailyOperationsPage.jsx');
const advanced = read('../src/pages/AdvancedOperationsPage.jsx');
const sales = read('../src/pages/SalesPage.jsx');
const payroll = read('../src/pages/PayrollPage.jsx');
const governance = read('../src/pages/GovernancePage.jsx');
const inventory = read('../src/pages/InventoryPage.jsx');

test('daily operations gives leadership direct links to formal approval registers', () => {
  assert.match(daily, /Review delivery-gauge approvals/);
  assert.match(daily, /Review payroll & expenses/);
  assert.match(daily, /Review reversals & disputes/);
});
test('owner POS view is read-only and receipt verification is manager-only', () => {
  assert.match(advanced, /isOwner \? <Notice type="info">Read-only leadership view/);
  assert.match(advanced, /canVerifyDelivery = Boolean\(data\?\.permissions\?\.isManager\)/);
});
test('sales ledger displays approval state and review evidence', () => {
  assert.match(sales, /Approval status \/ reviewer/);
  assert.match(sales, /r\.review_note/);
});
test('payroll and expense approval prompts require written reasons', () => {
  assert.match(payroll, /Required approval reason \(at least 5 characters\)/);
});
test('governance displays reversal reviewer and review note', () => {
  assert.match(governance, /Reviewer \/ decision time/);
  assert.match(governance, /r\.review_note/);
});

test('fuel-price and delivery-gauge decisions require reasons and show review history', () => {
  assert.match(inventory, /Required approval reason \(at least 5 characters\)/);
  assert.match(inventory, /Recent fuel-price decisions/);
  assert.match(inventory, /review\.review_note/);
});
