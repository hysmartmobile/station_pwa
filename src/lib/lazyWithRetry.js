/**
 * Retry lazy route imports after transient network/chunk failures.
 * Never retries indefinitely: a persistent outage is surfaced to the
 * application error boundary instead of leaving Suspense spinning forever.
 */
function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function waitForOnline(timeoutMs = 12000) {
  if (typeof navigator === 'undefined' || navigator.onLine !== false) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.removeEventListener('online', finish);
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(finish, timeoutMs);
    window.addEventListener('online', finish, { once: true });
  });
}

function isTransientChunkFailure(error) {
  const message = String(error?.message || error || '');
  return error?.name === 'TypeError' ||
    /failed to fetch dynamically imported module|loading chunk|chunkloaderror|networkerror|importing a module script failed|load failed|fetch failed/i.test(message);
}

export function lazyWithRetry(importer, { attempts = 3, baseDelayMs = 700 } = {}) {
  return async function loadLazyModule() {
    let lastError;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      await waitForOnline();
      try {
        return await importer();
      } catch (error) {
        lastError = error;
        if (!isTransientChunkFailure(error) || attempt === attempts - 1) {
          throw error;
        }
        await wait(baseDelayMs * (attempt + 1));
      }
    }
    throw lastError;
  };
}
