import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import {
  UnauthorizedException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { PasswordService } from '../users/password.service';
import { SessionService } from './session.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AuthService', () => {
  let service: AuthService;
  let usersService: {
    normalizeEmail: ReturnType<typeof jest.fn>;
    findAuthUserByEmail: ReturnType<typeof jest.fn>;
    findById: ReturnType<typeof jest.fn>;
    findByEmail: ReturnType<typeof jest.fn>;
  };
  let passwordService: {
    comparePassword: ReturnType<typeof jest.fn>;
    hashPassword: ReturnType<typeof jest.fn>;
  };
  let sessionService: {
    createSession: ReturnType<typeof jest.fn>;
    verifyAndRotateToken: ReturnType<typeof jest.fn>;
    revokeSessionFamily: ReturnType<typeof jest.fn>;
    revokeAllUserSessions: ReturnType<typeof jest.fn>;
    hashToken: ReturnType<typeof jest.fn>;
    generateRawToken: ReturnType<typeof jest.fn>;
    getExpirationDate: ReturnType<typeof jest.fn>;
  };
  let jwtService: {
    sign: ReturnType<typeof jest.fn>;
  };
  let configService: {
    get: ReturnType<typeof jest.fn>;
  };
  let prisma: {
    session: {
      findUnique: ReturnType<typeof jest.fn>;
    };
    school: {
      findUnique: ReturnType<typeof jest.fn>;
    };
    schoolMembership: {
      findMany: ReturnType<typeof jest.fn>;
    };
    $transaction: ReturnType<typeof jest.fn>;
  };

  const mockUser = {
    id: 'user-uuid-1',
    email: 'admin@school.edu',
    passwordHash: '$2b$12$somevalidhashhere',
    fullName: 'Admin User',
    phone: null,
    avatarUrl: null,
    isActive: true,
    isPlatformAdmin: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    usersService = {
      normalizeEmail: jest.fn((e: string) => e.trim().toLowerCase()),
      findAuthUserByEmail: jest.fn(),
      findById: jest.fn(),
      findByEmail: jest.fn(),
    };

    passwordService = {
      comparePassword: jest.fn(),
      hashPassword: jest.fn(),
    };

    sessionService = {
      createSession: jest.fn(),
      verifyAndRotateToken: jest.fn(),
      revokeSessionFamily: jest.fn(),
      revokeAllUserSessions: jest.fn(),
      hashToken: jest.fn((t: string) => `hash_${t}`),
      generateRawToken: jest.fn(() => 'new_raw_token_64_chars'),
      getExpirationDate: jest.fn(() => new Date(Date.now() + 604800000)),
    };

    jwtService = {
      sign: jest.fn(() => 'mock_access_token_jwt'),
    };

    configService = {
      get: jest.fn((key: string) => {
        if (key === 'JWT_SECRET')
          return 'super_secret_jwt_key_at_least_32_chars!';
        if (key === 'ENABLE_PUBLIC_SCHOOL_REGISTRATION') return 'false';
        return null;
      }),
    };

    prisma = {
      session: {
        findUnique: jest.fn(),
      },
      school: {
        findUnique: jest.fn(),
      },
      schoolMembership: {
        findMany: jest.fn(),
      },
      $transaction: jest.fn(async (cb: any) => {
        if (typeof cb === 'function') {
          return cb(prisma);
        }
        return cb;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: usersService },
        { provide: PasswordService, useValue: passwordService },
        { provide: SessionService, useValue: sessionService },
        { provide: JwtService, useValue: jwtService },
        { provide: ConfigService, useValue: configService },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('login', () => {
    it('should authenticate valid user, create session, sign JWT, and return SafeUser', async () => {
      usersService.findAuthUserByEmail.mockResolvedValue(mockUser);
      passwordService.comparePassword.mockResolvedValue(true);
      sessionService.createSession.mockResolvedValue({
        session: { family: 'family-uuid-1' },
        rawRefreshToken: 'raw_refresh_token_hex',
      });

      const result = await service.login({
        email: '  Admin@School.Edu ',
        password: 'ValidPassword123!',
      });

      expect(usersService.normalizeEmail).toHaveBeenCalledWith(
        '  Admin@School.Edu ',
      );
      expect(usersService.findAuthUserByEmail).toHaveBeenCalledWith(
        'admin@school.edu',
      );
      expect(passwordService.comparePassword).toHaveBeenCalledWith(
        'ValidPassword123!',
        mockUser.passwordHash,
      );
      expect(sessionService.createSession).toHaveBeenCalledWith(
        mockUser.id,
        undefined,
        undefined,
      );
      expect(jwtService.sign).toHaveBeenCalledWith({
        sub: mockUser.id,
        sid: 'family-uuid-1',
      });
      expect(result.accessToken).toBe('mock_access_token_jwt');
      expect((result.user as any).passwordHash).toBeUndefined();
      expect(result.rawRefreshToken).toBe('raw_refresh_token_hex');
    });

    it('should perform dummy bcrypt comparison when user does not exist to prevent timing attacks', async () => {
      usersService.findAuthUserByEmail.mockResolvedValue(null);
      passwordService.comparePassword.mockResolvedValue(false);

      await expect(
        service.login({
          email: 'unknown@school.edu',
          password: 'SomePassword123!',
        }),
      ).rejects.toThrow(UnauthorizedException);

      // Verify dummy comparison ran against dummy hash
      expect(passwordService.comparePassword).toHaveBeenCalledWith(
        'SomePassword123!',
        expect.stringMatching(/^\$2[ab]\$12\$/),
      );
    });

    it('should reject disabled user accounts with UnauthorizedException', async () => {
      usersService.findAuthUserByEmail.mockResolvedValue({
        ...mockUser,
        isActive: false,
      });

      await expect(
        service.login({
          email: 'admin@school.edu',
          password: 'ValidPassword123!',
        }),
      ).rejects.toThrow(/disabled/);
    });

    it('should reject invalid passwords with generic UnauthorizedException', async () => {
      usersService.findAuthUserByEmail.mockResolvedValue(mockUser);
      passwordService.comparePassword.mockResolvedValue(false);

      await expect(
        service.login({
          email: 'admin@school.edu',
          password: 'WrongPassword123!',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('refresh', () => {
    it('should rotate session and return fresh access token', async () => {
      sessionService.verifyAndRotateToken.mockResolvedValue({
        newRawRefreshToken: 'rotated_raw_token',
        user: mockUser,
        family: 'family-uuid-1',
      });

      const result = await service.refresh('current_raw_token');

      expect(sessionService.verifyAndRotateToken).toHaveBeenCalledWith(
        'current_raw_token',
        undefined,
      );
      expect(jwtService.sign).toHaveBeenCalledWith({
        sub: mockUser.id,
        sid: 'family-uuid-1',
      });
      expect(result.accessToken).toBe('mock_access_token_jwt');
      expect(result.newRawRefreshToken).toBe('rotated_raw_token');
    });
  });

  describe('logout and logoutAll', () => {
    it('should revoke session family on logout by token', async () => {
      prisma.session.findUnique.mockResolvedValue({
        family: 'target-family',
      });

      await service.logout('raw_token');

      expect(sessionService.revokeSessionFamily).toHaveBeenCalledWith(
        'target-family',
      );
    });

    it('should revoke all user sessions on logoutAll', async () => {
      await service.logoutAll(mockUser.id);

      expect(sessionService.revokeAllUserSessions).toHaveBeenCalledWith(
        mockUser.id,
      );
    });
  });

  describe('getMe', () => {
    it('should return safe user and active school memberships', async () => {
      usersService.findById.mockResolvedValue(mockUser);
      prisma.schoolMembership.findMany.mockResolvedValue([
        {
          schoolId: 'school-1',
          role: 'SCHOOL_ADMIN',
          status: 'ACTIVE',
          school: { name: 'Springfield High' },
        },
      ]);

      const result = await service.getMe(mockUser.id);

      expect(result.user.id).toBe(mockUser.id);
      expect(result.memberships).toHaveLength(1);
      expect(result.memberships[0].schoolName).toBe('Springfield High');
    });
  });

  describe('registerSchool', () => {
    const registerDto = {
      schoolName: 'New Academy',
      slug: 'new-academy',
      contactEmail: 'contact@academy.edu',
      phone: '+2348011112222',
      adminFullName: 'Principal Skinner',
      adminEmail: 'principal@academy.edu',
      adminPassword: 'SecurePassword123!',
    };

    it('should restrict unverified public registration when flag is false', async () => {
      configService.get.mockReturnValue('false');

      await expect(service.registerSchool(registerDto)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should throw ConflictException if admin email already exists during registration', async () => {
      configService.get.mockImplementation((k: string) => {
        if (k === 'ENABLE_PUBLIC_SCHOOL_REGISTRATION') return 'true';
        return null;
      });

      usersService.findByEmail.mockResolvedValue(mockUser);

      await expect(service.registerSchool(registerDto)).rejects.toThrow(
        ConflictException,
      );
    });

    it('should execute transactional creation when public registration is enabled', async () => {
      configService.get.mockImplementation((k: string) => {
        if (k === 'ENABLE_PUBLIC_SCHOOL_REGISTRATION') return 'true';
        return null;
      });

      usersService.findByEmail.mockResolvedValue(null);
      prisma.school.findUnique.mockResolvedValue(null);
      passwordService.hashPassword.mockResolvedValue('hashed_pw');

      const mockCreatedSchool = {
        id: 'school-uuid',
        name: registerDto.schoolName,
        slug: registerDto.slug,
      };

      const mockCreatedUser = {
        ...mockUser,
        id: 'new-admin-uuid',
        email: registerDto.adminEmail,
      };

      (prisma as any).school = {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue(mockCreatedSchool),
      };
      (prisma as any).user = {
        create: jest.fn().mockResolvedValue(mockCreatedUser),
      };
      (prisma as any).schoolMembership = {
        create: jest.fn().mockResolvedValue({ id: 'membership-uuid' }),
      };
      (prisma as any).session = {
        create: jest.fn().mockResolvedValue({ id: 'session-uuid' }),
      };

      prisma.$transaction.mockImplementation(async (cb: any) => {
        return cb(prisma);
      });

      const result = await service.registerSchool(registerDto);

      expect(prisma.$transaction).toHaveBeenCalled();
      expect(result.school.slug).toBe(registerDto.slug);
      expect(result.user.id).toBe('new-admin-uuid');
      expect(result.accessToken).toBe('mock_access_token_jwt');
    });
  });
});
