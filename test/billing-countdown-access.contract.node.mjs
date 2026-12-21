import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('billing countdown is requested only for an explicitly recognised active company leadership role', () => {
  const overview = read('../src/pages/OverviewPage.jsx');
  const card = read('../src/components/SubscriptionCountdownCard.jsx');
  assert.match(overview, /COMPANY_LEADER_ROLES = new Set\(\['COMPANY_OWNER', 'COMPANY_ADMIN', 'COMPANY_DIRECTOR'\]\)/);
  assert.match(overview, /hasCompanyBillingAccess = \(profile\.companies \|\| \[\]\)\.some/);
  assert.match(overview, /if \(hasCompanyBillingAccess\)/);
  assert.match(overview, /setBillingError\(planError\)/);
  assert.match(overview, /find\(c => c\.status === \'active\' && COMPANY_LEADER_ROLES\.has\(c\.role\)\)/);
  assert.doesNotMatch(overview, /find\(c => c\.status === \'active\' && COMPANY_LEADER_ROLES\.has\(c\.role\)\) \|\| me\?\.companies\?\.\[0\]/);
  assert.match(card, /countdown\.kind === 'none'/);
  assert.match(card, /Billing record unavailable/);
});
