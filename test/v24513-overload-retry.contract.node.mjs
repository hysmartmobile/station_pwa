import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const api = readFileSync(new URL('../src/lib/api.js', import.meta.url), 'utf8');

test('frontend retries one safe GET after controlled server overload and respects Retry-After', () => {
  assert.match(api, /MAX_BUSY_RETRY_DELAY_MS\s*=\s*5_000/);
  assert.match(api, /response\.headers\.get\('Retry-After'\)/);
  assert.match(api, /error\?\.status === 503/);
  assert.match(api, /\['SERVICE_BUSY', 'SERVICE_DRAINING'\]/);
  assert.match(api, /attempt\s*<\s*GET_RETRY_DELAYS_MS\.length/);
  assert.match(api, /requestMethod === 'GET'/);
});

test('frontend never retries operational writes or client-aborted requests', () => {
  assert.match(api, /const retryable = requestMethod === 'GET' && !signal\?\.aborted/);
  assert.match(api, /!signal\?\.aborted/);
});
