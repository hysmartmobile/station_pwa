import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('Company Owner and Director dashboard exposes manager oversight without changing branch-role navigation', () => {
  const overview = read('../src/pages/OverviewPage.jsx');
  const component = read('../src/components/BranchManagerOversight.jsx');
  assert.match(overview, /<BranchManagerOversight token=\{session\?\.access_token\} \/>/);
  assert.match(overview, /\{owner \? <>/);
  assert.match(component, /companies\/manager-oversight/);
  assert.match(component, /staffName/);
  assert.match(component, /Message/);
  assert.match(component, /recipientUserIds: \[messageTarget\.manager\.userId\]/);
  assert.match(component, /Attendance/);
  assert.match(component, /userId=\$\{encodeURIComponent\(staffUserId\)\}/);
  assert.match(component, /requiresAcknowledgement/);
  assert.match(component, /attendance\.pagination/);
});
