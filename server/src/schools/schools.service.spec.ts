import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import {
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SchoolRole, SchoolStatus, MembershipStatus } from '@prisma/client';
import { SchoolsService } from './schools.service';
import { PrismaService } from '../prisma/prisma.service';
import { PasswordService } from '../users/password.service';
import { EmailService } from '../email/email.service';
import { AuditLogService } from '../audit/audit-log.service';

describe('SchoolsService', () => {
  let service: SchoolsService;
  let prisma: {
    school: {
      findUnique: ReturnType<typeof jest.fn>;
      create: ReturnType<typeof jest.fn>;
    };
    user: {
      findUnique: ReturnType<typeof jest.fn>;
      create: ReturnType<typeof jest.fn>;
    };
    schoolMembership: {
      create: ReturnType<typeof jest.fn>;
    };
    $transaction: ReturnType<typeof jest.fn>;
  };
  let passwordService: {
    hashPassword: ReturnType<typeof jest.fn>;
  };
  let emailService: {
    isDeliveryConfigured: ReturnType<typeof jest.fn>;
    createVerificationToken: ReturnType<typeof jest.fn>;
    sendVerificationEmail: ReturnType<typeof jest.fn>;
  };
  let auditLogService: {
    log: ReturnType<typeof jest.fn>;
  };
  let configService: {
    get: ReturnType<typeof jest.fn>;
  };

  const validDto = {
    name: 'Saint Jude College',
    slug: 'saint-jude-college',
    contactEmail: 'contact@saintjude.edu',
    phone: '+2348011223344',
    adminEmail: 'admin@saintjude.edu',
    adminPassword: 'Password123456!',
    adminFullName: 'Jude Administrator',
  };

  beforeEach(() => {
    prisma = {
      school: {
        findUnique: jest.fn<any>(),
        create: jest.fn<any>(),
      },
      user: {
        findUnique: jest.fn<any>(),
        create: jest.fn<any>(),
      },
      schoolMembership: {
        create: jest.fn<any>(),
      },
      $transaction: jest.fn<any>().mockImplementation(async (cb: any) => {
        return cb(prisma);
      }),
    };

    passwordService = {
      hashPassword: jest.fn<any>().mockResolvedValue('mocked-bcrypt-hash-12-rounds'),
    };

    emailService = {
      isDeliveryConfigured: jest.fn<any>().mockReturnValue(true),
      createVerificationToken: jest.fn<any>().mockResolvedValue({ rawToken: 'raw-token-123' }),
      sendVerificationEmail: jest.fn<any>().mockResolvedValue({ success: true }),
    };

    auditLogService = {
      log: jest.fn<any>().mockResolvedValue(undefined),
    };

    configService = {
      get: jest.fn<any>((key: string) => {
        if (key === 'ENABLE_PUBLIC_SCHOOL_REGISTRATION') return 'true';
        return null;
      }),
    };

    service = new SchoolsService(
      prisma as unknown as PrismaService,
      passwordService as unknown as PasswordService,
      emailService as unknown as EmailService,
      auditLogService as unknown as AuditLogService,
      configService as unknown as ConfigService,
    );
  });

  describe('onboardSchool', () => {
    it('should throw ForbiddenException if public registration is disabled', async () => {
      configService.get.mockReturnValueOnce('false');

      await expect(service.onboardSchool(validDto)).rejects.toThrow(
        /Public school onboarding is currently disabled/,
      );
    });

    it('should throw ForbiddenException if email delivery is not configured', async () => {
      emailService.isDeliveryConfigured.mockReturnValueOnce(false);

      await expect(service.onboardSchool(validDto)).rejects.toThrow(
        /Public school onboarding is currently disabled pending email delivery verification/,
      );
    });

    it('should throw BadRequestException if public registration lacks admin credentials', async () => {
      const incompleteDto = { ...validDto, adminEmail: undefined };

      await expect(service.onboardSchool(incompleteDto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw ConflictException on duplicate school slug', async () => {
      prisma.school.findUnique.mockResolvedValueOnce({
        id: 'existing-school-id',
        slug: 'saint-jude-college',
      });

      await expect(service.onboardSchool(validDto)).rejects.toThrow(
        /already exists. Please choose a different slug/,
      );
    });

    it('should throw ConflictException if admin email already belongs to an existing user', async () => {
      prisma.school.findUnique.mockResolvedValueOnce(null);
      prisma.user.findUnique.mockResolvedValueOnce({
        id: 'existing-user-id',
        email: 'admin@saintjude.edu',
      });

      await expect(service.onboardSchool(validDto)).rejects.toThrow(
        /An account with this email address already exists. Please log in before creating or claiming a school/,
      );
    });

    it('should throw UnauthorizedException if authenticated user does not exist or is disabled', async () => {
      prisma.school.findUnique.mockResolvedValueOnce(null);
      prisma.user.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.onboardSchool(validDto, 'non-existent-user-id'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should onboard new school with unverified admin: creates user, school, membership as INVITED, dispatches verification email', async () => {
      prisma.school.findUnique.mockResolvedValueOnce(null);
      prisma.user.findUnique.mockResolvedValueOnce(null);

      const createdUser = {
        id: 'user-uuid-1',
        email: 'admin@saintjude.edu',
        fullName: 'Jude Administrator',
        phone: null,
        avatarUrl: null,
        isActive: true,
        isPlatformAdmin: false,
        isEmailVerified: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const createdSchool = {
        id: 'school-uuid-1',
        name: 'Saint Jude College',
        slug: 'saint-jude-college',
        status: SchoolStatus.ACTIVE,
      };

      const createdMembership = {
        id: 'membership-uuid-1',
        userId: createdUser.id,
        schoolId: createdSchool.id,
        role: SchoolRole.SCHOOL_ADMIN,
        status: MembershipStatus.INVITED,
      };

      prisma.user.create.mockResolvedValueOnce(createdUser);
      prisma.school.create.mockResolvedValueOnce(createdSchool);
      prisma.schoolMembership.create.mockResolvedValueOnce(createdMembership);

      const result = await service.onboardSchool(validDto);

      expect(passwordService.hashPassword).toHaveBeenCalledWith('Password123456!');
      expect(prisma.schoolMembership.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          role: SchoolRole.SCHOOL_ADMIN,
          status: MembershipStatus.INVITED, // Pending email verification
        }),
      });

      expect(emailService.createVerificationToken).toHaveBeenCalledWith(
        createdUser.id,
        24,
        createdMembership.id,
      );
      expect(emailService.sendVerificationEmail).toHaveBeenCalledWith(
        createdUser.email,
        'raw-token-123',
      );

      expect(auditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'SCHOOL_ONBOARDED',
          entityType: 'School',
          entityId: createdSchool.id,
        }),
      );

      expect(result.membershipId).toBe(createdMembership.id);
      expect(result.role).toBe(SchoolRole.SCHOOL_ADMIN);
      expect(result.isEmailVerified).toBe(false);
      expect(result.message).toContain('Please check your email to verify');
    });

    it('should onboard school with verified authenticated user: membership is immediately ACTIVE without re-hashing password', async () => {
      prisma.school.findUnique.mockResolvedValueOnce(null);

      const authenticatedUser = {
        id: 'user-uuid-verified',
        email: 'verified@admin.edu',
        fullName: 'Verified Administrator',
        isActive: true,
        isPlatformAdmin: false,
        isEmailVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      prisma.user.findUnique.mockResolvedValueOnce(authenticatedUser);

      const createdSchool = {
        id: 'school-uuid-2',
        name: 'Saint Jude College',
        slug: 'saint-jude-college',
        status: SchoolStatus.ACTIVE,
      };

      const createdMembership = {
        id: 'membership-uuid-2',
        userId: authenticatedUser.id,
        schoolId: createdSchool.id,
        role: SchoolRole.SCHOOL_ADMIN,
        status: MembershipStatus.ACTIVE,
      };

      prisma.school.create.mockResolvedValueOnce(createdSchool);
      prisma.schoolMembership.create.mockResolvedValueOnce(createdMembership);

      const result = await service.onboardSchool(validDto, authenticatedUser.id);

      expect(passwordService.hashPassword).not.toHaveBeenCalled(); // Preserves existing credentials
      expect(prisma.user.create).not.toHaveBeenCalled();

      expect(prisma.schoolMembership.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: authenticatedUser.id,
          role: SchoolRole.SCHOOL_ADMIN,
          status: MembershipStatus.ACTIVE,
        }),
      });

      expect(emailService.sendVerificationEmail).not.toHaveBeenCalled();
      expect(result.isEmailVerified).toBe(true);
      expect(result.message).toContain('Administrator account is active');
    });
  });
});
