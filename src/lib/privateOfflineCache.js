/**
 * Encrypted, session-scoped cache for explicitly approved read-only branch snapshots.
 * This cache is never an authority for writes, approvals, sales, stock or payments.
 */
const DB_NAME = 'hysmart-station-private-snapshots';
const DB_VERSION = 1;
const STORE = 'snapshots';
const DEFAULT_TTL_MS = 2 * 60 * 60 * 1000;
const ALLOWED_RESOURCES = new Set(['stations', 'operations', 'controls', 'attendance']);

function requireIdentity(userId, stationId, resource) {
  if (typeof userId !== 'string' || !userId.trim()) throw new Error('A signed-in user is required for offline cache access.');
  if (resource !== 'stations' && (typeof stationId !== 'string' || !stationId.trim())) throw new Error('A branch is required for offline cache access.');
  if (!ALLOWED_RESOURCES.has(resource)) throw new Error('This data type is not approved for offline caching.');
}

function sessionId() {
  const key = 'hysmart-offline-cache-session';
  let value = sessionStorage.getItem(key);
  if (!value) {
    value = crypto.randomUUID();
    sessionStorage.setItem(key, value);
  }
  return value;
}

async function encryptionKey(userId) {
  if (!globalThis.crypto?.subtle || !globalThis.crypto?.getRandomValues) throw new Error('Secure encrypted offline storage is not available in this browser.');
  const storageKey = `hysmart-offline-cache-key:${userId}:${sessionId()}`;
  let encoded = sessionStorage.getItem(storageKey);
  if (!encoded) {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    encoded = btoa(String.fromCharCode(...bytes));
    sessionStorage.setItem(storageKey, encoded);
  }
  const raw = Uint8Array.from(atob(encoded), character => character.charCodeAt(0));
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('userId', 'userId', { unique: false });
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => reject(request.error || new Error('Could not open private offline storage.'));
  });
}

async function transact(mode, callback) {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const store = tx.objectStore(STORE);
      let result;
      try { result = callback(store); } catch (error) { reject(error); return; }
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error || new Error('Private offline storage transaction failed.'));
      tx.onabort = () => reject(tx.error || new Error('Private offline storage transaction was cancelled.'));
    });
  } finally { db.close(); }
}

function recordId(userId, stationId, resource) {
  return `${userId}:${sessionId()}:${stationId || 'company'}:${resource}`;
}

export async function cachePrivateSnapshot({ userId, stationId = '', resource, data, ttlMs = DEFAULT_TTL_MS }) {
  requireIdentity(userId, stationId, resource);
  if (data === undefined) throw new Error('Snapshot data is required.');
  const key = await encryptionKey(userId);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode(JSON.stringify(data));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
  const record = {
    id: recordId(userId, stationId, resource), userId, stationId: stationId || null, resource,
    sessionId: sessionId(), iv: Array.from(iv), ciphertext: Array.from(new Uint8Array(ciphertext)),
    savedAt: Date.now(), expiresAt: Date.now() + Math.max(60_000, Number(ttlMs) || DEFAULT_TTL_MS),
  };
  await transact('readwrite', store => store.put(record));
  return { savedAt: record.savedAt, expiresAt: record.expiresAt };
}

export async function readPrivateSnapshot({ userId, stationId = '', resource }) {
  requireIdentity(userId, stationId, resource);
  const id = recordId(userId, stationId, resource);
  const record = await transact('readonly', store => {
    const request = store.get(id);
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  });
  if (!record) return null;
  if (record.userId !== userId || record.stationId !== (stationId || null) || record.sessionId !== sessionId()) return null;
  if (record.expiresAt <= Date.now()) {
    await transact('readwrite', store => store.delete(id));
    return null;
  }
  try {
    const key = await encryptionKey(userId);
    const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(record.iv) }, key, new Uint8Array(record.ciphertext));
    return { data: JSON.parse(new TextDecoder().decode(plaintext)), savedAt: record.savedAt, expiresAt: record.expiresAt, stale: true };
  } catch {
    // Missing/rotated session key: fail closed rather than expose or guess cached data.
    return null;
  }
}

export async function clearPrivateSnapshotsForUser(userId) {
  if (typeof userId !== 'string' || !userId.trim()) return;
  await transact('readwrite', store => {
    const request = store.index('userId').openCursor(IDBKeyRange.only(userId));
    request.onsuccess = () => {
      const cursor = request.result;
      if (cursor) { cursor.delete(); cursor.continue(); }
    };
  });
  const prefix = `hysmart-offline-cache-key:${userId}:`;
  for (let index = sessionStorage.length - 1; index >= 0; index -= 1) {
    const key = sessionStorage.key(index);
    if (key?.startsWith(prefix)) sessionStorage.removeItem(key);
  }
}
