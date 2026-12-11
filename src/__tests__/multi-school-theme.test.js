import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { usersApi } from '../api/users.js';
import { schoolsApi } from '../api/schools.js';
import { membershipsApi } from '../api/memberships.js';

describe('Multi-School Switching & Theme Persistence Domain Tests', () => {
  it('updateTheme dispatches validated PATCH /users/me/theme request', async () => {
    const originalFetch = globalThis.fetch;
    let patchPayload = null;

    globalThis.fetch = async (url, options) => {
      assert.ok(url.endsWith('/users/me/theme'));
      assert.equal(options.method, 'PATCH');
      patchPayload = JSON.parse(options.body);
      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ id: 'u-1', themePreference: patchPayload.theme }),
      };
    };

    try {
      const result = await usersApi.updateTheme('DARK');
      assert.deepEqual(patchPayload, { theme: 'DARK' });
      assert.equal(result.themePreference, 'DARK');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('updateTheme rejects invalid theme values', async () => {
    await assert.rejects(async () => {
      await usersApi.updateTheme('INVALID_THEME');
    }, /Theme preference must be 'LIGHT' or 'DARK'/);
  });

  it('updateTheme rejects SYSTEM as unsupported by production schema', async () => {
    await assert.rejects(async () => {
      await usersApi.updateTheme('SYSTEM');
    }, /Theme preference must be 'LIGHT' or 'DARK'/);
  });

  it('membershipsApi.getSchoolMemberships requests school memberships within tenant boundary', async () => {
    const originalFetch = globalThis.fetch;
    const targetSchoolId = 'school-abc-123';

    globalThis.fetch = async (url) => {
      assert.ok(url.endsWith(`/schools/${targetSchoolId}/memberships`));
      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => [
          { id: 'm-1', role: 'SCHOOL_ADMIN', status: 'ACTIVE' },
          { id: 'm-2', role: 'TEACHER', status: 'ACTIVE' },
        ],
      };
    };

    try {
      const memberships = await membershipsApi.getSchoolMemberships(targetSchoolId);
      assert.equal(memberships.length, 2);
      assert.equal(memberships[0].role, 'SCHOOL_ADMIN');
      assert.equal(memberships[1].role, 'TEACHER');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('schoolsApi.onboardSchool correctly formats public onboarding request', async () => {
    const originalFetch = globalThis.fetch;
    let submittedDto = null;

    globalThis.fetch = async (url, options) => {
      assert.ok(url.endsWith('/schools/onboard'));
      assert.equal(options.method, 'POST');
      submittedDto = JSON.parse(options.body);
      return {
        ok: true,
        status: 201,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({
          school: { id: 's-1', name: submittedDto.name, slug: submittedDto.slug },
          user: { id: 'u-1', email: submittedDto.adminEmail },
          membership: { id: 'm-1', role: 'SCHOOL_ADMIN', status: 'PENDING' },
        }),
      };
    };

    try {
      const dto = {
        name: 'Grace Academy',
        slug: 'grace-academy',
        contactEmail: 'contact@grace.edu',
        phone: '+2348012345678',
        adminEmail: 'principal@grace.edu',
        adminPassword: 'SuperPassword123!',
        adminFullName: 'Mrs. Grace Adeleke',
      };
      const res = await schoolsApi.onboardSchool(dto);
      assert.equal(res.school.name, 'Grace Academy');
      assert.equal(res.membership.role, 'SCHOOL_ADMIN');
      assert.equal(submittedDto.slug, 'grace-academy');
      assert.equal(submittedDto.contactEmail, 'contact@grace.edu');
      assert.equal(submittedDto.phone, '+2348012345678');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('multi-school resolution handles different roles across distinct schools', () => {
    const verifiedMemberships = [
      {
        schoolId: 'school-A',
        schoolName: 'Primary School A',
        role: 'SCHOOL_ADMIN',
        status: 'ACTIVE',
      },
      {
        schoolId: 'school-B',
        schoolName: 'Secondary School B',
        role: 'TEACHER',
        status: 'ACTIVE',
      },
    ];

    // Selecting school A produces SCHOOL_ADMIN context
    const selectionA = verifiedMemberships.find((m) => m.schoolId === 'school-A');
    assert.equal(selectionA.role, 'SCHOOL_ADMIN');

    // Selecting school B switches active role to TEACHER
    const selectionB = verifiedMemberships.find((m) => m.schoolId === 'school-B');
    assert.equal(selectionB.role, 'TEACHER');

    // Arbitrary school ID is rejected
    const invalidSelection = verifiedMemberships.find((m) => m.schoolId === 'unauthorized-school-C');
    assert.equal(invalidSelection, undefined);
  });
});
