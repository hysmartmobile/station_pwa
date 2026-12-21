import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=path=>readFile(resolve(root,path),'utf8');

test('Owner inventory and disputes render company-wide oversight registers',async()=>{
 const inventory=await read('src/pages/InventoryPage.jsx');
 const governance=await read('src/pages/GovernancePage.jsx');
 assert.match(inventory,/Company-wide fuel inventory/);
 assert.match(inventory,/operations\/company-overview/);
 assert.match(governance,/governance\/disputes\/company/);
 assert.match(governance,/All company branches/);
 assert.match(governance,/Previously reversed/);
});

test('Owner payroll and handovers preserve role-specific responsibilities',async()=>{
 const payroll=await read('src/pages/PayrollPage.jsx');
 const accountability=await read('src/pages/AccountabilityPage.jsx');
 assert.match(payroll,/Company-wide payroll & expense exposure/);
 assert.match(payroll,/Verify payment/);
 assert.match(payroll,/reviewExpense/);
 assert.match(accountability,/Company-wide money movement register/);
 assert.match(accountability,/Only open this form when you are personally issuing or handing over funds/);
});

test('Owner handover scope failures are reported as a data-access issue, not proof that no branches exist', async () => {
  const page = await read('src/pages/AccountabilityPage.jsx');
  assert.match(page, /Your active company leadership role was recognised, but the server returned no branch records/);
  assert.match(page, /does not prove the company has no branches/);
});
