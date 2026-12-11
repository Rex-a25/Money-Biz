import { api } from './client.js';

/**
 * Teachers, Allocations & Assignments API Service
 */
export const teachersApi = {
  // Profiles
  async getTeachers(schoolId) {
    return await api.get(`/schools/${schoolId}/teachers`);
  },

  async getTeacherById(schoolId, id) {
    return await api.get(`/schools/${schoolId}/teachers/${id}`);
  },

  async createTeacher(schoolId, dto) {
    return await api.post(`/schools/${schoolId}/teachers`, dto);
  },

  // Self-scoped allocations for the authenticated teacher
  async getMyAssignments(schoolId) {
    return await api.get(`/schools/${schoolId}/teachers/me/assignments`);
  },

  async getMyClassStudents(schoolId, classId) {
    return await api.get(`/schools/${schoolId}/teachers/me/classes/${classId}/students`);
  },

  // Teacher-to-class/subject assignments
  async getAssignments(schoolId, filters = {}) {
    const query = new URLSearchParams();
    if (filters.teacherMembershipId) query.set('teacherMembershipId', filters.teacherMembershipId);
    if (filters.classId) query.set('classId', filters.classId);
    if (filters.subjectId) query.set('subjectId', filters.subjectId);
    if (filters.sessionId) query.set('sessionId', filters.sessionId);

    const queryString = query.toString();
    return await api.get(`/schools/${schoolId}/teachers/assignments${queryString ? `?${queryString}` : ''}`);
  },

  async assignTeacher(schoolId, dto) {
    return await api.post(`/schools/${schoolId}/teachers/assignments`, dto);
  },

  async deleteAssignment(schoolId, id) {
    return await api.delete(`/schools/${schoolId}/teachers/assignments/${id}`);
  },

  // Class master assignments
  async getClassMasterAssignments(schoolId, sessionId) {
    const query = sessionId ? `?sessionId=${sessionId}` : '';
    return await api.get(`/schools/${schoolId}/teachers/class-masters${query}`);
  },

  async assignClassMaster(schoolId, dto) {
    return await api.post(`/schools/${schoolId}/teachers/class-masters`, dto);
  },

  async deleteClassMasterAssignment(schoolId, id) {
    return await api.delete(`/schools/${schoolId}/teachers/class-masters/${id}`);
  },
};
