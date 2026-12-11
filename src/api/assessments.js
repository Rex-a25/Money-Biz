import { api } from './client.js';

/**
 * Assessments, Grade Scales, Calculations & Report Cards API Service
 */
export const assessmentsApi = {
  // Assessment Schemes
  async getAssessmentSchemes(schoolId) {
    return await api.get(`/schools/${schoolId}/assessments/schemes`);
  },

  async createAssessmentScheme(schoolId, dto) {
    return await api.post(`/schools/${schoolId}/assessments/schemes`, dto);
  },

  async linkClassSubjectScheme(schoolId, dto) {
    return await api.post(`/schools/${schoolId}/assessments/schemes/link-class-subject`, dto);
  },

  // Grade Scales
  async getGradeScales(schoolId) {
    return await api.get(`/schools/${schoolId}/assessments/grade-scales`);
  },

  async createGradeScale(schoolId, dto) {
    return await api.post(`/schools/${schoolId}/assessments/grade-scales`, dto);
  },

  // Score Recording & Retrieval
  async recordBatchGrades(schoolId, dto) {
    return await api.post(`/schools/${schoolId}/assessments/grades/batch`, dto);
  },

  async getGrades(schoolId, params = {}) {
    const query = new URLSearchParams();
    if (params.classId) query.set('classId', params.classId);
    if (params.subjectId) query.set('subjectId', params.subjectId);
    if (params.componentId) query.set('componentId', params.componentId);

    return await api.get(`/schools/${schoolId}/assessments/grades?${query.toString()}`);
  },

  // Result Calculation
  async calculateResults(schoolId, dto) {
    return await api.post(`/schools/${schoolId}/assessments/results/calculate`, dto);
  },

  // Term Report Cards
  async generateReportCards(schoolId, dto) {
    return await api.post(`/schools/${schoolId}/assessments/report-cards/generate`, dto);
  },

  async updateReportCardRemarks(schoolId, id, dto) {
    return await api.patch(`/schools/${schoolId}/assessments/report-cards/${id}/remarks`, dto);
  },

  async publishReportCards(schoolId, dto) {
    return await api.post(`/schools/${schoolId}/assessments/report-cards/publish`, dto);
  },

  async recallReportCard(schoolId, id, dto) {
    return await api.post(`/schools/${schoolId}/assessments/report-cards/${id}/recall`, dto);
  },

  async getStudentReportCard(schoolId, studentId, termId) {
    const query = termId ? `?termId=${termId}` : '';
    return await api.get(`/schools/${schoolId}/assessments/report-cards/student/${studentId}${query}`);
  },
};
