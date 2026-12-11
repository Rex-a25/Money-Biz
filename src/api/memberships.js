import { api } from './client.js';

/**
 * School Memberships & Invitations API Service
 */
export const membershipsApi = {
  /**
   * Retrieves all verified staff and user memberships for a school.
   * Requires SCHOOL_ADMIN role and STAFF_READ permission.
   */
  async getSchoolMemberships(schoolId) {
    return await api.get(`/schools/${schoolId}/memberships`);
  },

  /**
   * Invites new instructional staff (TEACHER) to a school.
   */
  async inviteStaff(schoolId, dto) {
    return await api.post(`/schools/${schoolId}/memberships/invite-staff`, dto);
  },

  /**
   * Invites parent/guardian linked to a student.
   */
  async inviteParent(schoolId, dto) {
    return await api.post(`/schools/${schoolId}/memberships/invite-parent`, dto);
  },

  /**
   * Accepts invitation token to establish membership.
   */
  async acceptInvitation(token) {
    return await api.post('/memberships/accept-invitation', { token });
  },

  /**
   * Suspends a membership.
   */
  async suspendMembership(schoolId, membershipId, reason = '') {
    return await api.patch(`/schools/${schoolId}/memberships/${membershipId}/suspend`, { reason });
  },

  /**
   * Reactivates a suspended membership.
   */
  async reactivateMembership(schoolId, membershipId) {
    return await api.patch(`/schools/${schoolId}/memberships/${membershipId}/reactivate`);
  },

  /**
   * Deactivates a membership permanently.
   */
  async deactivateMembership(schoolId, membershipId, reason = '') {
    return await api.patch(`/schools/${schoolId}/memberships/${membershipId}/deactivate`, { reason });
  },

  /**
   * Updates a member's role within the school.
   */
  async updateMembershipRole(schoolId, membershipId, role) {
    return await api.patch(`/schools/${schoolId}/memberships/${membershipId}/role`, { role });
  },
};
