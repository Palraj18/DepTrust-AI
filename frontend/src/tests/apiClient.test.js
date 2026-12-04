import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  ApiClientError,
  apiRequest,
  isAllowedLoopbackBaseUrl,
  setRuntimeApiBaseUrl,
  setAccessTokenProvider,
} from '@/api/client';

describe('API Client', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setRuntimeApiBaseUrl('');
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    setAccessTokenProvider(null);
    vi.restoreAllMocks();
  });

  it('permits loopback URLs and rejects external remote URLs', () => {
    expect(isAllowedLoopbackBaseUrl('')).toBe(true);
    expect(isAllowedLoopbackBaseUrl('http://127.0.0.1:8000')).toBe(true);
    expect(isAllowedLoopbackBaseUrl('http://localhost:8000')).toBe(true);
    expect(isAllowedLoopbackBaseUrl('https://evil.example.com')).toBe(false);
    expect(() => setRuntimeApiBaseUrl('https://evil.example.com')).toThrow();
  });

  it('normalizes 429 rate limit responses with Retry-After', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      headers: new Headers({ 'retry-after': '60', 'x-request-id': 'req-123' }),
      text: async () => JSON.stringify({ error: { code: 'rate_limited', message: 'Slow down.' } }),
    });

    await expect(apiRequest('/api/v1/scans/packages', { method: 'POST' })).rejects.toMatchObject({
      name: 'ApiClientError',
      code: 'rate_limited',
      status: 429,
      retryAfter: 60,
    });
  });

  it('normalizes network failures as backend_unavailable', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));

    try {
      await apiRequest('/api/v1/health');
      expect.unreachable('Should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiClientError);
      expect(err.code).toBe('backend_unavailable');
      expect(err.status).toBe(0);
    }
  });

  it('rejects non-JSON responses on JSON endpoints', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers(),
      json: async () => {
        throw new SyntaxError('Unexpected token');
      },
    });

    await expect(apiRequest('/api/v1/health')).rejects.toMatchObject({
      code: 'invalid_response_format',
    });
  });
});


it('blocks a private request without a verified session before any network request', async () => {
  const fetch = vi.spyOn(globalThis, 'fetch');setAccessTokenProvider(async () => null);
  try { await expect(apiRequest('/api/v1/project/files', { method: 'POST' })).rejects.toMatchObject({ code: 'auth_not_ready' }); expect(fetch).not.toHaveBeenCalled(); }
  finally { setAccessTokenProvider(null);fetch.mockRestore(); }
});
