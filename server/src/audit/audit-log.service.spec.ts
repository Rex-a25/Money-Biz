import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { AuditLogService } from './audit-log.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AuditLogService', () => {
  let service: AuditLogService;
  let prisma: {
    auditLog: {
      create: ReturnType<typeof jest.fn>;
    };
  };

  beforeEach(() => {
    prisma = {
      auditLog: {
        create: jest.fn<any>().mockResolvedValue({ id: 'audit-uuid-1' }),
      },
    };

    service = new AuditLogService(prisma as unknown as PrismaService);
  });

  describe('sanitizeMetadata', () => {
    it('should recursively redact sensitive fields such as password, token, authorization', () => {
      const input = {
        email: 'admin@school.com',
        password: 'SuperSecretPassword123!',
        refreshToken: 'raw-token-value',
        nested: {
          authorization: 'Bearer jwt.token',
          creditCard: '4111222233334444',
          safeField: 'safeValue',
        },
        list: [
          { token: 'secret-token', visible: true },
        ],
      };

      const result = service.sanitizeMetadata(input);

      expect(result.email).toBe('admin@school.com');
      expect(result.password).toBe('[REDACTED]');
      expect(result.refreshToken).toBe('[REDACTED]');
      expect(result.nested.authorization).toBe('[REDACTED]');
      expect(result.nested.creditCard).toBe('[REDACTED]');
      expect(result.nested.safeField).toBe('safeValue');
      expect(result.list[0].token).toBe('[REDACTED]');
      expect(result.list[0].visible).toBe(true);
    });

    it('should return null or undefined as-is', () => {
      expect(service.sanitizeMetadata(null)).toBeNull();
      expect(service.sanitizeMetadata(undefined)).toBeUndefined();
    });
  });

  describe('log', () => {
    it('should write an audit record with sanitized metadata', async () => {
      await service.log({
        schoolId: '11111111-1111-1111-1111-111111111111',
        actorUserId: '22222222-2222-2222-2222-222222222222',
        actorMembershipId: '33333333-3333-3333-3333-333333333333',
        action: 'GRADE_UPDATED',
        entityType: 'AssessmentGrade',
        entityId: '44444444-4444-4444-4444-444444444444',
        metadata: { oldScore: 70, newScore: 85, password: 'leak' },
        ipAddress: '127.0.0.1',
        userAgent: 'JestTest',
      });

      expect(prisma.auditLog.create).toHaveBeenCalledWith({
        data: {
          schoolId: '11111111-1111-1111-1111-111111111111',
          actorUserId: '22222222-2222-2222-2222-222222222222',
          actorMembershipId: '33333333-3333-3333-3333-333333333333',
          action: 'GRADE_UPDATED',
          entityType: 'AssessmentGrade',
          entityId: '44444444-4444-4444-4444-444444444444',
          metadata: { oldScore: 70, newScore: 85, password: '[REDACTED]' },
          ipAddress: '127.0.0.1',
          userAgent: 'JestTest',
        },
      });
    });

    it('should catch errors gracefully without throwing', async () => {
      prisma.auditLog.create.mockRejectedValueOnce(new Error('DB connection dropped'));

      await expect(
        service.log({
          action: 'TEST_ACTION',
          entityType: 'Test',
          entityId: '44444444-4444-4444-4444-444444444444',
        }),
      ).resolves.not.toThrow();
    });
  });

  describe('specialized audit log methods', () => {
    it('logSupportAccess should record PLATFORM_SUPPORT_ACCESS with reason', async () => {
      await service.logSupportAccess({
        schoolId: '11111111-1111-1111-1111-111111111111',
        actorUserId: '22222222-2222-2222-2222-222222222222',
        reason: 'Investigating billing discrepancy ticket #404',
        ipAddress: '192.168.1.1',
      });

      expect(prisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'PLATFORM_SUPPORT_ACCESS',
            schoolId: '11111111-1111-1111-1111-111111111111',
            actorUserId: '22222222-2222-2222-2222-222222222222',
            actorMembershipId: null,
            metadata: expect.objectContaining({
              reason: 'Investigating billing discrepancy ticket #404',
            }),
          }),
        }),
      );
    });

    it('logSupportAccess should throw InternalServerErrorException (fail closed) if database persistence fails', async () => {
      prisma.auditLog.create.mockRejectedValueOnce(new Error('Connection lost'));

      await expect(
        service.logSupportAccess({
          schoolId: '11111111-1111-1111-1111-111111111111',
          actorUserId: '22222222-2222-2222-2222-222222222222',
          reason: 'Emergency security audit',
        }),
      ).rejects.toThrow(
        'Mandatory audit log persistence failed for PLATFORM_SUPPORT_ACCESS. Operation aborted.',
      );
    });

    it('logMembershipChange should record membership update action', async () => {
      await service.logMembershipChange({
        schoolId: '11111111-1111-1111-1111-111111111111',
        actorUserId: '22222222-2222-2222-2222-222222222222',
        actorMembershipId: '33333333-3333-3333-3333-333333333333',
        targetMembershipId: '55555555-5555-5555-5555-555555555555',
        action: 'MEMBERSHIP_SUSPENDED',
        metadata: { reason: 'Policy violation' },
      });

      expect(prisma.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            action: 'MEMBERSHIP_SUSPENDED',
            entityType: 'SchoolMembership',
            entityId: '55555555-5555-5555-5555-555555555555',
          }),
        }),
      );
    });
  });
});
