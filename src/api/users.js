import { api } from './client.js';

/**
 * User Profile & Personal Preferences API Service
 */
export const usersApi = {
  /**
   * Retrieves the current authenticated user's SafeUser profile.
   */
  async getMyProfile() {
    return await api.get('/users/me');
  },

  /**
   * Updates the user's global appearance preference (LIGHT or DARK).
   */
  async updateTheme(theme) {
    if (theme !== 'LIGHT' && theme !== 'DARK') {
      throw new Error("Theme preference must be 'LIGHT' or 'DARK'");
    }
    return await api.patch('/users/me/theme', { theme });
  },
};
