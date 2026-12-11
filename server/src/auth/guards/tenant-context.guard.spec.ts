import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { ExecutionContext, UnauthorizedException, BadRequestException, NotFoundException, InternalServerErrorException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SchoolStatus, MembershipStatus, SchoolRole } from '@prisma/client';
import { TenantContextGuard } from './tenant-context.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogService } from '../../audit/audit-log.service';

describe('TenantContextGuard', () => {
  let guard: TenantContextGuard;
  let reflector: {
    getAllAndOverride: ReturnType<typeof jest.fn>;
  };
  let prisma: {
    school: {
      findUnique: ReturnType<typeof jest.fn>;
    };
    schoolMembership: {
      findUnique: ReturnType<typeof jest.fn>;
    };
  };
  let auditLogService: {
    logSupportAccess: ReturnType<typeof jest.fn>;
  };

  const validSchoolId = '11111111-1111-4111-8111-111111111111';
  const otherSchoolId = '22222222-2222-4222-8222-222222222222';
  const validUserId = '33333333-3333-4333-8333-333333333333';
  const validMembershipId = '44444444-4444-4444-8444-444444444444';

  const mockActiveSchool = {
    id: validSchoolId,
    name: 'Greenwood High',
    slug: 'greenwood-high',
    status: SchoolStatus.ACTIVE,
  };

  const mockActiveMembership = {
    id: validMembershipId,
    userId: validUserId,
    schoolId: validSchoolId,
    role: SchoolRole.TEACHER,
    status: MembershipStatus.ACTIVE,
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
      getAllAndOverride: jest.fn<any>().mockImplementation((key) => {
        if (key === 'isPublic') return false;
        if (key === 'tenant_scoped') return { allowPlatformSupport: false };
        return null;
      }),
    };

    prisma = {
      school: {
        findUnique: jest.fn<any>().mockResolvedValue(mockActiveSchool),
      },
      schoolMembership: {
        findUnique: jest.fn<any>().mockResolvedValue(mockActiveMembership),
      },
    };

    auditLogService = {
      logSupportAccess: jest.fn<any>().mockResolvedValue(undefined),
    };

    guard = new TenantContextGuard(
      reflector as unknown as Reflector,
      prisma as unknown as PrismaService,
      auditLogService as unknown as AuditLogService,
    );
  });

  it('should pass through if route is marked @Public()', async () => {
    reflector.getAllAndOverride.mockImplementation((key) => {
      if (key === 'isPublic') return true;
      return null;
    });

    const context = createMockExecutionContext({});
    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('should throw UnauthorizedException if req.user is missing', async () => {
    const context = createMockExecutionContext({});
    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('should throw UnauthorizedException if user account is disabled', async () => {
    const context = createMockExecutionContext({
      user: { id: validUserId, isActive: false },
    });
    await expect(guard.canActivate(context)).rejects.toThrow('User account is disabled');
  });

  it('should throw BadRequestException if school ID is missing on tenant-scoped route', async () => {
    const context = createMockExecutionContext({
      user: { id: validUserId, isActive: true },
      headers: {},
      params: {},
    });
    await expect(guard.canActivate(context)).rejects.toThrow(BadRequestException);
  });

  it('should throw BadRequestException if school ID is not a valid UUID', async () => {
    const context = createMockExecutionContext({
      user: { id: validUserId, isActive: true },
      headers: { 'x-school-id': 'invalid-uuid-123' },
      params: {},
    });
    await expect(guard.canActivate(context)).rejects.toThrow(/Must be a valid UUID/);
  });

  it('should throw NotFoundException if school does not exist in database', async () => {
    prisma.school.findUnique.mockResolvedValueOnce(null);

    const context = createMockExecutionContext({
      user: { id: validUserId, isActive: true },
      headers: { 'x-school-id': validSchoolId },
      params: {},
    });
    await expect(guard.canActivate(context)).rejects.toThrow(NotFoundException);
  });

  it('should throw ForbiddenException if school is SUSPENDED', async () => {
    prisma.school.findUnique.mockResolvedValueOnce({
      ...mockActiveSchool,
      status: SchoolStatus.SUSPENDED,
    });

    const context = createMockExecutionContext({
      user: { id: validUserId, isActive: true },
      headers: { 'x-school-id': validSchoolId },
      params: {},
    });
    await expect(guard.canActivate(context)).rejects.toThrow('School account is suspended');
  });

  it('should throw ForbiddenException if school is INACTIVE', async () => {
    prisma.school.findUnique.mockResolvedValueOnce({
      ...mockActiveSchool,
      status: SchoolStatus.INACTIVE,
    });

    const context = createMockExecutionContext({
      user: { id: validUserId, isActive: true },
      headers: { 'x-school-id': validSchoolId },
      params: {},
    });
    await expect(guard.canActivate(context)).rejects.toThrow('School account is inactive');
  });

  it('should allow school in TRIAL status', async () => {
    prisma.school.findUnique.mockResolvedValueOnce({
      ...mockActiveSchool,
      status: SchoolStatus.TRIAL,
    });

    const req = {
      user: { id: validUserId, isActive: true },
      headers: { 'x-school-id': validSchoolId },
      params: {},
    };
    const context = createMockExecutionContext(req);

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(req['school'].status).toBe(SchoolStatus.TRIAL);
  });

  it('should throw ForbiddenException for cross-school access (user has no membership in target school)', async () => {
    prisma.schoolMembership.findUnique.mockResolvedValueOnce(null);

    const context = createMockExecutionContext({
      user: { id: validUserId, isActive: true },
      headers: { 'x-school-id': validSchoolId },
      params: {},
    });
    await expect(guard.canActivate(context)).rejects.toThrow(
      'Access denied: You do not hold an active membership in this school.',
    );
  });

  it('should throw ForbiddenException if membership is SUSPENDED', async () => {
    prisma.schoolMembership.findUnique.mockResolvedValueOnce({
      ...mockActiveMembership,
      status: MembershipStatus.SUSPENDED,
    });

    const context = createMockExecutionContext({
      user: { id: validUserId, isActive: true },
      headers: { 'x-school-id': validSchoolId },
      params: {},
    });
    await expect(guard.canActivate(context)).rejects.toThrow(/membership in this school has been suspended/);
  });

  it('should throw ForbiddenException if membership is DEACTIVATED', async () => {
    prisma.schoolMembership.findUnique.mockResolvedValueOnce({
      ...mockActiveMembership,
      status: MembershipStatus.DEACTIVATED,
    });

    const context = createMockExecutionContext({
      user: { id: validUserId, isActive: true },
      headers: { 'x-school-id': validSchoolId },
      params: {},
    });
    await expect(guard.canActivate(context)).rejects.toThrow(/membership in this school is deactivated/);
  });

  it('should throw ForbiddenException if membership is INVITED (pending acceptance)', async () => {
    prisma.schoolMembership.findUnique.mockResolvedValueOnce({
      ...mockActiveMembership,
      status: MembershipStatus.INVITED,
    });

    const context = createMockExecutionContext({
      user: { id: validUserId, isActive: true },
      headers: { 'x-school-id': validSchoolId },
      params: {},
    });
    await expect(guard.canActivate(context)).rejects.toThrow(/invitation to this school is pending acceptance/);
  });

  it('should reject cross-tenant payload tampering if client-supplied body.schoolId does not match verified school context', async () => {
    const req = {
      user: { id: validUserId, isActive: true },
      headers: { 'x-school-id': validSchoolId },
      params: {},
      body: {
        schoolId: otherSchoolId, // Attacker attempting tenant injection
        studentName: 'Alice',
      },
    };
    const context = createMockExecutionContext(req);

    await expect(guard.canActivate(context)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('should remove redundant body.schoolId if matching verified context to preserve strict DTO whitelist validation', async () => {
    const req = {
      user: { id: validUserId, isActive: true },
      headers: { 'x-school-id': validSchoolId },
      params: {},
      body: {
        schoolId: validSchoolId, // Redundant matching schoolId
        studentName: 'Alice',
      },
    };
    const context = createMockExecutionContext(req);

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(req['school']).toEqual(mockActiveSchool);
    expect(req['membership']).toEqual(mockActiveMembership);
    expect(req.body.schoolId).toBeUndefined(); // Redundant property stripped to avoid ValidationPipe whitelist error
    expect(req.body.studentName).toBe('Alice');
  });

  it('should not inject schoolId into clean payload when client did not provide it', async () => {
    const req = {
      user: { id: validUserId, isActive: true },
      headers: { 'x-school-id': validSchoolId },
      params: {},
      body: {
        studentName: 'Alice',
      },
    };
    const context = createMockExecutionContext(req);

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(req.body.schoolId).toBeUndefined();
    expect(req.body.studentName).toBe('Alice');
  });

  it('should support active school switching via x-school-id header', async () => {
    const schoolBId = otherSchoolId;
    const mockSchoolB = {
      id: schoolBId,
      name: 'Oakridge Academy',
      status: SchoolStatus.ACTIVE,
    };
    const mockMembershipB = {
      id: 'membership-b-id',
      userId: validUserId,
      schoolId: schoolBId,
      role: SchoolRole.PARENT,
      status: MembershipStatus.ACTIVE,
    };

    prisma.school.findUnique.mockResolvedValueOnce(mockSchoolB);
    prisma.schoolMembership.findUnique.mockResolvedValueOnce(mockMembershipB);

    const req = {
      user: { id: validUserId, isActive: true },
      headers: { 'x-school-id': schoolBId },
      params: {},
    };
    const context = createMockExecutionContext(req);

    const result = await guard.canActivate(context);
    expect(result).toBe(true);
    expect(req['school'].id).toBe(schoolBId);
    expect(req['membership'].role).toBe(SchoolRole.PARENT);
  });

  describe('Platform Administrator boundaries', () => {
    it('platform admin cannot access school context without membership if no support header is provided', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValueOnce(null);

      const req = {
        user: { id: validUserId, isActive: true, isPlatformAdmin: true },
        headers: { 'x-school-id': validSchoolId },
        params: {},
      };
      const context = createMockExecutionContext(req);

      await expect(guard.canActivate(context)).rejects.toThrow(
        'Access denied: You do not hold an active membership in this school.',
      );
    });

    it('platform admin is granted support access when route allows support and explicit reason is provided, logging audit event', async () => {
      reflector.getAllAndOverride.mockImplementation((key) => {
        if (key === 'isPublic') return false;
        if (key === 'tenant_scoped') return { allowPlatformSupport: true };
        return null;
      });

      const req = {
        user: { id: validUserId, isActive: true, isPlatformAdmin: true },
        headers: {
          'x-school-id': validSchoolId,
          'x-platform-support-reason': 'Investigating payment gateway webhook error ticket #101',
        },
        params: {},
        ip: '10.0.0.1',
      };
      const context = createMockExecutionContext(req);

      const result = await guard.canActivate(context);
      expect(result).toBe(true);
      expect(req['school']).toEqual(mockActiveSchool);
      expect(req['membership']).toBeNull();
      expect(req['isPlatformSupport']).toBe(true);
      expect(auditLogService.logSupportAccess).toHaveBeenCalledWith(
        expect.objectContaining({
          schoolId: validSchoolId,
          actorUserId: validUserId,
          reason: 'Investigating payment gateway webhook error ticket #101',
        }),
      );
    });

    it('platform admin support access is rejected if reason is too short', async () => {
      reflector.getAllAndOverride.mockImplementation((key) => {
        if (key === 'isPublic') return false;
        if (key === 'tenant_scoped') return { allowPlatformSupport: true };
        return null;
      });

      const req = {
        user: { id: validUserId, isActive: true, isPlatformAdmin: true },
        headers: {
          'x-school-id': validSchoolId,
          'x-platform-support-reason': 'fix',
        },
        params: {},
      };
      const context = createMockExecutionContext(req);

      await expect(guard.canActivate(context)).rejects.toThrow(
        'Platform support reason must be at least 5 characters long.',
      );
    });

    it('platform admin support access fails closed if audit logging throws an error', async () => {
      reflector.getAllAndOverride.mockImplementation((key) => {
        if (key === 'isPublic') return false;
        if (key === 'tenant_scoped') return { allowPlatformSupport: true };
        return null;
      });

      auditLogService.logSupportAccess.mockRejectedValueOnce(
        new InternalServerErrorException('Mandatory audit log persistence failed for PLATFORM_SUPPORT_ACCESS. Operation aborted.'),
      );

      const req = {
        user: { id: validUserId, isActive: true, isPlatformAdmin: true },
        headers: {
          'x-school-id': validSchoolId,
          'x-platform-support-reason': 'Investigating payment webhook errors',
        },
        params: {},
      };
      const context = createMockExecutionContext(req);

      await expect(guard.canActivate(context)).rejects.toThrow(
        'Mandatory audit log persistence failed for PLATFORM_SUPPORT_ACCESS. Operation aborted.',
      );
      expect(req['isPlatformSupport']).toBeUndefined();
    });
  });
});
