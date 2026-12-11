import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { HttpException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MembershipStatus } from '@prisma/client';
import { EmailService } from './email.service';
import { PrismaService } from '../prisma/prisma.service';

describe('EmailService', () => {
  let service: EmailService;
  let prisma: {
    emailVerificationToken: {
      updateMany: ReturnType<typeof jest.fn>;
      create: ReturnType<typeof jest.fn>;
      findUnique: ReturnType<typeof jest.fn>;
      findFirst: ReturnType<typeof jest.fn>;
      update: ReturnType<typeof jest.fn>;
    };
    user: {
      findUnique: ReturnType<typeof jest.fn>;
      update: ReturnType<typeof jest.fn>;
    };
    schoolMembership: {
      updateMany: ReturnType<typeof jest.fn>;
    };
    $transaction: ReturnType<typeof jest.fn>;
  };
  let configService: {
    get: ReturnType<typeof jest.fn>;
  };

  const userId = '11111111-1111-4111-8111-111111111111';
  const membershipId = '22222222-2222-4222-8222-222222222222';

  beforeEach(() => {
    prisma = {
      emailVerificationToken: {
        updateMany: jest.fn<any>().mockResolvedValue({ count: 1 }),
        create: jest.fn<any>().mockResolvedValue({ id: 'token-uuid' }),
        findUnique: jest.fn<any>(),
        findFirst: jest.fn<any>(),
        update: jest.fn<any>().mockResolvedValue({ id: 'token-uuid' }),
      },
      user: {
        findUnique: jest.fn<any>(),
        update: jest.fn<any>().mockResolvedValue({ id: userId, isEmailVerified: true }),
      },
      schoolMembership: {
        updateMany: jest.fn<any>().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn<any>().mockImplementation(async (cb: any) => {
        return cb(prisma);
      }),
    };

    configService = {
      get: jest.fn<any>((key: string) => {
        if (key === 'SMTP_HOST') return 'smtp.example.com';
        if (key === 'SMTP_USER') return 'user@example.com';
        if (key === 'FRONTEND_URL') return 'https://app.bizpilot.com';
        return null;
      }),
    };

    service = new EmailService(
      prisma as unknown as PrismaService,
      configService as unknown as ConfigService,
    );
  });

  describe('createVerificationToken', () => {
    it('should generate raw token and store hashed token in database with optional membershipId', async () => {
      const { rawToken, expiresAt } = await service.createVerificationToken(userId, 24, membershipId);

      expect(typeof rawToken).toBe('string');
      expect(rawToken.length).toBe(64); // 32 bytes hex
      expect(expiresAt.getTime()).toBeGreaterThan(Date.now());

      expect(prisma.emailVerificationToken.updateMany).toHaveBeenCalledWith({
        where: { userId, isUsed: false },
        data: expect.objectContaining({ isUsed: true }),
      });

      expect(prisma.emailVerificationToken.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId,
          membershipId,
          tokenHash: service.hashToken(rawToken),
          isUsed: false,
        }),
      });
    });
  });

  describe('verifyEmailToken', () => {
    it('should throw BadRequestException if token is missing', async () => {
      await expect(service.verifyEmailToken('')).rejects.toThrow(
        'Verification token is required',
      );
    });

    it('should throw BadRequestException if token does not exist in database', async () => {
      prisma.emailVerificationToken.findUnique.mockResolvedValueOnce(null);

      await expect(service.verifyEmailToken('invalid-raw-token')).rejects.toThrow(
        'Invalid or expired verification token',
      );
    });

    it('should reject token reuse (already used token)', async () => {
      prisma.emailVerificationToken.findUnique.mockResolvedValueOnce({
        id: 'tok-1',
        userId,
        isUsed: true,
        expiresAt: new Date(Date.now() + 100000),
      });

      await expect(service.verifyEmailToken('already-used-raw-token')).rejects.toThrow(
        'Verification token has already been used',
      );
    });

    it('should reject expired verification token', async () => {
      prisma.emailVerificationToken.findUnique.mockResolvedValueOnce({
        id: 'tok-2',
        userId,
        isUsed: false,
        expiresAt: new Date(Date.now() - 5000), // Expired 5 seconds ago
      });

      await expect(service.verifyEmailToken('expired-raw-token')).rejects.toThrow(
        'Verification token has expired',
      );
    });

    it('should atomically mark token used, verify user email, and activate only the intended membership', async () => {
      prisma.emailVerificationToken.findUnique.mockResolvedValueOnce({
        id: 'tok-valid',
        userId,
        membershipId,
        isUsed: false,
        expiresAt: new Date(Date.now() + 60000),
      });

      const result = await service.verifyEmailToken('valid-raw-token');

      expect(result.success).toBe(true);
      expect(result.userId).toBe(userId);
      expect(result.membershipId).toBe(membershipId);

      expect(prisma.emailVerificationToken.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'tok-valid',
          isUsed: false,
          expiresAt: { gt: expect.any(Date) },
        },
        data: expect.objectContaining({ isUsed: true }),
      });

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: userId },
        data: { isEmailVerified: true },
      });

      expect(prisma.schoolMembership.updateMany).toHaveBeenCalledWith({
        where: {
          id: membershipId,
          userId,
          status: MembershipStatus.INVITED,
        },
        data: {
          status: MembershipStatus.ACTIVE,
        },
      });
    });

    it('should not activate any membership if token is not bound to a membershipId', async () => {
      prisma.emailVerificationToken.findUnique.mockResolvedValueOnce({
        id: 'tok-valid-no-membership',
        userId,
        membershipId: null,
        isUsed: false,
        expiresAt: new Date(Date.now() + 60000),
      });

      const result = await service.verifyEmailToken('valid-raw-token');

      expect(result.success).toBe(true);
      expect(result.userId).toBe(userId);
      expect(result.membershipId).toBeUndefined();

      expect(prisma.schoolMembership.updateMany).not.toHaveBeenCalled();
    });

    it('should reject if concurrent race consumes token during transaction updateMany', async () => {
      prisma.emailVerificationToken.findUnique.mockResolvedValueOnce({
        id: 'tok-race',
        userId,
        isUsed: false,
        expiresAt: new Date(Date.now() + 60000),
      });

      // Simulate concurrent race where another process marked token as used first
      prisma.emailVerificationToken.updateMany.mockResolvedValueOnce({ count: 0 });

      await expect(service.verifyEmailToken('valid-raw-token')).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('resendVerificationEmail', () => {
    it('should return generic message if user does not exist (anti-enumeration)', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(null);

      const res = await service.resendVerificationEmail('unknown@school.com');
      expect(res.message).toContain('If an account exists');
      expect(prisma.emailVerificationToken.create).not.toHaveBeenCalled();
    });

    it('should return generic message if user is already verified (anti-enumeration)', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({
        id: userId,
        email: 'verified@school.com',
        isEmailVerified: true,
      });

      const res = await service.resendVerificationEmail('verified@school.com');
      expect(res.message).toContain('If an account exists');
      expect(prisma.emailVerificationToken.create).not.toHaveBeenCalled();
    });

    it('should enforce rate-limiting if verification email was requested within 2 minutes', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({
        id: userId,
        email: 'unverified@school.com',
        isEmailVerified: false,
      });

      prisma.emailVerificationToken.findFirst.mockResolvedValueOnce({
        id: 'recent-tok',
        userId,
        createdAt: new Date(), // Created just now
      });

      await expect(
        service.resendVerificationEmail('unverified@school.com'),
      ).rejects.toThrow(HttpException);
    });

    it('should create token and dispatch email when valid and not rate-limited', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({
        id: userId,
        email: 'unverified@school.com',
        isEmailVerified: false,
      });

      prisma.emailVerificationToken.findFirst.mockResolvedValueOnce(null);

      const res = await service.resendVerificationEmail('unverified@school.com');
      expect(res.message).toContain('If an account exists');
      expect(prisma.emailVerificationToken.create).toHaveBeenCalled();
    });
  });
});
