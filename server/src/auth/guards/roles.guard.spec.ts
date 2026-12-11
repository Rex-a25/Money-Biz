import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SchoolRole } from '@prisma/client';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  let guard: RolesGuard;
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
    guard = new RolesGuard(reflector as unknown as Reflector);
  });

  it('should pass if route is marked @Public()', () => {
    reflector.getAllAndOverride.mockImplementation((key) => {
      if (key === 'isPublic') return true;
      return null;
    });

    const context = createMockExecutionContext({});
    expect(guard.canActivate(context)).toBe(true);
  });

  it('should pass if no roles are required on the route', () => {
    reflector.getAllAndOverride.mockReturnValue(null);

    const context = createMockExecutionContext({
      membership: { role: SchoolRole.TEACHER },
    });
    expect(guard.canActivate(context)).toBe(true);
  });

  it('should throw ForbiddenException if membership context is missing', () => {
    reflector.getAllAndOverride.mockImplementation((key) => {
      if (key === 'roles') return [SchoolRole.SCHOOL_ADMIN];
      return null;
    });

    const context = createMockExecutionContext({});
    expect(() => guard.canActivate(context)).toThrow(
      'Access denied: Active school membership context is required for role verification.',
    );
  });

  it('should throw ForbiddenException if user is in platform support mode without school role', () => {
    reflector.getAllAndOverride.mockImplementation((key) => {
      if (key === 'roles') return [SchoolRole.SCHOOL_ADMIN];
      return null;
    });

    const context = createMockExecutionContext({
      isPlatformSupport: true,
      membership: null,
    });
    expect(() => guard.canActivate(context)).toThrow(
      'Platform support access does not grant school-specific role privileges.',
    );
  });

  it('should throw ForbiddenException if active role does not match required roles', () => {
    reflector.getAllAndOverride.mockImplementation((key) => {
      if (key === 'roles') return [SchoolRole.SCHOOL_ADMIN];
      return null;
    });

    const context = createMockExecutionContext({
      membership: { role: SchoolRole.TEACHER },
    });
    expect(() => guard.canActivate(context)).toThrow(
      'Access denied: Required school role [SCHOOL_ADMIN]. Active role: TEACHER',
    );
  });

  it('should pass if active role matches one of the allowed roles', () => {
    reflector.getAllAndOverride.mockImplementation((key) => {
      if (key === 'roles') return [SchoolRole.SCHOOL_ADMIN, SchoolRole.TEACHER];
      return null;
    });

    const context = createMockExecutionContext({
      membership: { role: SchoolRole.TEACHER },
    });
    expect(guard.canActivate(context)).toBe(true);
  });
});
