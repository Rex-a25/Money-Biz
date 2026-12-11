import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SchoolRole } from '@prisma/client';
import { PermissionsGuard } from './permissions.guard';
import { Permission } from '../constants/permissions.constant';

describe('PermissionsGuard', () => {
  let guard: PermissionsGuard;
  let reflector: {
    getAllAndOverride: ReturnType<typeof jest.fn>;
  };

  function createMockExecutionContext(req: Record<string, any>): ExecutionContext {
    return {
      switchToHttp: () => ({
        getRequest: () => req,
        getResponse: () => ({}),
        getNext: () => ({}),
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    } as unknown as ExecutionContext;
  }

  beforeEach(() => {
    reflector = {
      getAllAndOverride: jest.fn<any>(),
    };
    guard = new PermissionsGuard(reflector as unknown as Reflector);
  });

  it('should pass if route is marked @Public()', () => {
    reflector.getAllAndOverride.mockImplementation((key) => {
      if (key === 'isPublic') return true;
      return null;
    });

    const context = createMockExecutionContext({});
    expect(guard.canActivate(context)).toBe(true);
  });

  it('should pass if no permissions are required on the route', () => {
    reflector.getAllAndOverride.mockReturnValue(null);

    const context = createMockExecutionContext({
      membership: { role: SchoolRole.TEACHER },
    });
    expect(guard.canActivate(context)).toBe(true);
  });

  it('should throw ForbiddenException if membership context is missing', () => {
    reflector.getAllAndOverride.mockImplementation((key) => {
      if (key === 'permissions') return [Permission.STUDENTS_READ];
      return null;
    });

    const context = createMockExecutionContext({});
    expect(() => guard.canActivate(context)).toThrow(
      'Access denied: Active school membership context is required for permission verification.',
    );
  });

  it('should allow SCHOOL_ADMIN for broad administrative permissions', () => {
    reflector.getAllAndOverride.mockImplementation((key) => {
      if (key === 'permissions') return [Permission.FEES_MANAGE, Permission.STAFF_INVITE];
      return null;
    });

    const context = createMockExecutionContext({
      membership: { role: SchoolRole.SCHOOL_ADMIN },
    });
    expect(guard.canActivate(context)).toBe(true);
  });

  it('should allow TEACHER for attendance and grade recording', () => {
    reflector.getAllAndOverride.mockImplementation((key) => {
      if (key === 'permissions') return [Permission.ATTENDANCE_RECORD, Permission.GRADES_RECORD];
      return null;
    });

    const context = createMockExecutionContext({
      membership: { role: SchoolRole.TEACHER },
    });
    expect(guard.canActivate(context)).toBe(true);
  });

  it('should reject TEACHER if route requires fee management permission', () => {
    reflector.getAllAndOverride.mockImplementation((key) => {
      if (key === 'permissions') return [Permission.FEES_MANAGE];
      return null;
    });

    const context = createMockExecutionContext({
      membership: { role: SchoolRole.TEACHER },
    });
    expect(() => guard.canActivate(context)).toThrow(
      'Access denied: Missing required permission(s): [fees:manage]',
    );
  });

  it('should reject PARENT if route requires grade recording', () => {
    reflector.getAllAndOverride.mockImplementation((key) => {
      if (key === 'permissions') return [Permission.GRADES_RECORD];
      return null;
    });

    const context = createMockExecutionContext({
      membership: { role: SchoolRole.PARENT },
    });
    expect(() => guard.canActivate(context)).toThrow(
      'Access denied: Missing required permission(s): [grades:record]',
    );
  });

  it('should reject STUDENT if route requires student deletion', () => {
    reflector.getAllAndOverride.mockImplementation((key) => {
      if (key === 'permissions') return [Permission.STUDENTS_DELETE];
      return null;
    });

    const context = createMockExecutionContext({
      membership: { role: SchoolRole.STUDENT },
    });
    expect(() => guard.canActivate(context)).toThrow(
      'Access denied: Missing required permission(s): [students:delete]',
    );
  });
});
