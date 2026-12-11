import { api } from './client.js';

/**
 * Schools Management API Service
 */
export const schoolsApi = {
  /**
   * Onboard a new school with initial administrator.
   * Gated if public school onboarding is disabled without email delivery.
   */
  async onboardSchool(dto) {
    return await api.post('/schools/onboard', dto, { skipAuth: true });
  },

  /**
   * Retrieves verified profile of target school within active tenant context.
   */
  async getSchoolProfile(schoolId) {
    return await api.get(`/schools/${schoolId}`);
  },
};
