import { api } from './client.js';

/**
 * Class Attendance API Service
 */
export const attendanceApi = {
  // Batch record or update daily attendance
  async recordBatchAttendance(schoolId, dto) {
    return await api.post(`/schools/${schoolId}/attendance/batch`, dto);
  },

  // Get class attendance on a date
  async getClassAttendance(schoolId, classId, date, sectionId) {
    const query = new URLSearchParams({ classId, date });
    if (sectionId) query.set('sectionId', sectionId);
    return await api.get(`/schools/${schoolId}/attendance?${query.toString()}`);
  },

  // Get individual student attendance history
  async getStudentAttendance(schoolId, studentId, params = {}) {
    const query = new URLSearchParams();
    if (params.sessionId) query.set('sessionId', params.sessionId);
    if (params.termId) query.set('termId', params.termId);

    const queryString = query.toString();
    return await api.get(
      `/schools/${schoolId}/attendance/student/${studentId}${queryString ? `?${queryString}` : ''}`,
    );
  },

  // Get class-wide attendance summary report
  async getClassAttendanceSummary(schoolId, classId, params = {}) {
    const query = new URLSearchParams({ classId });
    if (params.sessionId) query.set('sessionId', params.sessionId);
    if (params.termId) query.set('termId', params.termId);

    return await api.get(`/schools/${schoolId}/attendance/reports/class-summary?${query.toString()}`);
  },
};
