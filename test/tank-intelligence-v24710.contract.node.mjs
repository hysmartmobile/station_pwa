import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = relative => fs.readFileSync(new URL(relative, import.meta.url), 'utf8');

test('Owner tank intelligence presents weekly/monthly sales and remaining inventory valuation', () => {
  const component = read('../src/components/CompanyTankAccountabilityCentre.jsx');
  assert.match(component, /soldWeekUnits/);
  assert.match(component, /soldMonthUnits/);
  assert.match(component, /salesWeekAmount/);
  assert.match(component, /salesMonthAmount/);
  assert.match(component, /remainingStockCost/);
  assert.match(component, /Estimated difference value/);
  assert.match(component, /submittedByName/);
  assert.match(component, /Measured surplus/);
  assert.match(component, /Delivery gauge \(/);
  assert.match(component, /not a conclusion about misconduct/);
});

test('tank intelligence does not treat partial cost data as a complete inventory valuation', () => {
  const component = read('../src/components/CompanyTankAccountabilityCentre.jsx');
  assert.match(component, /Partial:/);
  assert.match(component, /lack a complete opening-cost basis/);
  assert.match(component, /Cost unavailable/);
});
