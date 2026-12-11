import { api } from './client.js';

/**
 * Classes, Sections & Subjects API Service
 */
export const classesApi = {
  // Classes
  async getClasses(schoolId, includeInactive = false) {
    return await api.get(`/schools/${schoolId}/classes?includeInactive=${includeInactive}`);
  },

  async getClassById(schoolId, id) {
    return await api.get(`/schools/${schoolId}/classes/${id}`);
  },

  async createClass(schoolId, dto) {
    return await api.post(`/schools/${schoolId}/classes`, dto);
  },

  async updateClass(schoolId, id, dto) {
    return await api.patch(`/schools/${schoolId}/classes/${id}`, dto);
  },

  async archiveClass(schoolId, id) {
    return await api.patch(`/schools/${schoolId}/classes/${id}/archive`);
  },

  // Sections
  async getSections(schoolId, classId, includeInactive = false) {
    return await api.get(`/schools/${schoolId}/classes/${classId}/sections?includeInactive=${includeInactive}`);
  },

  async createSection(schoolId, classId, dto) {
    return await api.post(`/schools/${schoolId}/classes/${classId}/sections`, dto);
  },

  async updateSection(schoolId, id, dto) {
    return await api.patch(`/schools/${schoolId}/sections/${id}`, dto);
  },

  async archiveSection(schoolId, id) {
    return await api.patch(`/schools/${schoolId}/sections/${id}/archive`);
  },

  // Subjects
  async getSubjects(schoolId, includeInactive = false) {
    return await api.get(`/schools/${schoolId}/subjects?includeInactive=${includeInactive}`);
  },

  async createSubject(schoolId, dto) {
    return await api.post(`/schools/${schoolId}/subjects`, dto);
  },

  async updateSubject(schoolId, id, dto) {
    return await api.patch(`/schools/${schoolId}/subjects/${id}`, dto);
  },

  async archiveSubject(schoolId, id) {
    return await api.patch(`/schools/${schoolId}/subjects/${id}/archive`);
  },
};
