import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PlatformAdminGuard } from './platform-admin.guard';

describe('PlatformAdminGuard', () => {
  let guard: PlatformAdminGuard;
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
    guard = new PlatformAdminGuard(reflector as unknown as Reflector);
  });

  it('should pass if route is marked @Public()', () => {
    reflector.getAllAndOverride.mockImplementation((key) => {
      if (key === 'isPublic') return true;
      return null;
    });

    const context = createMockExecutionContext({});
    expect(guard.canActivate(context)).toBe(true);
  });

  it('should pass if route does not require platform admin', () => {
    reflector.getAllAndOverride.mockImplementation((key) => {
      if (key === 'isPublic') return false;
      if (key === 'require_platform_admin') return false;
      return null;
    });

    const context = createMockExecutionContext({
      user: { isPlatformAdmin: false },
    });
    expect(guard.canActivate(context)).toBe(true);
  });

  it('should throw ForbiddenException if user is missing', () => {
    reflector.getAllAndOverride.mockImplementation((key) => {
      if (key === 'isPublic') return false;
      if (key === 'require_platform_admin') return true;
      return null;
    });

    const context = createMockExecutionContext({});
    expect(() => guard.canActivate(context)).toThrow(
      'Access denied: Platform administrator privileges required.',
    );
  });

  it('should throw ForbiddenException if user is not a platform admin', () => {
    reflector.getAllAndOverride.mockImplementation((key) => {
      if (key === 'isPublic') return false;
      if (key === 'require_platform_admin') return true;
      return null;
    });

    const context = createMockExecutionContext({
      user: { id: 'user-1', isPlatformAdmin: false },
    });
    expect(() => guard.canActivate(context)).toThrow(
      'Access denied: Platform administrator privileges required.',
    );
  });

  it('should pass if user is a platform admin', () => {
    reflector.getAllAndOverride.mockImplementation((key) => {
      if (key === 'isPublic') return false;
      if (key === 'require_platform_admin') return true;
      return null;
    });

    const context = createMockExecutionContext({
      user: { id: 'user-admin', isPlatformAdmin: true },
    });
    expect(guard.canActivate(context)).toBe(true);
  });
});
