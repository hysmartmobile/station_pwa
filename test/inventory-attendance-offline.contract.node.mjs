import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('private snapshot cache explicitly allows attendance while keeping a resource allowlist', async () => {
  const source = await read('../src/lib/privateOfflineCache.js');
  assert.match(source, /new Set\(\['stations', 'operations', 'controls', 'attendance'\]\)/);
  assert.match(source, /AES-GCM/);
  assert.match(source, /record\.userId !== userId/);
  assert.match(source, /record\.expiresAt <= Date\.now\(\)/);
});

test('inventory saves authorized online snapshots and falls back to read-only cached data', async () => {
  const source = await read('../src/pages/InventoryPage.jsx');
  assert.match(source, /cachePrivateSnapshot\(\{userId:user\.id,stationId:id,resource:'operations',data:fresh\}\)/);
  assert.match(source, /readPrivateSnapshot\(\{userId:user\.id,stationId:id,resource:'operations'\}\)/);
  assert.match(source, /canManage:false,isManager:false,isOwner:false/);
  assert.match(source, /No inventory changes are saved offline/);
  assert.match(source, /addEventListener\('online',reconnect\)/);
});

test('attendance snapshot is read-only and never queues clock or approval actions', async () => {
  const source = await read('../src/pages/AttendancePage.jsx');
  assert.match(source, /resource:'attendance',data:\{records:data\.records\|\|\[\]\}/);
  assert.match(source, /setPermissions\(\{\}\)/);
  assert.match(source, /Attendance is never submitted offline/);
  assert.match(source, /offlineSnapshot\|\|!navigator\.onLine/);
  assert.match(source, /!offlineSnapshot&&r\.approval_status==='pending'/);
  assert.match(source, /addEventListener\('online',reconnect\)/);
});

test('service worker continues to avoid caching private business API responses', async () => {
  const source = await read('../public/sw.js');
  assert.match(source, /CACHE_VERSION = 'v2\.45\.27'/);
  assert.match(source, /function isPrivateOrApiPath/);
  assert.match(source, /privatePrefixes/);
});
