import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const cache = await readFile(new URL('src/lib/privateOfflineCache.js', root), 'utf8');
const controls = await readFile(new URL('src/pages/ControlsPage.jsx', root), 'utf8');
const auth = await readFile(new URL('src/features/auth/AuthContext.jsx', root), 'utf8');

test('private snapshots encrypt payloads with AES-GCM before IndexedDB storage', () => {
  assert.match(cache, /name:\s*'AES-GCM'/);
  assert.match(cache, /crypto\.subtle\.encrypt/);
  assert.match(cache, /crypto\.subtle\.decrypt/);
  assert.match(cache, /ciphertext:/);
  assert.doesNotMatch(cache, /store\.put\(\{[^}]*data\s*:/s);
});

test('offline snapshot cache is explicitly allowlisted and user/branch/session scoped', () => {
  assert.match(cache, /ALLOWED_RESOURCES = new Set\(\['stations', 'operations', 'controls', 'attendance'\]\)/);
  assert.match(cache, /userId, stationId/);
  assert.match(cache, /record\.userId !== userId/);
  assert.match(cache, /record\.sessionId !== sessionId\(\)/);
});

test('cached snapshots expire and fail closed when decryption is unavailable', () => {
  assert.match(cache, /DEFAULT_TTL_MS = 2 \* 60 \* 60 \* 1000/);
  assert.match(cache, /record\.expiresAt <= Date\.now\(\)/);
  assert.match(cache, /Missing\/rotated session key: fail closed/);
  assert.match(cache, /return null;/);
});

test('controls page uses cached branch snapshots as read-only and keeps shift workflows online-only', () => {
  assert.match(controls, /readPrivateSnapshot/);
  assert.match(controls, /offlineSnapshot/);
  assert.match(controls, /useState\(\(\)=>typeof navigator==='undefined'\?true:navigator\.onLine\)/);
  assert.match(controls, /assets&&control&&!offlineSnapshot&&<ShiftOpeningWorkflow/);
  assert.match(controls, /assets&&control&&!offlineSnapshot&&<BranchDailyClose/);
  assert.match(controls, /live server connection is required to open or close a shift/);
  assert.match(controls, /wasOfflineRef\.current=false;load\(stationId\)/);
});

test('logout and account switching purge encrypted private snapshots for the previous user', () => {
  assert.match(auth, /clearPrivateSnapshotsForUser/);
  assert.match(auth, /_event === 'SIGNED_OUT'/);
  assert.match(auth, /lastUserIdRef\.current !== nextUserId/);
});
