import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtStrategy } from './jwt.strategy';
import { UsersService } from '../../users/users.service';
import { SessionService } from '../session.service';

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;
  let usersService: {
    findById: ReturnType<typeof jest.fn>;
  };
  let sessionService: {
    isSessionFamilyActive: ReturnType<typeof jest.fn>;
  };

  const mockUser = {
    id: 'user-uuid-1',
    email: 'user@example.com',
    fullName: 'Test User',
    isActive: true,
    isPlatformAdmin: false,
  };

  beforeEach(async () => {
    usersService = {
      findById: jest.fn(),
    };

    sessionService = {
      isSessionFamilyActive: jest.fn(),
    };

    const configService = {
      get: jest.fn((key: string) => {
        if (key === 'JWT_SECRET')
          return 'super_secret_jwt_key_at_least_32_chars!';
        return null;
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtStrategy,
        { provide: UsersService, useValue: usersService },
        { provide: SessionService, useValue: sessionService },
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    strategy = module.get<JwtStrategy>(JwtStrategy);
  });

  it('should be defined', () => {
    expect(strategy).toBeDefined();
  });

  describe('validate', () => {
    const validPayload = {
      sub: mockUser.id,
      sid: 'family-uuid-1',
      iat: 1700000000,
      exp: 1700000900,
    };

    it('should validate and return user with sessionId when user is active and session family belongs to user (F-01)', async () => {
      usersService.findById.mockResolvedValue(mockUser);
      sessionService.isSessionFamilyActive.mockResolvedValue(true);

      const result = await strategy.validate(validPayload);

      expect(usersService.findById).toHaveBeenCalledWith(mockUser.id);
      expect(sessionService.isSessionFamilyActive).toHaveBeenCalledWith(
        'family-uuid-1',
        mockUser.id,
      );
      expect(result.id).toBe(mockUser.id);
      expect(result.sessionId).toBe('family-uuid-1');
    });

    it('should reject when session family does not belong to the user (F-01 Cross-user rejection)', async () => {
      usersService.findById.mockResolvedValue(mockUser);
      // isSessionFamilyActive returns false because family belongs to a different userId in DB
      sessionService.isSessionFamilyActive.mockResolvedValue(false);

      await expect(strategy.validate(validPayload)).rejects.toThrow(
        /Session has been revoked or expired/,
      );
      expect(sessionService.isSessionFamilyActive).toHaveBeenCalledWith(
        'family-uuid-1',
        mockUser.id,
      );
    });

    it('should reject when user does not exist', async () => {
      usersService.findById.mockResolvedValue(null);

      await expect(strategy.validate(validPayload)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should reject when user is disabled', async () => {
      usersService.findById.mockResolvedValue({
        ...mockUser,
        isActive: false,
      });

      await expect(strategy.validate(validPayload)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should reject when session family has been revoked (preventing reuse of issued access tokens)', async () => {
      usersService.findById.mockResolvedValue(mockUser);
      sessionService.isSessionFamilyActive.mockResolvedValue(false); // Revoked or expired

      await expect(strategy.validate(validPayload)).rejects.toThrow(
        /Session has been revoked or expired/,
      );
    });
  });
});
