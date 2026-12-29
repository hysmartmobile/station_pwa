import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lazyWithRetry } from '../src/lib/lazyWithRetry.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('application root has a visible React recovery boundary', () => {
  const main = read('src/main.jsx');
  const boundary = read('src/components/AppErrorBoundary.jsx');
  assert.match(main, /AppErrorBoundary/);
  assert.match(boundary, /Retry loading/);
  assert.match(boundary, /role="alert"/);
});

test('lazy route imports use bounded retry handling', () => {
  const app = read('src/App.jsx');
  const helper = read('src/lib/lazyWithRetry.js');
  assert.match(app, /lazyWithRetry/);
  assert.match(helper, /attempts = 3/);
  assert.match(helper, /waitForOnline/);
});

test('service worker retries missing static assets and does not cache text errors', () => {
  const sw = read('public/sw.js');
  assert.match(sw, /for \(let attempt = 0; attempt < 3; attempt \+= 1\)/);
  assert.match(sw, /return Response\.error\(\)/);
  assert.doesNotMatch(sw, /This resource is not available offline\./);
});

test('API GET retry policy is bounded and covers gateway outages', () => {
  const api = read('src/lib/api.js');
  assert.match(api, /GET_RETRY_DELAYS_MS = \[500, 1200\]/);
  assert.match(api, /\[502, 503, 504\]/);
});

test('lazy loader retries a transient module failure and then succeeds', async () => {
  let calls = 0;
  const load = lazyWithRetry(async () => {
    calls += 1;
    if (calls < 2) throw new TypeError('Failed to fetch dynamically imported module');
    return { default: 'loaded' };
  }, { attempts: 3, baseDelayMs: 1 });
  const result = await load();
  assert.equal(calls, 2);
  assert.equal(result.default, 'loaded');
});

test('lazy loader does not retry a non-network module error', async () => {
  let calls = 0;
  const load = lazyWithRetry(async () => {
    calls += 1;
    throw new SyntaxError('Invalid module syntax');
  }, { attempts: 3, baseDelayMs: 1 });
  await assert.rejects(load(), SyntaxError);
  assert.equal(calls, 1);
});
