import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('API requests have bounded timeouts and retry only safe GET requests', () => {
  const api = read('../src/lib/api.js');
  assert.match(api, /DEFAULT_TIMEOUT_MS\s*=\s*20_000/);
  assert.match(api, /requestMethod\s*===\s*'GET'/);
  assert.match(api, /attempt\s*<\s*GET_RETRY_DELAYS_MS\.length/);
  assert.match(api, /controller\.abort\(\)/);
  assert.match(api, /timeoutError\.name\s*=\s*'TimeoutError'/);
  assert.doesNotMatch(api, /retryable\s*=\s*true/);
});

test('service worker does not download all lazy chunks during installation', () => {
  const sw = read('../public/sw.js');
  assert.match(sw, /CACHE_VERSION\s*=\s*'v2\.47\.11'/);
  assert.match(sw, /cache only the small app shell during installation/i);
  const install = sw.slice(sw.indexOf("self.addEventListener('install'"), sw.indexOf("self.addEventListener('activate'"));
  assert.doesNotMatch(install, /await cacheGeneratedAssets\(cache\)/);
  assert.match(sw, /AbortController\(\)/);
  assert.doesNotMatch(sw, /self\.skipWaiting\(\)/);
});

test('navigation chunks are prefetched on intent rather than all at startup', () => {
  const layout = read('../src/layouts/AppLayout.jsx');
  assert.match(layout, /function preloadRoute\(path\)/);
  assert.match(layout, /onMouseEnter=\{\(\) => preloadRoute\(to\)\}/);
  assert.match(layout, /onFocus=\{\(\) => preloadRoute\(to\)\}/);
});

test('first billing snapshot does not repeat the initial workspace request', () => {
  const layout = read('../src/layouts/AppLayout.jsx');
  assert.match(layout, /if \(previous !== null && snapshot !== previous\)/);
});

test('offline queue claims are atomic across tabs and expire safely', () => {
  const queue = read('../src/lib/offlineQueue.js');
  assert.match(queue, /export async function claimMeterReading/);
  assert.match(queue, /withStore\('readwrite'/);
  assert.match(queue, /current\.state === 'syncing' && leaseExpiry > now/);
  assert.match(queue, /leaseToken: token/);
  assert.match(queue, /export async function releaseMeterReadingClaim/);
  assert.match(queue, /current\.leaseToken !== leaseToken/);
});

test('offline queue updates are user-scoped and deletion requires the active lease', () => {
  const queue = read('../src/lib/offlineQueue.js');
  const sales = read('../src/pages/SalesPage.jsx');

  assert.ok(queue.includes('updateMeterReading(id, userId, patch = {})'));
  assert.ok(queue.includes('existing.userId !== userId'));
  assert.ok(queue.includes('if (!existing || existing.userId !== userId)'));
  assert.ok(queue.includes('removeMeterReading(id, userId, leaseToken)'));
  assert.ok(queue.includes('current.userId !== userId'));
  assert.ok(queue.includes('current.leaseToken !== leaseToken'));
  assert.ok(queue.includes("current.state !== 'syncing'"));
  assert.ok(sales.includes('updateMeterReading(item.id,userId,'));
  assert.ok(sales.includes('removeMeterReading(claimed.id,userId,claimed.leaseToken)'));
});

test('offline retry uses persisted exponential backoff and preserves FIFO', () => {
  const sales = read('../src/pages/SalesPage.jsx');
  assert.match(sales, /claimMeterReading\(item\.id,userId\)/);
  assert.match(sales, /e\?\.name==='TimeoutError'/);
  assert.match(sales, /if\(!claimed\)[\s\S]*?break;/);
  assert.match(sales, /Math\.min\(15\*60_000,5_000\*/);
  assert.match(sales, /nextAttemptAt:retryable\?/);
  assert.match(sales, /setInterval\(trySync,15000\)/);
});

test('offline synchronization remains restricted to server-idempotent sales operations', () => {
  const sales = read('../src/pages/SalesPage.jsx');
  for (const endpoint of [
    '/operations/meter-readings',
    '/operations/kg-meter-readings',
    '/operations/collections',
    '/operations/kg-collections',
  ]) assert.ok(sales.includes(endpoint));
  assert.match(sales, /Only server-idempotent operations are eligible/);
  const allowlist = sales.match(/const allowedEndpoint=\[([\s\S]*?)\]\.includes/);
  assert.ok(allowlist, 'offline sync must keep an explicit endpoint allowlist');
  assert.doesNotMatch(allowlist[1], /reconcile|shift-openings|stock-check/);
});
