import { api } from './client.js';

/**
 * Academic Years & Terms API Service
 */
export const academicsApi = {
  async getAcademicYears(schoolId) {
    return await api.get(`/schools/${schoolId}/academic-years`);
  },

  async getAcademicYearById(schoolId, id) {
    return await api.get(`/schools/${schoolId}/academic-years/${id}`);
  },

  async createAcademicYear(schoolId, dto) {
    return await api.post(`/schools/${schoolId}/academic-years`, dto);
  },

  async updateAcademicYear(schoolId, id, dto) {
    return await api.patch(`/schools/${schoolId}/academic-years/${id}`, dto);
  },

  async setCurrentAcademicYear(schoolId, id) {
    return await api.post(`/schools/${schoolId}/academic-years/${id}/set-current`);
  },

  async closeAcademicYear(schoolId, id) {
    return await api.post(`/schools/${schoolId}/academic-years/${id}/close`);
  },

  async getTerms(schoolId, yearId) {
    return await api.get(`/schools/${schoolId}/academic-years/${yearId}/terms`);
  },

  async createTerm(schoolId, yearId, dto) {
    return await api.post(`/schools/${schoolId}/academic-years/${yearId}/terms`, dto);
  },

  async updateTerm(schoolId, termId, dto) {
    return await api.patch(`/schools/${schoolId}/terms/${termId}`, dto);
  },

  async closeTerm(schoolId, termId) {
    return await api.post(`/schools/${schoolId}/terms/${termId}/close`);
  },
};
