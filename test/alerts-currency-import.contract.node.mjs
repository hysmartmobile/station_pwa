import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const page = await readFile(new URL('../src/pages/AlertsPage.jsx', import.meta.url), 'utf8');
const currency = await readFile(new URL('../src/lib/currency.js', import.meta.url), 'utf8');

test('AlertsPage imports the preferred-currency helper it renders', () => {
  assert.match(page, /import\s*\{[^}]*\bgetPreferredCurrency\b[^}]*\}\s*from\s*['"]\.\.\/lib\/currency['"]/);
  assert.match(currency, /export\s+function\s+getPreferredCurrency\s*\(/);
  assert.match(page, /getPreferredCurrency\(\)/);
});
