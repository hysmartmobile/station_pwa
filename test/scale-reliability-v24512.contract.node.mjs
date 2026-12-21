import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('frontend package and service-worker cache identify current v2.45.27', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const sw = fs.readFileSync(path.join(root, 'public/sw.js'), 'utf8');
  const vite = fs.readFileSync(path.join(root, 'vite.config.js'), 'utf8');
  assert.equal(pkg.version, '2.45.27');
  assert.match(sw, /v2\.45\.27/);
  assert.match(vite, /2\.45\.27/);
});

test('recovery dashboard keeps bounded branch fan-out and jittered polling', () => {
  const page = fs.readFileSync(path.join(root, 'src/pages/RecoveryDashboardPage.jsx'), 'utf8');
  assert.match(page, /mapWithConcurrency\(visible,\s*3/);
  assert.match(page, /45000\s*\+\s*Math\.floor\(Math\.random\(\)\s*\*\s*15000\)/);
});
