import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const panel = fs.readFileSync(path.join(root, 'src/components/BranchManagerSubmissionPanel.jsx'), 'utf8');
const overview = fs.readFileSync(path.join(root, 'src/pages/OverviewPage.jsx'), 'utf8');
test('owner workspace displays a company-wide branch manager submission feed', () => {
  assert.match(panel, /\/branch-submissions/);
  assert.match(panel, /Branch Manager submissions & accountability/);
  assert.match(panel, /managerName/);
  assert.match(panel, /branchName/);
  assert.match(panel, /submittedAt/);
  assert.match(panel, /All company branches/);
});
test('branch manager submission feed is embedded in operational recovery without data-entry controls', () => {
  assert.match(overview, /BranchManagerSubmissionPanel/);
  assert.match(overview, /owner \? <>/);
  assert.doesNotMatch(panel, /<form/);
  assert.doesNotMatch(panel, /\.post\(/);
});
test('feed explicitly distinguishes missing audited activity from proof of no branch activity', () => {
  assert.match(panel, /does not prove that the branch has no operational activity/);
});
