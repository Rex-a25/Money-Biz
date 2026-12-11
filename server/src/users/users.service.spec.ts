import { jest, describe, it, expect, beforeEach } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { User, ThemePreference } from '@prisma/client';
import { UsersService } from './users.service';
import { PasswordService } from './password.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserProfileDto } from './dto/update-user-profile.dto';
import { ChangePasswordDto } from './dto/change-password.dto';

describe('UsersService', () => {
  let service: UsersService;
  let prisma: {
    user: {
      findUnique: ReturnType<typeof jest.fn>;
      findFirst: ReturnType<typeof jest.fn>;
      create: ReturnType<typeof jest.fn>;
      update: ReturnType<typeof jest.fn>;
    };
    session: {
      updateMany: ReturnType<typeof jest.fn>;
    };
    $transaction: ReturnType<typeof jest.fn>;
  };
  let passwordService: {
    hashPassword: ReturnType<typeof jest.fn>;
    comparePassword: ReturnType<typeof jest.fn>;
  };

  const mockDbUser: User = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    email: 'test@example.com',
    passwordHash:
      '$2b$12$e8j.K2r2m9vXy5u8u7h5z.V/j7u6w5x4y3z2a1b0c9d8e7f6g5h4i',
    fullName: 'Test User',
    phone: '+2348012345678',
    avatarUrl: 'https://example.com/avatar.jpg',
    isActive: true,
    isPlatformAdmin: false,
    isEmailVerified: true,
    themePreference: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  };

  beforeEach(async () => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      session: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn(async (arg: any) => {
        if (Array.isArray(arg)) {
          return Promise.all(arg);
        }
        if (typeof arg === 'function') {
          return arg(prisma);
        }
        return arg;
      }),
    };

    passwordService = {
      hashPassword: jest.fn(),
      comparePassword: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
        {
          provide: PasswordService,
          useValue: passwordService,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('normalizeEmail', () => {
    it('should trim and lowercase email addresses', () => {
      const email = '  Admin.User@EXAMPLE.COM  ';
      expect(service.normalizeEmail(email)).toBe('admin.user@example.com');
    });
  });

  describe('checkUserIsActive', () => {
    it('should return true when user is active', () => {
      expect(service.checkUserIsActive({ isActive: true })).toBe(true);
    });

    it('should throw UnauthorizedException when user is inactive', () => {
      expect(() => service.checkUserIsActive({ isActive: false })).toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('findById', () => {
    it('should return safe user (omitting passwordHash) if user exists', async () => {
      prisma.user.findUnique.mockResolvedValue(mockDbUser);

      const result = await service.findById(mockDbUser.id);

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: mockDbUser.id },
      });
      expect(result).toBeDefined();
      expect(result?.id).toBe(mockDbUser.id);
      expect(result?.email).toBe(mockDbUser.email);
      expect((result as any)?.passwordHash).toBeUndefined();
    });

    it('should return null if user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      const result = await service.findById('non-existent-id');

      expect(result).toBeNull();
    });
  });

  describe('findByEmail', () => {
    it('should normalize email and query case-insensitively, returning safe user', async () => {
      prisma.user.findFirst.mockResolvedValue(mockDbUser);

      const result = await service.findByEmail('  TEST@Example.com ');

      expect(prisma.user.findFirst).toHaveBeenCalledWith({
        where: {
          email: {
            equals: 'test@example.com',
            mode: 'insensitive',
          },
        },
      });
      expect(result).toBeDefined();
      expect(result?.email).toBe('test@example.com');
      expect((result as any)?.passwordHash).toBeUndefined();
    });

    it('should return null if user not found by email', async () => {
      prisma.user.findFirst.mockResolvedValue(null);

      const result = await service.findByEmail('unknown@example.com');

      expect(result).toBeNull();
    });
  });

  describe('findAuthUserByEmail', () => {
    it('should return full user entity case-insensitively for internal auth validation', async () => {
      prisma.user.findFirst.mockResolvedValue(mockDbUser);

      const result = await service.findAuthUserByEmail(' TEST@example.com ');

      expect(prisma.user.findFirst).toHaveBeenCalledWith({
        where: {
          email: {
            equals: 'test@example.com',
            mode: 'insensitive',
          },
        },
      });
      expect(result).toBeDefined();
      expect(result?.passwordHash).toBe(mockDbUser.passwordHash);
    });
  });

  describe('create', () => {
    const createUserDto: CreateUserDto = {
      email: '  New.User@Example.Com ',
      password: 'PlainPassword1234!',
      fullName: 'New User',
      phone: '+2348099999999',
    };

    it('should create a user, hash password, force isPlatformAdmin false, and return SafeUser', async () => {
      prisma.user.findFirst.mockResolvedValue(null);
      passwordService.hashPassword.mockResolvedValue('hashed_pw_mock');

      const createdUserEntity: User = {
        ...mockDbUser,
        id: 'new-uuid',
        email: 'new.user@example.com',
        passwordHash: 'hashed_pw_mock',
        fullName: 'New User',
        phone: '+2348099999999',
        isPlatformAdmin: false,
        isActive: true,
      };
      prisma.user.create.mockResolvedValue(createdUserEntity);

      const result = await service.create(createUserDto);

      expect(prisma.user.findFirst).toHaveBeenCalledWith({
        where: {
          email: {
            equals: 'new.user@example.com',
            mode: 'insensitive',
          },
        },
      });
      expect(passwordService.hashPassword).toHaveBeenCalledWith(
        'PlainPassword1234!',
      );
      expect(prisma.user.create).toHaveBeenCalledWith({
        data: {
          email: 'new.user@example.com',
          passwordHash: 'hashed_pw_mock',
          fullName: 'New User',
          phone: '+2348099999999',
          avatarUrl: null,
          isActive: true,
          isPlatformAdmin: false,
        },
      });
      expect(result.id).toBe('new-uuid');
      expect((result as any).passwordHash).toBeUndefined();
      expect(result.isPlatformAdmin).toBe(false);
    });

    it('should throw ConflictException if email is already registered (case-insensitive check)', async () => {
      prisma.user.findFirst.mockResolvedValue(mockDbUser);

      await expect(service.create(createUserDto)).rejects.toThrow(
        ConflictException,
      );
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('should catch concurrent duplicate creation race condition (Prisma P2002) and throw ConflictException', async () => {
      prisma.user.findFirst.mockResolvedValue(null);
      passwordService.hashPassword.mockResolvedValue('hashed_pw_mock');
      prisma.user.create.mockRejectedValue({ code: 'P2002' });

      await expect(service.create(createUserDto)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('updateProfile', () => {
    const updateDto: UpdateUserProfileDto = {
      fullName: 'Updated Name',
      phone: '+2348011112222',
      avatarUrl: 'https://new-avatar.com/pic.png',
    };

    it('should update allowed profile fields and return SafeUser', async () => {
      prisma.user.findUnique.mockResolvedValue(mockDbUser);
      const updatedUserEntity: User = {
        ...mockDbUser,
        fullName: 'Updated Name',
        phone: '+2348011112222',
        avatarUrl: 'https://new-avatar.com/pic.png',
      };
      prisma.user.update.mockResolvedValue(updatedUserEntity);

      const result = await service.updateProfile(mockDbUser.id, updateDto);

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: mockDbUser.id },
        data: {
          fullName: 'Updated Name',
          phone: '+2348011112222',
          avatarUrl: 'https://new-avatar.com/pic.png',
        },
      });
      expect(result.fullName).toBe('Updated Name');
      expect((result as any).passwordHash).toBeUndefined();
    });

    it('should strictly ignore attempts to update unauthorized fields (defense-in-depth)', async () => {
      prisma.user.findUnique.mockResolvedValue(mockDbUser);
      prisma.user.update.mockResolvedValue(mockDbUser);

      const maliciousPayload = {
        fullName: 'Updated Name',
        isPlatformAdmin: true,
        email: 'hacked@example.com',
        passwordHash: 'injected_hash',
      } as any;

      await service.updateProfile(mockDbUser.id, maliciousPayload);

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: mockDbUser.id },
        data: {
          fullName: 'Updated Name',
        },
      });
    });

    it('should throw NotFoundException if user to update does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.updateProfile('unknown-id', updateDto),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw UnauthorizedException if user account is disabled', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...mockDbUser,
        isActive: false,
      });

      await expect(
        service.updateProfile(mockDbUser.id, updateDto),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('updatePassword', () => {
    const changePasswordDto: ChangePasswordDto = {
      currentPassword: 'CurrentPassword123!',
      newPassword: 'NewValidPassword1234!',
    };

    it('should update password and invalidate all sessions transactionally when current password matches', async () => {
      prisma.user.findUnique.mockResolvedValue(mockDbUser);
      passwordService.comparePassword.mockResolvedValue(true);
      passwordService.hashPassword.mockResolvedValue('new_hashed_pw');
      prisma.user.update.mockReturnValue('updated_user_promise' as any);
      prisma.session.updateMany.mockReturnValue(
        'revoked_sessions_promise' as any,
      );

      await service.updatePassword(mockDbUser.id, changePasswordDto);

      expect(passwordService.comparePassword).toHaveBeenCalledWith(
        'CurrentPassword123!',
        mockDbUser.passwordHash,
      );
      expect(passwordService.hashPassword).toHaveBeenCalledWith(
        'NewValidPassword1234!',
      );
      expect(prisma.$transaction).toHaveBeenCalled();
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: mockDbUser.id },
        data: { passwordHash: 'new_hashed_pw' },
      });
      expect(prisma.session.updateMany).toHaveBeenCalledWith({
        where: { userId: mockDbUser.id, isRevoked: false },
        data: { isRevoked: true, revokedAt: expect.any(Date) },
      });
    });

    it('should throw NotFoundException if user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.updatePassword('unknown-id', changePasswordDto),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw UnauthorizedException if user account is disabled', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...mockDbUser,
        isActive: false,
      });

      await expect(
        service.updatePassword(mockDbUser.id, changePasswordDto),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException if current password does not match', async () => {
      prisma.user.findUnique.mockResolvedValue(mockDbUser);
      passwordService.comparePassword.mockResolvedValue(false);

      await expect(
        service.updatePassword(mockDbUser.id, changePasswordDto),
      ).rejects.toThrow(UnauthorizedException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });

  describe('setActiveStatus', () => {
    it('should deactivate user and revoke sessions transactionally when isActive is false', async () => {
      prisma.user.findUnique.mockResolvedValue(mockDbUser);
      prisma.user.update.mockReturnValue({
        ...mockDbUser,
        isActive: false,
      } as any);
      prisma.session.updateMany.mockReturnValue({ count: 1 } as any);

      const result = await service.setActiveStatus(mockDbUser.id, false);

      expect(prisma.$transaction).toHaveBeenCalled();
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: mockDbUser.id },
        data: { isActive: false },
      });
      expect(prisma.session.updateMany).toHaveBeenCalledWith({
        where: { userId: mockDbUser.id, isRevoked: false },
        data: { isRevoked: true, revokedAt: expect.any(Date) },
      });
      expect(result.isActive).toBe(false);
      expect((result as any).passwordHash).toBeUndefined();
    });

    it('should reactivate user without revoking sessions when isActive is true', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...mockDbUser,
        isActive: false,
      });
      prisma.user.update.mockResolvedValue({ ...mockDbUser, isActive: true });

      const result = await service.setActiveStatus(mockDbUser.id, true);

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: mockDbUser.id },
        data: { isActive: true },
      });
      expect(result.isActive).toBe(true);
      expect((result as any).passwordHash).toBeUndefined();
    });

    it('should throw NotFoundException if user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.setActiveStatus('unknown-id', false),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateThemePreference', () => {
    it('should successfully update theme preference to DARK', async () => {
      prisma.user.findUnique.mockResolvedValue(mockDbUser);
      prisma.user.update.mockResolvedValue({
        ...mockDbUser,
        themePreference: ThemePreference.DARK,
      });

      const result = await service.updateThemePreference(
        mockDbUser.id,
        ThemePreference.DARK,
      );

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: mockDbUser.id },
      });
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: mockDbUser.id },
        data: { themePreference: ThemePreference.DARK },
      });
      expect(result.themePreference).toBe(ThemePreference.DARK);
      expect((result as any).passwordHash).toBeUndefined();
    });

    it('should throw UnauthorizedException if user account is disabled', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...mockDbUser,
        isActive: false,
      });

      await expect(
        service.updateThemePreference(mockDbUser.id, ThemePreference.LIGHT),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw NotFoundException if user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.updateThemePreference('unknown-id', ThemePreference.LIGHT),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
