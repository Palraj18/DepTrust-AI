const DEFAULT_TIMEOUT_MS = Number(import.meta.env.VITE_API_TIMEOUT_MS) || 65000;

let runtimeApiOverride = null;
let accessTokenProvider = null;

export function setAccessTokenProvider(provider) {
  accessTokenProvider = provider;
}

export function isAllowedLoopbackBaseUrl(url) {
  if (!url) return true;
  try {
    const parsed = new URL(url);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      ['localhost', '127.0.0.1', '::1'].includes(parsed.hostname) &&
      !parsed.username &&
      !parsed.password
    );
  } catch {
    return false;
  }
}

export function setRuntimeApiBaseUrl(url) {
  const cleaned = (url || '').trim().replace(/\/+$/, '');
  if (!isAllowedLoopbackBaseUrl(cleaned)) {
    throw new Error('Only loopback URLs (localhost, 127.0.0.1) or proxy mode are permitted.');
  }
  runtimeApiOverride = cleaned === '' ? null : cleaned;
}

export function getApiBaseUrl() {
  if (runtimeApiOverride !== null) {
    return runtimeApiOverride;
  }
  const envUrl = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  return envUrl;
}

export function getDisplayBackendTarget() {
  const base = getApiBaseUrl();
  if (import.meta.env.PROD && !base) return 'Same-origin /api proxy';
  return base || `Vite Proxy -> ${import.meta.env.VITE_API_PROXY_TARGET || 'http://127.0.0.1:8000'}`;
}

export class ApiClientError extends Error {
  constructor(message, { code = 'unknown_error', status = 0, fields = null, retryAfter = null, details = null } = {}) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.status = status;
    this.fields = fields;
    this.retryAfter = retryAfter;
    this.details = details;
  }
}

function defaultStatusMessage(status, fallback) {
  switch (status) {
    case 401:
      return fallback || 'Please sign in again to continue.';
    case 400:
      return fallback || 'Invalid request format.';
    case 403:
      return fallback || 'Request rejected by the configured host or origin boundary.';
    case 404:
      return fallback || 'This report was not found in your account.';
    case 503:
      return fallback || 'The account or storage connection is temporarily unavailable.';
    case 408:
      return fallback || 'Backend timed out while reading the request body.';
    case 413:
      return fallback || 'Input exceeds the backend byte or dependency declaration limit.';
    case 415:
      return fallback || 'Compressed request bodies are not accepted.';
    case 422:
      return fallback || 'Manifest syntax or schema validation failed.';
    case 429:
      return fallback || 'Scan rate limit or active scan capacity reached. Wait before retrying.';
    case 500:
      return fallback || 'The backend encountered an internal error.';
    default:
      return fallback || `Unexpected HTTP status ${status}.`;
  }
}

export async function apiRequest(path, { method = 'GET', body, headers = {}, timeoutMs = DEFAULT_TIMEOUT_MS, responseType = 'json', signal } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const url = `${getApiBaseUrl()}${path}`;

  try {
    if (!isAllowedLoopbackBaseUrl(getApiBaseUrl()) || !path.startsWith('/api/v1/')) {
      throw new ApiClientError('The scanner connection is not permitted.', { code: 'invalid_api_target' });
    }
    const token = accessTokenProvider && path !== '/api/v1/health' ? await accessTokenProvider() : null;
    if (accessTokenProvider && !token && /^\/api\/v1\/(scans|project|jobs|admin|operations\/(access|health)|account|dashboard|ml\/(predict|explain|candidate))/.test(path)) {
      throw new ApiClientError('Your session is still being verified or has changed. Wait for sign-in to finish, then retry.', { code: 'auth_not_ready' });
    }
    const response = await fetch(url, {
      method,
      body,
      headers: { ...headers, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      signal: signal ? AbortSignal.any([signal, controller.signal]) : controller.signal,
      credentials: 'omit',
    });

    const requestId = response.headers.get('x-request-id');
    const retryAfterRaw = response.headers.get('retry-after');
    const retryAfter = retryAfterRaw ? Number(retryAfterRaw) : null;

    if (!response.ok) {
      if (response.status === 401) window.dispatchEvent(new CustomEvent('deptrust:unauthorized', { detail: { token } }));
      let parsedError = null;
      try {
        const text = await response.text();
        parsedError = text ? JSON.parse(text) : null;
      } catch {
        parsedError = null;
      }
      const errObj = parsedError?.error;
      throw new ApiClientError(defaultStatusMessage(response.status, errObj?.message), {
        code: errObj?.code || `http_${response.status}`,
        status: response.status,
        fields: Array.isArray(errObj?.fields) ? errObj.fields : null,
        retryAfter: Number.isFinite(retryAfter) ? retryAfter : null,
        details: { requestId },
      });
    }

    if (responseType === 'stream') return { data: response.body, requestId };
    if (responseType === 'text') {
      const text = await response.text();
      return { data: text, requestId };
    }

    let data;
    try {
      data = await response.json();
    } catch {
      throw new ApiClientError('Backend returned an unexpected non-JSON response format.', {
        code: 'invalid_response_format',
        status: response.status,
        details: { requestId },
      });
    }

    if (data === null || typeof data !== 'object') {
      throw new ApiClientError('Backend returned an empty or malformed payload.', {
        code: 'unexpected_response_shape',
        status: response.status,
        details: { requestId },
      });
    }

    return { data, requestId };
  } catch (err) {
    if (err instanceof ApiClientError) {
      throw err;
    }
    if (err?.name === 'AbortError') {
      throw new ApiClientError(
        `Request timed out after ${Math.round(timeoutMs / 1000)}s waiting for the scanner backend.`,
        { code: 'request_timeout', status: 408 }
      );
    }
    throw new ApiClientError(
      'Unable to reach the DepTrust AI backend. Check the connection and try again.',
      { code: 'backend_unavailable', status: 0 }
    );
  } finally {
    clearTimeout(timer);
  }
}
