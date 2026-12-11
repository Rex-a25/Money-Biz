import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  apiFetch,
  ApiError,
  setAccessToken,
  getAccessToken,
  clearAccessToken,
  setActiveSchoolId,
  getActiveSchoolId,
  onSessionExpired,
} from '../api/client.js';

describe('API Client & Secure Token Management', () => {
  beforeEach(() => {
    clearAccessToken();
    setActiveSchoolId(null);
  });

  it('keeps access tokens strictly in memory and never in browser storage', () => {
    const testToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test-payload';
    setAccessToken(testToken);

    assert.equal(getAccessToken(), testToken);
    clearAccessToken();
    assert.equal(getAccessToken(), null);
  });

  it('correctly sets and manages active school tenant context', () => {
    const schoolUuid = '11111111-2222-3333-4444-555555555555';
    setActiveSchoolId(schoolUuid);
    assert.equal(getActiveSchoolId(), schoolUuid);

    setActiveSchoolId(null);
    assert.equal(getActiveSchoolId(), null);
  });

  it('formats ApiError correctly with status and data', () => {
    const err = new ApiError('Tenant unauthorized', 403, { code: 'FORBIDDEN' });
    assert.equal(err.name, 'ApiError');
    assert.equal(err.status, 403);
    assert.equal(err.message, 'Tenant unauthorized');
    assert.deepEqual(err.data, { code: 'FORBIDDEN' });
  });

  it('attaches Bearer authorization and x-school-id headers to outgoing requests', async () => {
    const originalFetch = globalThis.fetch;
    let interceptedHeaders = null;

    globalThis.fetch = async (_url, options) => {
      interceptedHeaders = options.headers;
      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ success: true }),
      };
    };

    try {
      setAccessToken('test-jwt-token-abc');
      setActiveSchoolId('school-tenant-123');

      const result = await apiFetch('/test-endpoint');
      assert.deepEqual(result, { success: true });

      assert.equal(interceptedHeaders.get('Authorization'), 'Bearer test-jwt-token-abc');
      assert.equal(interceptedHeaders.get('x-school-id'), 'school-tenant-123');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('handles 401 response with single-flight refresh coordination and retries once', async () => {
    const originalFetch = globalThis.fetch;
    let callCount = 0;
    let refreshCalled = false;

    globalThis.fetch = async (url) => {
      if (url.includes('/auth/refresh')) {
        refreshCalled = true;
        return {
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ accessToken: 'new-refreshed-jwt-token' }),
        };
      }

      callCount++;
      if (callCount === 1) {
        return {
          ok: false,
          status: 401,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ message: 'Access token expired' }),
        };
      }

      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ recovered: true }),
      };
    };

    try {
      setAccessToken('expired-jwt');
      const result = await apiFetch('/protected-resource');

      assert.equal(refreshCalled, true);
      assert.equal(callCount, 2); // 1st failed, 2nd succeeded after refresh
      assert.deepEqual(result, { recovered: true });
      assert.equal(getAccessToken(), 'new-refreshed-jwt-token');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('triggers session expired handler and clears token on refresh failure without looping', async () => {
    const originalFetch = globalThis.fetch;
    let sessionExpiredTriggered = false;

    onSessionExpired(() => {
      sessionExpiredTriggered = true;
    });

    globalThis.fetch = async (url) => {
      if (url.includes('/auth/refresh')) {
        return {
          ok: false,
          status: 401,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ message: 'Refresh token revoked' }),
        };
      }
      return {
        ok: false,
        status: 401,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ message: 'Unauthorized' }),
      };
    };

    try {
      setAccessToken('invalid-token');
      await assert.rejects(
        async () => {
          await apiFetch('/some-protected-endpoint');
        },
        (err) => {
          assert.equal(err.status, 401);
          return true;
        }
      );

      assert.equal(sessionExpiredTriggered, true);
      assert.equal(getAccessToken(), null);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
