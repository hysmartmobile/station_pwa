import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');

test('Owner/Director first view prioritizes company KPIs, branch performance and pending approvals', () => {
  const overview = read('src/pages/OverviewPage.jsx');
  const kpis = overview.indexOf('label="Sales today"');
  const branches = overview.indexOf('className="content-card company-branch-report"');
  const approvals = overview.indexOf('className="content-card owner-approval-centre"');
  const advanced = overview.indexOf('<details className="owner-advanced-workspace">');
  assert.ok(kpis > 0 && branches > kpis && approvals > branches && advanced > approvals);
  assert.match(overview, /Start with today’s company figures, branch performance and pending approvals/);
});

test('advanced Owner/Director oversight remains available without crowding the default overview', () => {
  const overview = read('src/pages/OverviewPage.jsx');
  const styles = read('src/styles.css');
  const start = overview.indexOf('<details className="owner-advanced-workspace">');
  const end = overview.indexOf('</details>', start);
  const advanced = overview.slice(start, end);
  assert.ok(start > 0 && end > start);
  assert.match(advanced, /<CompanyRiskPulse\s*\/>/);
  assert.match(advanced, /<BranchManagerOversight token=/);
  assert.match(advanced, /<BranchManagerSubmissionPanel\s*\/>/);
  assert.match(advanced, /<CompanyDailyClosing\s*\/>/);
  assert.match(advanced, /HySmart Operational Intelligence/);
  assert.match(advanced, /Cash Flow & Price Intelligence/);
  assert.match(styles, /\.owner-advanced-workspace\{/);
});

test('Owner/Director navigation keeps daily destinations visible and groups secondary tools', () => {
  const layout = read('src/layouts/AppLayout.jsx');
  assert.match(layout, /const ownerPrimaryRoutes = new Set\(/);
  for (const route of ["'/'", "'/stations'", "'/team'", "'/inventory'", "'/sales'", "'/controls'", "'/governance'", "'/reports'", "'/alerts'", "'/payroll'"]) {
    assert.ok(layout.includes(route), `missing primary owner route ${route}`);
  }
  assert.match(layout, /<details className="sidebar-more-tools" open=\{!ownerPrimaryRoutes\.has\(location\.pathname\)\}>/);
  assert.match(layout, /More tools/);
  assert.match(layout, /visibleLinks\.filter\(\(\[to\]\) => !ownerPrimaryRoutes\.has\(to\)\)/);
});
