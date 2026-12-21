import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync(new URL('../src/pages/ReportsPage.jsx', import.meta.url), 'utf8');

test('Owner/Director financial reports hide branch expense submission and retain review-only guidance', () => {
  assert.match(source, /apiRequest\('\/me'/);
  assert.match(source, /setIsCompanyLeader\(\(me\?\.companies \|\| \[\]\)\.some/);
  assert.match(source, /roleLoaded && !isCompanyLeader && <form/);
  assert.match(source, /setRoleLoaded\(false\)/);
  assert.match(source, /setRoleLoaded\(Boolean\(me\)\)/);
  assert.match(source, /roleLoaded && isCompanyLeader && <Notice type="info">Owner\/Director view: this is a review-only expense register/);
  assert.match(source, /Your role could not be verified\. Expense entry is hidden/);
  assert.match(source, /Routine expense entry belongs to the assigned Branch Manager/);
});
