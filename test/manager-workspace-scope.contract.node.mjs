import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const managerTasks = readFileSync(resolve(here, '../src/components/ManagerTaskCentre.jsx'), 'utf8');
const overview = readFileSync(resolve(here, '../src/pages/OverviewPage.jsx'), 'utf8');
const layout = readFileSync(resolve(here, '../src/layouts/AppLayout.jsx'), 'utf8');

test('manager task shortcuts stay inside manager-authorized branch workspaces', () => {
  assert.match(managerTasks, /to="\/payroll" className="manager-task-link"/);
  assert.match(managerTasks, /to="\/daily-operations">Branch daily report/);
  assert.doesNotMatch(managerTasks, /to="\/reports">Branch reports/);
});

test('company-wide manager oversight and submissions render only in the company-leader dashboard', () => {
  const ownerBranch = overview.indexOf('{owner ? <>');
  const ownerOversight = overview.indexOf('<BranchManagerOversight');
  const ownerSubmissions = overview.indexOf('<BranchManagerSubmissionPanel');
  const managerBranch = overview.indexOf('<ManagerTaskCentre');
  const ownerBranchEnd = overview.indexOf('</> : <>', ownerBranch);
  assert.ok(ownerBranch >= 0 && ownerOversight > ownerBranch && ownerSubmissions > ownerOversight && ownerBranchEnd > ownerSubmissions);
  assert.ok(managerBranch > ownerBranchEnd);
});

test('manager navigation is a role-specific allowlist, not the company-owner menu', () => {
  const managerRoutes = layout.match(/const managerRoutes = new Set\(\[([\s\S]*?)\]\);/);
  assert.ok(managerRoutes);
  assert.doesNotMatch(managerRoutes[1], /\/company-settings|\/group-enterprise|\/billing|\/creator/);
});
