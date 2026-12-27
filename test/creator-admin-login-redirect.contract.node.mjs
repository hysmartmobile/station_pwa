import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const loginPage = await readFile(new URL('../src/pages/LoginPage.jsx', import.meta.url), 'utf8');

test('authenticated login landing checks backend creator access before choosing destination', () => {
  assert.match(loginPage, /apiRequest\('\/creator\/access'/);
  assert.match(loginPage, /result\?\.isCreatorAdmin === true \? '\/creator'/);
  assert.match(loginPage, /<AuthenticatedLanding session=\{session\} location=\{location\} \/>/);
  assert.match(loginPage, /setDestination\(fallback\)/);
});

test('login does not rely on email text alone or blindly send every account to company home', () => {
  assert.doesNotMatch(loginPage, /email\.trim\(\)\s*===\s*['"]/i);
  assert.doesNotMatch(loginPage, /if \(session && mode !== 'reset-request'\) return <Navigate to="\/"/);
});
