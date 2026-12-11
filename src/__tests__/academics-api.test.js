import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { academicsApi, classesApi } from '../api/index.js';
import { clearAccessToken, setActiveSchoolId } from '../api/client.js';

describe('Academics & Classes API Suite (Phase 7)', () => {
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

  it('academicsApi.getAcademicYears queries sessions for the school tenant', async () => {
    await academicsApi.getAcademicYears(schoolId);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/academic-years`));
    assert.equal(interceptedRequest.method, 'GET');
    assert.equal(new Headers(interceptedRequest.headers).get('x-school-id'), schoolId);
  });

  it('academicsApi.createAcademicYear sends valid payload to session creation endpoint', async () => {
    const payload = {
      name: '2026/2027 Academic Session',
      startDate: '2026-09-01T00:00:00.000Z',
      endDate: '2027-07-20T00:00:00.000Z',
      isCurrent: true,
    };
    await academicsApi.createAcademicYear(schoolId, payload);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/academic-years`));
    assert.equal(interceptedRequest.method, 'POST');
    assert.deepEqual(interceptedRequest.body, payload);
  });

  it('academicsApi.setCurrentAcademicYear activates single current session', async () => {
    const yearId = 'year-123';
    await academicsApi.setCurrentAcademicYear(schoolId, yearId);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/academic-years/${yearId}/set-current`));
    assert.equal(interceptedRequest.method, 'POST');
  });

  it('academicsApi.closeAcademicYear sets academic year status to closed', async () => {
    const yearId = 'year-123';
    await academicsApi.closeAcademicYear(schoolId, yearId);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/academic-years/${yearId}/close`));
    assert.equal(interceptedRequest.method, 'POST');
  });

  it('academicsApi.createTerm creates term nested under academic year', async () => {
    const yearId = 'year-123';
    const payload = {
      name: 'First Term',
      termNumber: 1,
      startDate: '2026-09-01T00:00:00.000Z',
      endDate: '2026-12-15T00:00:00.000Z',
      isCurrent: true,
    };
    await academicsApi.createTerm(schoolId, yearId, payload);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/academic-years/${yearId}/terms`));
    assert.equal(interceptedRequest.method, 'POST');
    assert.deepEqual(interceptedRequest.body, payload);
  });

  it('classesApi.getClasses queries classes with inactive filter', async () => {
    await classesApi.getClasses(schoolId, true);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/classes?includeInactive=true`));
    assert.equal(interceptedRequest.method, 'GET');
  });

  it('classesApi.createClass posts class metadata', async () => {
    const payload = {
      name: 'Basic 1',
      code: 'BAS-1',
      displayOrder: 1,
      isActive: true,
    };
    await classesApi.createClass(schoolId, payload);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/classes`));
    assert.equal(interceptedRequest.method, 'POST');
    assert.deepEqual(interceptedRequest.body, payload);
  });

  it('classesApi.createSection creates section under parent class with capacity', async () => {
    const classId = 'class-abc';
    const payload = {
      name: 'Gold',
      capacity: 35,
    };
    await classesApi.createSection(schoolId, classId, payload);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/classes/${classId}/sections`));
    assert.equal(interceptedRequest.method, 'POST');
    assert.deepEqual(interceptedRequest.body, payload);
  });

  it('classesApi.createSubject creates curriculum subject with unique code', async () => {
    const payload = {
      name: 'Mathematics',
      code: 'MTH-101',
      description: 'Core numeric reasoning curriculum',
    };
    await classesApi.createSubject(schoolId, payload);
    assert.ok(interceptedRequest.url.includes(`/schools/${schoolId}/subjects`));
    assert.equal(interceptedRequest.method, 'POST');
    assert.deepEqual(interceptedRequest.body, payload);
  });
});
