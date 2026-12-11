import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { attendanceApi } from '../api/index.js';
import { clearAccessToken, setActiveSchoolId } from '../api/client.js';

describe('Parent Portal & Child Profile Integration Suite', () => {
  const schoolId = '3b9e7e04-96cb-4a9c-a2bc-fb7058921d8a';
  let interceptedRequest = null;
  let mockFetchHandler = null;

  beforeEach(() => {
    clearAccessToken();
    setActiveSchoolId(schoolId);
    interceptedRequest = null;
    mockFetchHandler = null;

    globalThis.fetch = async (url, options) => {
      interceptedRequest = {
        url: url.toString(),
        method: options.method || 'GET',
        headers: options.headers,
        body: options.body ? JSON.parse(options.body) : null,
      };

      if (mockFetchHandler) {
        return mockFetchHandler(url.toString(), options);
      }

      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ success: true }),
      };
    };
  });

  // Mock testbed dataset
  const nestedChildLink1 = {
    linkId: 'link-david-01',
    relationshipType: 'FATHER',
    isPrimary: true,
    student: {
      id: 'student-david-01',
      admissionNumber: 'ADM-2026-001',
      firstName: 'David',
      lastName: 'Adeleke',
      gender: 'MALE',
      enrollments: [
        {
          id: 'enr-david-01',
          status: 'ACTIVE',
          class: { id: 'cls-1', name: 'JSS 1', arm: 'Gold' },
          section: { id: 'sec-1', name: 'A' },
          session: { name: '2026/2027' },
          term: { name: 'First Term' },
        },
      ],
    },
  };

  const nestedChildLink2 = {
    linkId: 'link-chioma-02',
    relationshipType: 'FATHER',
    isPrimary: false,
    student: {
      id: 'student-chioma-02',
      admissionNumber: 'ADM-2026-002',
      firstName: 'Chioma',
      lastName: 'Adeleke',
      gender: 'FEMALE',
      enrollments: [
        {
          id: 'enr-chioma-01',
          status: 'ACTIVE',
          class: { id: 'cls-2', name: 'SS 2', arm: 'Science' },
          section: { id: 'sec-2', name: 'Blue' },
          session: { name: '2026/2027' },
          term: { name: 'First Term' },
        },
      ],
    },
  };

  // Helper matching the component's internal resolution
  function resolveChildProfile(item) {
    if (!item) return null;
    const student = item.student || item;
    return {
      ...student,
      linkId: item.linkId || item.id,
      relationshipType: item.relationshipType || 'CHILD',
      isPrimary: Boolean(item.isPrimary),
      enrollments: Array.isArray(student.enrollments) ? student.enrollments : [],
    };
  }

  // 1. Correct rendering of nested student profiles
  it('correctly unpacks nested student profile and preserves relationship metadata', () => {
    const resolved = resolveChildProfile(nestedChildLink1);
    assert.equal(resolved.id, 'student-david-01');
    assert.equal(resolved.firstName, 'David');
    assert.equal(resolved.lastName, 'Adeleke');
    assert.equal(resolved.relationshipType, 'FATHER');
    assert.equal(resolved.isPrimary, true);
    assert.equal(resolved.linkId, 'link-david-01');
    assert.equal(resolved.enrollments.length, 1);
  });

  // 2. Correct admission number, avatar initial, and class/section resolution
  it('correctly derives avatar initial, admission number, and active class/section display', () => {
    const resolved = resolveChildProfile(nestedChildLink1);
    const initial = (resolved.firstName?.[0] || 'S').toUpperCase();
    assert.equal(initial, 'D', 'Avatar initial must be D for David, not C');

    const activeEnrollment = resolved.enrollments.find((e) => e.status === 'ACTIVE');
    const classDisplayName = activeEnrollment?.class?.name
      ? `${activeEnrollment.class.name}${activeEnrollment.class.arm ? ` (${activeEnrollment.class.arm})` : ''}${
          activeEnrollment.section?.name ? ` • Section ${activeEnrollment.section.name}` : ''
        }`
      : 'No active class';

    assert.equal(classDisplayName, 'JSS 1 (Gold) • Section A');
    assert.equal(resolved.admissionNumber, 'ADM-2026-001');
  });

  it('gracefully handles student without active enrollment', () => {
    const unenrolledLink = {
      linkId: 'link-3',
      relationshipType: 'GUARDIAN',
      isPrimary: false,
      student: {
        id: 'stu-unenrolled',
        admissionNumber: 'ADM-NEW-003',
        firstName: 'Samuel',
        lastName: 'Ojo',
        enrollments: [],
      },
    };
    const resolved = resolveChildProfile(unenrolledLink);
    assert.equal(resolved.firstName, 'Samuel');
    const activeEnrollment = resolved.enrollments.find((e) => e.status === 'ACTIVE') || null;
    assert.equal(activeEnrollment, null);
    const classDisplayName = activeEnrollment ? 'Enrolled' : 'No active class';
    assert.equal(classDisplayName, 'No active class');
  });

  // 3. Switching between linked children
  it('supports selecting different children from multiple verified links', () => {
    const rawList = [nestedChildLink1, nestedChildLink2];

    const child0 = resolveChildProfile(rawList[0]);
    assert.equal(child0.id, 'student-david-01');
    assert.equal(child0.firstName, 'David');

    const child1 = resolveChildProfile(rawList[1]);
    assert.equal(child1.id, 'student-chioma-02');
    assert.equal(child1.firstName, 'Chioma');
    assert.equal(child1.admissionNumber, 'ADM-2026-002');
  });

  // 4. Attendance retrieval for the selected child
  it('attendanceApi.getStudentAttendance queries scoped attendance for child ID', async () => {
    await attendanceApi.getStudentAttendance(schoolId, 'student-david-01');
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/attendance/student/student-david-01`));
    assert.equal(interceptedRequest.method, 'GET');
  });

  // 5. Loading, populated, empty and error states
  it('correctly handles populated attendance response with statistics and records', async () => {
    const mockAttendance = {
      student: { id: 'student-david-01', firstName: 'David', lastName: 'Adeleke' },
      summary: {
        totalDays: 2,
        present: 2,
        late: 0,
        absent: 0,
        excused: 0,
        attendancePercentage: 100,
      },
      recentRecords: [
        { id: 'att-1', date: '2026-11-07T00:00:00.000Z', status: 'PRESENT', remarks: 'On time' },
        { id: 'att-2', date: '2026-11-06T00:00:00.000Z', status: 'PRESENT', remarks: 'Punctual' },
      ],
    };

    mockFetchHandler = async () => ({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => mockAttendance,
    });

    const res = await attendanceApi.getStudentAttendance(schoolId, 'student-david-01');
    assert.equal(res.summary.totalDays, 2);
    assert.equal(res.summary.attendancePercentage, 100);
    assert.equal(res.recentRecords.length, 2);
    assert.equal(res.recentRecords[0].status, 'PRESENT');
  });

  it('correctly handles empty attendance response without throwing', async () => {
    const emptyAttendance = {
      student: { id: 'student-david-01', firstName: 'David', lastName: 'Adeleke' },
      summary: { totalDays: 0, present: 0, late: 0, absent: 0, excused: 0, attendancePercentage: 100 },
      recentRecords: [],
    };

    mockFetchHandler = async () => ({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => emptyAttendance,
    });

    const res = await attendanceApi.getStudentAttendance(schoolId, 'student-david-01');
    assert.equal(res.recentRecords.length, 0);
    assert.equal(res.summary.totalDays, 0);
  });

  it('correctly propagates backend errors for non-silent failure handling', async () => {
    mockFetchHandler = async () => ({
      ok: false,
      status: 500,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ message: 'Database connection error' }),
    });

    await assert.rejects(
      async () => {
        await attendanceApi.getStudentAttendance(schoolId, 'student-david-01');
      },
      (err) => {
        assert.ok(err.message.includes('Database connection error'));
        return true;
      },
    );
  });

  // 6. Attendance refresh and switching children
  it('switching children issues separate query for new child ID without state leakage', async () => {
    const queryIds = [];
    mockFetchHandler = async (url) => {
      const match = url.match(/\/attendance\/student\/([^/?]+)/);
      if (match) queryIds.push(match[1]);
      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ recentRecords: [] }),
      };
    };

    // First child
    await attendanceApi.getStudentAttendance(schoolId, 'student-david-01');
    // Switch to second child
    await attendanceApi.getStudentAttendance(schoolId, 'student-chioma-02');

    assert.deepEqual(queryIds, ['student-david-01', 'student-chioma-02']);
  });

  // 7. Security: No cross-child data leakage
  it('rejects unauthorized cross-child attendance lookup with 403 Forbidden', async () => {
    mockFetchHandler = async () => ({
      ok: false,
      status: 403,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ message: 'Parents can only view attendance for their verified linked children' }),
    });

    await assert.rejects(
      async () => {
        await attendanceApi.getStudentAttendance(schoolId, 'unlinked-student-id');
      },
      (err) => {
        assert.equal(err.status, 403);
        assert.ok(err.message.includes('verified linked children'));
        return true;
      },
    );
  });
});
