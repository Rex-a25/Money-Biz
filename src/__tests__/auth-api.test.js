import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { authApi } from '../api/auth.js';
import { getAccessToken, clearAccessToken } from '../api/client.js';

describe('Authentication API Suite', () => {
  it('login stores access token in memory', async () => {
    const originalFetch = globalThis.fetch;
    clearAccessToken();

    globalThis.fetch = async (url, options) => {
      assert.ok(url.endsWith('/auth/login'));
      const parsedBody = JSON.parse(options.body);
      assert.equal(parsedBody.email, 'admin@apexacademy.edu');
      assert.equal(parsedBody.password, 'SecurePass1234!');

      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          accessToken: 'login-access-token-xyz',
          user: { id: 'u-1', email: 'admin@apexacademy.edu', fullName: 'Principal Admin' },
        }),
      };
    };

    try {
      const result = await authApi.login({
        email: 'admin@apexacademy.edu',
        password: 'SecurePass1234!',
      });

      assert.equal(result.accessToken, 'login-access-token-xyz');
      assert.equal(getAccessToken(), 'login-access-token-xyz');
    } finally {
      globalThis.fetch = originalFetch;
      clearAccessToken();
    }
  });

  it('logout terminates session and clears in-memory access token', async () => {
    const originalFetch = globalThis.fetch;
    let logoutCalled = false;

    globalThis.fetch = async (url) => {
      if (url.endsWith('/auth/logout')) {
        logoutCalled = true;
        return {
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ message: 'Logged out successfully' }),
        };
      }
      return { ok: false, status: 404 };
    };

    try {
      await authApi.logout();
      assert.equal(logoutCalled, true);
      assert.equal(getAccessToken(), null);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('logoutAll terminates all sessions and clears token', async () => {
    const originalFetch = globalThis.fetch;
    let logoutAllCalled = false;

    globalThis.fetch = async (url) => {
      if (url.endsWith('/auth/logout-all')) {
        logoutAllCalled = true;
        return {
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ message: 'All sessions terminated successfully' }),
        };
      }
      return { ok: false, status: 404 };
    };

    try {
      await authApi.logoutAll();
      assert.equal(logoutAllCalled, true);
      assert.equal(getAccessToken(), null);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('getMe retrieves authenticated user profile and memberships', async () => {
    const originalFetch = globalThis.fetch;

    globalThis.fetch = async (url) => {
      if (url.endsWith('/auth/me')) {
        return {
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({
            user: {
              id: 'user-uuid-1',
              email: 'admin@apexacademy.edu',
              fullName: 'Dr. Adebayo',
              isPlatformAdmin: false,
              themePreference: 'DARK',
            },
            memberships: [
              {
                schoolId: 'school-uuid-1',
                schoolName: 'Apex Academy Lagos',
                role: 'SCHOOL_ADMIN',
                status: 'ACTIVE',
              },
            ],
          }),
        };
      }
      return { ok: false, status: 404 };
    };

    try {
      const data = await authApi.getMe();
      assert.equal(data.user.email, 'admin@apexacademy.edu');
      assert.equal(data.user.themePreference, 'DARK');
      assert.equal(data.memberships.length, 1);
      assert.equal(data.memberships[0].role, 'SCHOOL_ADMIN');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('verifyEmail and resendVerification dispatch to correct endpoints', async () => {
    const originalFetch = globalThis.fetch;
    let verifyHit = false;
    let resendHit = false;

    globalThis.fetch = async (url, options) => {
      if (url.endsWith('/auth/verify-email')) {
        verifyHit = true;
        const b = JSON.parse(options.body);
        assert.equal(b.token, 'valid-token-123');
        return {
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ message: 'Email verified' }),
        };
      }
      if (url.endsWith('/auth/resend-verification')) {
        resendHit = true;
        const b = JSON.parse(options.body);
        assert.equal(b.email, 'test@school.edu');
        return {
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ message: 'Verification link sent' }),
        };
      }
      return { ok: false, status: 404 };
    };

    try {
      await authApi.verifyEmail('valid-token-123');
      assert.equal(verifyHit, true);

      await authApi.resendVerification('test@school.edu');
      assert.equal(resendHit, true);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
