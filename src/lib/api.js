const configuredBase =
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  '';

const trimmedBase = configuredBase.trim().replace(/\/+$/, '');

const BASE = trimmedBase
  ? (/\/api$/i.test(trimmedBase) ? trimmedBase : `${trimmedBase}/api`)
  : (import.meta.env.DEV ? 'http://localhost:3001/api' : '');

const DEFAULT_TIMEOUT_MS = 20_000;
const GET_RETRY_DELAYS_MS = [500, 1200];
const MAX_BUSY_RETRY_DELAY_MS = 5_000;

function busyRetryDelay(response) {
  const retryAfter = Number(response.headers.get('Retry-After'));
  if (!Number.isFinite(retryAfter) || retryAfter <= 0) return 500;
  return Math.min(MAX_BUSY_RETRY_DELAY_MS, Math.max(250, retryAfter * 1000));
}

function isTransientNetworkError(error) {
  return error?.name === 'TypeError' || error?.name === 'TimeoutError' ||
    /failed to fetch|networkerror|network request failed|fetch failed|load failed|timed out/i.test(String(error?.message || ''));
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function apiRequest(path, {
  token, method = 'GET', body, signal, timeoutMs = DEFAULT_TIMEOUT_MS,
} = {}) {
  if (!BASE) {
    throw new Error(
      'The API URL is not configured for this deployment. Set VITE_API_URL before building the production app.'
    );
  }

  const requestMethod = String(method || 'GET').toUpperCase();
  const retryable = requestMethod === 'GET' && !signal?.aborted;
  let attempt = 0;

  while (true) {
    const controller = new AbortController();
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, Math.max(1000, Number(timeoutMs) || DEFAULT_TIMEOUT_MS));
    const abortFromCaller = () => controller.abort(signal.reason);
    if (signal) {
      if (signal.aborted) controller.abort(signal.reason);
      else signal.addEventListener('abort', abortFromCaller, { once: true });
    }

    try {
      const response = await fetch(`${BASE}${path}`, {
        method: requestMethod,
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const serverMessage = payload?.error?.message || `Request failed (${response.status})`;
        const requestId = payload?.error?.requestId || response.headers.get('X-Request-Id') || null;
        const error = new Error(requestId ? `${serverMessage} (Request ID: ${requestId})` : serverMessage);
        error.status = response.status;
        error.code = payload?.error?.code;
        error.requestId = requestId;
        error.retryAfterMs = busyRetryDelay(response);
        if (error.code === 'TRIAL_EXPIRED' && typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('hysmart:trial-expired', { detail: { message: error.message } }));
        }
        throw error;
      }
      return payload.data ?? payload;
    } catch (error) {
      if (timedOut) {
        const timeoutError = new Error('The server is taking too long to respond. Check your connection and try again.');
        timeoutError.name = 'TimeoutError';
        timeoutError.cause = error;
        error = timeoutError;
      }
      const retryableStatus = [502, 503, 504].includes(error?.status);
      const retryableServiceState = error?.status === 503 &&
        ['SERVICE_BUSY', 'SERVICE_DRAINING'].includes(error?.code);
      const mayRetry = retryable && attempt < GET_RETRY_DELAYS_MS.length &&
        !signal?.aborted &&
        (isTransientNetworkError(error) || retryableStatus || retryableServiceState);

      if (mayRetry) {
        const fallbackDelay = GET_RETRY_DELAYS_MS[attempt];
        attempt += 1;
        await wait(error?.status === 503 ? error.retryAfterMs : fallbackDelay);
        continue;
      }
      throw error;
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', abortFromCaller);
    }
  }
}
