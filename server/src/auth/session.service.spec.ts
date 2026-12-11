import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { SessionService } from './session.service';
import { PrismaService } from '../prisma/prisma.service';

describe('SessionService', () => {
  let service: SessionService;
  let prisma: {
    session: {
      create: ReturnType<typeof jest.fn>;
      findUnique: ReturnType<typeof jest.fn>;
      findFirst: ReturnType<typeof jest.fn>;
      updateMany: ReturnType<typeof jest.fn>;
    };
    $transaction: ReturnType<typeof jest.fn>;
  };
  let configService: {
    get: ReturnType<typeof jest.fn>;
  };

  const mockUser = {
    id: 'user-uuid-1',
    email: 'test@example.com',
    fullName: 'Test User',
    isActive: true,
    isPlatformAdmin: false,
  };

  const mockSession = {
    id: 'session-uuid-1',
    userId: mockUser.id,
    tokenHash: 'a'.repeat(64),
    family: 'family-uuid-1',
    replacedByTokenHash: null,
    isRevoked: false,
    revokedAt: null,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    userAgent: 'Mozilla/5.0',
    ipAddress: '127.0.0.1',
    createdAt: new Date(),
    updatedAt: new Date(),
    user: mockUser,
  };

  beforeEach(async () => {
    prisma = {
      session: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn(async (cb: any) => {
        if (typeof cb === 'function') {
          return cb(prisma);
        }
        return cb;
      }),
    };

    configService = {
      get: jest.fn((key: string) => {
        if (key === 'REFRESH_TOKEN_EXPIRES_IN_DAYS') return 7;
        return null;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SessionService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
        {
          provide: ConfigService,
          useValue: configService,
        },
      ],
    }).compile();

    service = module.get<SessionService>(SessionService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('generateRawToken and hashToken', () => {
    it('should generate a 64-character hex string (32 bytes)', () => {
      const rawToken = service.generateRawToken();
      expect(rawToken).toHaveLength(64);
      expect(rawToken).toMatch(/^[0-9a-f]{64}$/);
    });

    it('should hash a raw token into a deterministic 64-character SHA-256 digest', () => {
      const rawToken = 'test-token-123';
      const hash1 = service.hashToken(rawToken);
      const hash2 = service.hashToken(rawToken);

      expect(hash1).toHaveLength(64);
      expect(hash1).toEqual(hash2);
      expect(hash1).not.toEqual(rawToken);
    });
  });

  describe('createSession', () => {
    it('should create a new session record with hashed token and stable family', async () => {
      prisma.session.create.mockResolvedValue(mockSession);

      const result = await service.createSession(mockUser.id, undefined, {
        userAgent: 'Jest Test Agent',
        ipAddress: '192.168.1.1',
      });

      expect(result.rawRefreshToken).toHaveLength(64);
      expect(prisma.session.create).toHaveBeenCalledWith({
        data: {
          userId: mockUser.id,
          tokenHash: expect.any(String),
          family: expect.any(String),
          expiresAt: expect.any(Date),
          userAgent: 'Jest Test Agent',
          ipAddress: '192.168.1.1',
          isRevoked: false,
        },
      });
    });
  });

  describe('verifyAndRotateToken', () => {
    it('should rotate token, revoke predecessor, and preserve family in transaction', async () => {
      prisma.session.findUnique.mockResolvedValue(mockSession);
      prisma.session.create.mockResolvedValue({
        ...mockSession,
        id: 'session-uuid-2',
      });

      const rawToken = 'original-raw-token';
      const result = await service.verifyAndRotateToken(rawToken, {
        userAgent: 'New Agent',
        ipAddress: '10.0.0.1',
      });

      expect(result.newRawRefreshToken).toHaveLength(64);
      expect(result.family).toBe(mockSession.family);
      expect(result.user).toEqual(mockUser);
      expect(prisma.$transaction).toHaveBeenCalled();
      expect(prisma.session.updateMany).toHaveBeenCalledWith({
        where: {
          id: mockSession.id,
          isRevoked: false,
        },
        data: {
          isRevoked: true,
          revokedAt: expect.any(Date),
          replacedByTokenHash: expect.any(String),
        },
      });
      expect(prisma.session.create).toHaveBeenCalled();
    });

    it('should detect reuse on arrival and revoke entire family if an already-replaced token is presented', async () => {
      prisma.session.findUnique.mockResolvedValue({
        ...mockSession,
        isRevoked: true,
        replacedByTokenHash: 'successor-hash-already-present',
      });

      await expect(
        service.verifyAndRotateToken('stolen-old-token'),
      ).rejects.toThrow(/Token reuse detected/);

      // Verify that the whole family is revoked
      expect(prisma.session.updateMany).toHaveBeenCalledWith({
        where: {
          family: mockSession.family,
          isRevoked: false,
        },
        data: {
          isRevoked: true,
          revokedAt: expect.any(Date),
        },
      });
    });

    it('should safely reject an ordinarily revoked token without successor without revoking active family sessions', async () => {
      prisma.session.findUnique.mockResolvedValue({
        ...mockSession,
        isRevoked: true,
        replacedByTokenHash: null, // Ordinary revocation (e.g. user logged out)
      });

      await expect(
        service.verifyAndRotateToken('ordinarily-revoked-token'),
      ).rejects.toThrow(/Refresh token has been revoked/);

      // Should NOT revoke family because it was an ordinary revocation, not reuse
      expect(prisma.session.updateMany).not.toHaveBeenCalled();
    });

    it('should immediately revoke family when concurrent collision confirms token was replaced by winner', async () => {
      // 1. Initial lookup sees active token
      prisma.session.findUnique
        .mockResolvedValueOnce(mockSession) // Initial check in verifyAndRotateToken
        .mockResolvedValueOnce({
          // Fresh re-read check in catch block after collision
          ...mockSession,
          isRevoked: true,
          replacedByTokenHash: 'winner-successor-hash',
        });

      // Transaction simulated to fail conditional update (count === 0)
      prisma.$transaction.mockImplementation(async (cb: any) => {
        prisma.session.updateMany.mockResolvedValueOnce({ count: 0 });
        return cb(prisma);
      });

      await expect(
        service.verifyAndRotateToken('concurrent-racing-token'),
      ).rejects.toThrow(/Token reuse detected during rotation/);

      // Verify immediate family-wide revocation occurred
      expect(prisma.session.updateMany).toHaveBeenCalledWith({
        where: {
          family: mockSession.family,
          isRevoked: false,
        },
        data: {
          isRevoked: true,
          revokedAt: expect.any(Date),
        },
      });
    });

    it('should reject expired refresh tokens', async () => {
      prisma.session.findUnique.mockResolvedValue({
        ...mockSession,
        expiresAt: new Date(Date.now() - 10000), // Expired in past
      });

      await expect(
        service.verifyAndRotateToken('expired-token'),
      ).rejects.toThrow(/expired/);
    });

    it('should reject refresh tokens for disabled accounts', async () => {
      prisma.session.findUnique.mockResolvedValue({
        ...mockSession,
        user: { ...mockUser, isActive: false },
      });

      await expect(
        service.verifyAndRotateToken('disabled-user-token'),
      ).rejects.toThrow(/disabled/);
    });
  });

  describe('Session Invalidation Operations', () => {
    it('should revoke entire session family on individual logout or compromise', async () => {
      await service.revokeSessionFamily('target-family-uuid');

      expect(prisma.session.updateMany).toHaveBeenCalledWith({
        where: {
          family: 'target-family-uuid',
          isRevoked: false,
        },
        data: {
          isRevoked: true,
          revokedAt: expect.any(Date),
        },
      });
    });

    it('should revoke all user sessions on global logout', async () => {
      await service.revokeAllUserSessions('target-user-uuid');

      expect(prisma.session.updateMany).toHaveBeenCalledWith({
        where: {
          userId: 'target-user-uuid',
          isRevoked: false,
        },
        data: {
          isRevoked: true,
          revokedAt: expect.any(Date),
        },
      });
    });
  });

  describe('isSessionFamilyActive (F-01 Session-User Binding)', () => {
    it('should return true when session family matches AND belongs to the specified userId', async () => {
      prisma.session.findFirst.mockResolvedValue(mockSession);

      const isActive = await service.isSessionFamilyActive(
        mockSession.family,
        mockUser.id,
      );

      expect(prisma.session.findFirst).toHaveBeenCalledWith({
        where: {
          family: mockSession.family,
          userId: mockUser.id,
          isRevoked: false,
          expiresAt: {
            gt: expect.any(Date),
          },
        },
      });
      expect(isActive).toBe(true);
    });

    it('should return false when session family exists but belongs to a different userId (cross-user rejection)', async () => {
      // Prisma findFirst returns null because userId does not match the session family's owner
      prisma.session.findFirst.mockResolvedValue(null);

      const isActive = await service.isSessionFamilyActive(
        mockSession.family,
        'wrong-attacker-user-id',
      );

      expect(prisma.session.findFirst).toHaveBeenCalledWith({
        where: {
          family: mockSession.family,
          userId: 'wrong-attacker-user-id',
          isRevoked: false,
          expiresAt: {
            gt: expect.any(Date),
          },
        },
      });
      expect(isActive).toBe(false);
    });

    it('should return false when family or userId is missing', async () => {
      expect(await service.isSessionFamilyActive('', mockUser.id)).toBe(false);
      expect(await service.isSessionFamilyActive(mockSession.family, '')).toBe(false);
    });
  });
});
