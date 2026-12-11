import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { teachersApi, attendanceApi, assessmentsApi } from '../api/index.js';
import { clearAccessToken, setActiveSchoolId } from '../api/client.js';

describe('Teaching & Learning API Suite (Phase 8)', () => {
  const schoolId = '11111111-2222-3333-4444-555555555555';
  let interceptedRequest = null;

  beforeEach(() => {
    clearAccessToken();
    setActiveSchoolId(schoolId);
    interceptedRequest = null;

    globalThis.fetch = async (url, options) => {
      interceptedRequest = {
        url: url.toString(),
        method: options.method || 'GET',
        headers: options.headers,
        body: options.body ? JSON.parse(options.body) : null,
      };

      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ success: true, url: url.toString() }),
      };
    };
  });

  // ==========================================================================
  // TEACHERS & ALLOCATIONS
  // ==========================================================================

  it('teachersApi.getTeachers requests school teachers list', async () => {
    await teachersApi.getTeachers(schoolId);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/teachers`));
    assert.equal(interceptedRequest.method, 'GET');
  });

  it('teachersApi.createTeacher sends teacher creation payload', async () => {
    const payload = {
      fullName: 'Boluwatife Adeyehun',
      email: 'bolu@apexacademy.edu',
      phone: '+2348012345678',
    };
    await teachersApi.createTeacher(schoolId, payload);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/teachers`));
    assert.equal(interceptedRequest.method, 'POST');
    assert.deepEqual(interceptedRequest.body, payload);
  });

  it('teachersApi.assignTeacher assigns subject and class to teacher for a session', async () => {
    const payload = {
      teacherMembershipId: 'teacher-mem-1',
      classId: 'class-jss1',
      subjectId: 'subject-math',
      sessionId: 'session-2026',
    };
    await teachersApi.assignTeacher(schoolId, payload);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/teachers/assignments`));
    assert.equal(interceptedRequest.method, 'POST');
    assert.deepEqual(interceptedRequest.body, payload);
  });

  it('teachersApi.getMyAssignments queries allocations scoped to caller', async () => {
    await teachersApi.getMyAssignments(schoolId);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/teachers/me/assignments`));
    assert.equal(interceptedRequest.method, 'GET');
  });

  it('teachersApi.getMyClassStudents queries active roster for assigned class', async () => {
    const classId = 'class-jss1';
    await teachersApi.getMyClassStudents(schoolId, classId);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/teachers/me/classes/${classId}/students`));
    assert.equal(interceptedRequest.method, 'GET');
  });

  it('teachersApi.assignClassMaster designates form teacher for class and session', async () => {
    const payload = {
      teacherMembershipId: 'teacher-mem-1',
      classId: 'class-jss1',
      sessionId: 'session-2026',
    };
    await teachersApi.assignClassMaster(schoolId, payload);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/teachers/class-masters`));
    assert.equal(interceptedRequest.method, 'POST');
    assert.deepEqual(interceptedRequest.body, payload);
  });

  // ==========================================================================
  // ATTENDANCE
  // ==========================================================================

  it('attendanceApi.recordBatchAttendance posts daily roll call records', async () => {
    const payload = {
      classId: 'class-jss1',
      date: '2026-11-07',
      records: [
        { enrollmentId: 'enr-1', status: 'PRESENT', remarks: 'On time' },
        { enrollmentId: 'enr-2', status: 'LATE', remarks: '15 mins late' },
      ],
    };
    await attendanceApi.recordBatchAttendance(schoolId, payload);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/attendance/batch`));
    assert.equal(interceptedRequest.method, 'POST');
    assert.deepEqual(interceptedRequest.body, payload);
    assert.equal(interceptedRequest.body.schoolId, undefined, 'schoolId must not exist on the body payload');
  });

  it('attendanceApi.getClassAttendance retrieves attendance on date', async () => {
    await attendanceApi.getClassAttendance(schoolId, 'class-jss1', '2026-11-07');
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/attendance?`));
    assert.ok(interceptedRequest.url.includes('classId=class-jss1'));
    assert.ok(interceptedRequest.url.includes('date=2026-11-07'));
    assert.equal(interceptedRequest.method, 'GET');
  });

  it('attendanceApi.getStudentAttendance fetches student attendance history', async () => {
    await attendanceApi.getStudentAttendance(schoolId, 'student-123', { sessionId: 'session-2026' });
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/attendance/student/student-123?`));
    assert.ok(interceptedRequest.url.includes('sessionId=session-2026'));
    assert.equal(interceptedRequest.method, 'GET');
  });

  it('attendanceApi.getClassAttendanceSummary retrieves aggregate class summary', async () => {
    await attendanceApi.getClassAttendanceSummary(schoolId, 'class-jss1');
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/attendance/reports/class-summary?`));
    assert.ok(interceptedRequest.url.includes('classId=class-jss1'));
    assert.equal(interceptedRequest.method, 'GET');
  });

  // ==========================================================================
  // ASSESSMENTS, GRADING & REPORT CARDS
  // ==========================================================================

  it('assessmentsApi.createAssessmentScheme creates scheme with components', async () => {
    const payload = {
      name: 'Standard Secondary 40/60',
      isDefault: true,
      components: [
        { name: 'Continuous Assessment 1', maxScore: 20 },
        { name: 'Continuous Assessment 2', maxScore: 20 },
        { name: 'Terminal Exam', maxScore: 60 },
      ],
    };
    await assessmentsApi.createAssessmentScheme(schoolId, payload);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/assessments/schemes`));
    assert.equal(interceptedRequest.method, 'POST');
    assert.deepEqual(interceptedRequest.body, payload);
  });

  it('assessmentsApi.recordBatchGrades posts batch scores for assessment component', async () => {
    const payload = {
      classId: 'class-jss1',
      subjectId: 'sub-math',
      componentId: 'comp-ca1',
      grades: [
        { enrollmentId: 'enr-1', score: 18.5, teacherRemarks: 'Excellent' },
        { enrollmentId: 'enr-2', score: 14.0, teacherRemarks: 'Satisfactory' },
      ],
    };
    await assessmentsApi.recordBatchGrades(schoolId, payload);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/assessments/grades/batch`));
    assert.equal(interceptedRequest.method, 'POST');
    assert.deepEqual(interceptedRequest.body, payload);
  });

  it('assessmentsApi.calculateResults triggers score aggregation and grading', async () => {
    const payload = {
      classId: 'class-jss1',
      subjectId: 'sub-math',
      sessionId: 'session-2026',
    };
    await assessmentsApi.calculateResults(schoolId, payload);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/assessments/results/calculate`));
    assert.equal(interceptedRequest.method, 'POST');
    assert.deepEqual(interceptedRequest.body, payload);
  });

  it('assessmentsApi.generateReportCards generates term draft report cards', async () => {
    const payload = {
      classId: 'class-jss1',
      sessionId: 'session-2026',
      termId: 'term-first',
    };
    await assessmentsApi.generateReportCards(schoolId, payload);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/assessments/report-cards/generate`));
    assert.equal(interceptedRequest.method, 'POST');
    assert.deepEqual(interceptedRequest.body, payload);
  });

  it('assessmentsApi.publishReportCards publishes report cards for class', async () => {
    const payload = { classId: 'class-jss1' };
    await assessmentsApi.publishReportCards(schoolId, payload);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/assessments/report-cards/publish`));
    assert.equal(interceptedRequest.method, 'POST');
    assert.deepEqual(interceptedRequest.body, payload);
  });

  it('assessmentsApi.recallReportCard dispatches recall with reason', async () => {
    const payload = { reason: 'Grade recalculation required for Mathematics' };
    await assessmentsApi.recallReportCard(schoolId, 'rc-999', payload);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/assessments/report-cards/rc-999/recall`));
    assert.equal(interceptedRequest.method, 'POST');
    assert.deepEqual(interceptedRequest.body, payload);
  });

  it('assessmentsApi.getStudentReportCard requests student official report card', async () => {
    await assessmentsApi.getStudentReportCard(schoolId, 'student-123', 'term-first');
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/assessments/report-cards/student/student-123?termId=term-first`));
    assert.equal(interceptedRequest.method, 'GET');
  });
});
