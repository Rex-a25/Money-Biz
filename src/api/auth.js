import { api, setAccessToken, clearAccessToken, executeCoordinatedRefresh } from './client.js';

/**
 * Authentication API Service
 * Handles user login, multi-device session management, token refresh, and email verification.
 */
export const authApi = {
  /**
   * Authenticate user with email and password.
   * Stores the returned access token in memory.
   * Refresh token is delivered and managed by the browser via HTTP-only cookie.
   */
  async login({ email, password }) {
    const data = await api.post('/auth/login', { email, password }, { skipAuth: true });
    if (data?.accessToken) {
      setAccessToken(data.accessToken);
    }
    return data;
  },

  /**
   * Refreshes the access token using the HTTP-only refresh token cookie.
   * Coordinated across open browser tabs.
   */
  async refresh() {
    return await executeCoordinatedRefresh();
  },

  /**
   * Terminate current device session.
   * Clears server session record, backend refresh cookie, and memory access token.
   */
  async logout() {
    try {
      await api.post('/auth/logout');
    } finally {
      clearAccessToken();
    }
  },

  /**
   * Terminate all device sessions for the authenticated user.
   */
  async logoutAll() {
    try {
      await api.post('/auth/logout-all');
    } finally {
      clearAccessToken();
    }
  },

  /**
   * Retrieves the authenticated user's verified identity profile and school memberships.
   */
  async getMe() {
    return await api.get('/auth/me');
  },

  /**
   * Verifies account email address using a one-time verification token.
   */
  async verifyEmail(token) {
    return await api.post('/auth/verify-email', { token }, { skipAuth: true });
  },

  /**
   * Resends verification email to specified address.
   */
  async resendVerification(email) {
    return await api.post('/auth/resend-verification', { email }, { skipAuth: true });
  },

  /**
   * Register a new school (gated if public registration is disabled on backend).
   */
  async registerSchool(dto) {
    const data = await api.post('/auth/register-school', dto, { skipAuth: true });
    if (data?.accessToken) {
      setAccessToken(data.accessToken);
    }
    return data;
  },
};
