import { api } from './client.js';

/**
 * Students, Enrollments & Parent Relationships API Service
 */
export const studentsApi = {
  // Student Profiles
  async getStudents(schoolId, params = {}) {
    const query = new URLSearchParams();
    if (params.page) query.set('page', params.page);
    if (params.limit) query.set('limit', params.limit);
    if (params.search) query.set('search', params.search);
    if (params.status) query.set('status', params.status);
    if (params.classId) query.set('classId', params.classId);

    const queryString = query.toString();
    return await api.get(`/schools/${schoolId}/students${queryString ? `?${queryString}` : ''}`);
  },

  async getStudentById(schoolId, id) {
    return await api.get(`/schools/${schoolId}/students/${id}`);
  },

  async createStudent(schoolId, dto) {
    return await api.post(`/schools/${schoolId}/students`, dto);
  },

  async updateStudent(schoolId, id, dto) {
    return await api.patch(`/schools/${schoolId}/students/${id}`, dto);
  },

  async updateStudentStatus(schoolId, id, status, reason = '') {
    return await api.patch(`/schools/${schoolId}/students/${id}/status`, { status, reason });
  },

  // Enrollments
  async enrollStudent(schoolId, studentId, dto) {
    return await api.post(`/schools/${schoolId}/students/${studentId}/enroll`, dto);
  },

  async getEnrollments(schoolId, filters = {}) {
    const query = new URLSearchParams();
    if (filters.sessionId) query.set('sessionId', filters.sessionId);
    if (filters.termId) query.set('termId', filters.termId);
    if (filters.classId) query.set('classId', filters.classId);
    if (filters.sectionId) query.set('sectionId', filters.sectionId);

    const queryString = query.toString();
    return await api.get(`/schools/${schoolId}/enrollments${queryString ? `?${queryString}` : ''}`);
  },

  async transferEnrollment(schoolId, enrollmentId, dto) {
    return await api.post(`/schools/${schoolId}/enrollments/${enrollmentId}/transfer`, dto);
  },

  // Parent Relationships
  async createParentLink(schoolId, studentId, dto) {
    return await api.post(`/schools/${schoolId}/students/${studentId}/parent-links`, dto);
  },

  async getPendingParentLinks(schoolId) {
    return await api.get(`/schools/${schoolId}/parent-links/pending`);
  },

  async verifyParentLink(schoolId, linkId) {
    return await api.post(`/schools/${schoolId}/parent-links/${linkId}/verify`);
  },

  async rejectParentLink(schoolId, linkId, reason) {
    return await api.post(`/schools/${schoolId}/parent-links/${linkId}/reject`, { reason });
  },

  async getVerifiedStudentsForParent(schoolId) {
    return await api.get(`/schools/${schoolId}/parents/me/students`);
  },

  async getStudentOwnProfile(schoolId) {
    return await api.get(`/schools/${schoolId}/students/me/profile`);
  },
};
