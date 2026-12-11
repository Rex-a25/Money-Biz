import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { studentsApi } from '../api/index.js';
import { clearAccessToken, setActiveSchoolId } from '../api/client.js';

describe('Students & Admissions API Suite (Phase 7)', () => {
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

  it('studentsApi.getStudents formats search, class, and pagination parameters', async () => {
    await studentsApi.getStudents(schoolId, {
      search: 'Amara',
      classId: 'class-1',
      status: 'ACTIVE',
      page: 2,
      limit: 15,
    });
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/students?`));
    assert.ok(interceptedRequest.url.includes('search=Amara'));
    assert.ok(interceptedRequest.url.includes('classId=class-1'));
    assert.ok(interceptedRequest.url.includes('status=ACTIVE'));
    assert.ok(interceptedRequest.url.includes('page=2'));
    assert.ok(interceptedRequest.url.includes('limit=15'));
    assert.equal(interceptedRequest.method, 'GET');
  });

  it('studentsApi.createStudent sends full admission payload with initial enrollment', async () => {
    const payload = {
      admissionNumber: 'STU-2026-001',
      firstName: 'Amara',
      lastName: 'Okonkwo',
      gender: 'FEMALE',
      dateOfBirth: '2015-04-12',
      address: '15 Victoria Island, Lagos',
      sessionId: 'session-2026',
      termId: 'term-1',
      classId: 'class-pri-1',
      sectionId: 'section-gold',
      previousSchool: 'Sunrise Nursery',
    };
    await studentsApi.createStudent(schoolId, payload);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/students`));
    assert.equal(interceptedRequest.method, 'POST');
    assert.deepEqual(interceptedRequest.body, payload);
  });

  it('studentsApi.updateStudentStatus sends PATCH with status change and reason', async () => {
    const studentId = 'stu-999';
    await studentsApi.updateStudentStatus(schoolId, studentId, 'WITHDRAWN', 'Relocation to another state');
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/students/${studentId}/status`));
    assert.equal(interceptedRequest.method, 'PATCH');
    assert.deepEqual(interceptedRequest.body, { status: 'WITHDRAWN', reason: 'Relocation to another state' });
  });

  it('studentsApi.transferEnrollment dispatches transfer endpoint with destination placement', async () => {
    const enrollmentId = 'enr-999';
    const payload = {
      toClassId: 'class-pri-2',
      toSectionId: 'section-silver',
      reason: 'Mid-term academic advancement',
    };
    await studentsApi.transferEnrollment(schoolId, enrollmentId, payload);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/enrollments/${enrollmentId}/transfer`));
    assert.equal(interceptedRequest.method, 'POST');
    assert.deepEqual(interceptedRequest.body, payload);
  });

  it('studentsApi.createParentLink posts parent link creation for student', async () => {
    const studentId = 'stu-001';
    const payload = {
      parentUserId: 'user-p1',
      relationship: 'MOTHER',
    };
    await studentsApi.createParentLink(schoolId, studentId, payload);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/students/${studentId}/parent-links`));
    assert.equal(interceptedRequest.method, 'POST');
    assert.deepEqual(interceptedRequest.body, payload);
  });

  it('studentsApi.verifyParentLink sends POST to verify pending link', async () => {
    const linkId = 'link-555';
    await studentsApi.verifyParentLink(schoolId, linkId);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/parent-links/${linkId}/verify`));
    assert.equal(interceptedRequest.method, 'POST');
  });

  it('studentsApi.rejectParentLink sends POST with rejection reason', async () => {
    const linkId = 'link-555';
    await studentsApi.rejectParentLink(schoolId, linkId, 'Unverified identification');
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/parent-links/${linkId}/reject`));
    assert.equal(interceptedRequest.method, 'POST');
    assert.deepEqual(interceptedRequest.body, { reason: 'Unverified identification' });
  });

  it('studentsApi.getVerifiedStudentsForParent fetches restricted parent-scoped children', async () => {
    await studentsApi.getVerifiedStudentsForParent(schoolId);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/parents/me/students`));
    assert.equal(interceptedRequest.method, 'GET');
  });

  it('studentsApi.getStudentOwnProfile requests self-scoped student record', async () => {
    await studentsApi.getStudentOwnProfile(schoolId);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/students/me/profile`));
    assert.equal(interceptedRequest.method, 'GET');
  });
});
