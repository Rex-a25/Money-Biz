import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { EmailService } from '../email/email.service';
import { CsrfOriginGuard } from './guards/csrf-origin.guard';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: {
    login: ReturnType<typeof jest.fn>;
    refresh: ReturnType<typeof jest.fn>;
    logout: ReturnType<typeof jest.fn>;
    logoutAll: ReturnType<typeof jest.fn>;
    getMe: ReturnType<typeof jest.fn>;
    registerSchool: ReturnType<typeof jest.fn>;
  };
  let configService: {
    get: ReturnType<typeof jest.fn>;
  };
  let emailService: {
    verifyEmailToken: ReturnType<typeof jest.fn>;
    resendVerificationEmail: ReturnType<typeof jest.fn>;
  };

  const mockResponse = () => {
    const res: any = {};
    res.cookie = jest.fn().mockReturnValue(res);
    res.clearCookie = jest.fn().mockReturnValue(res);
    return res;
  };

  const mockRequest = (overrides: any = {}) => ({
    headers: {
      'user-agent': 'Jest-Agent/1.0',
    },
    ip: '127.0.0.1',
    cookies: {},
    ...overrides,
  });

  beforeEach(async () => {
    authService = {
      login: jest.fn(),
      refresh: jest.fn(),
      logout: jest.fn(),
      logoutAll: jest.fn(),
      getMe: jest.fn(),
      registerSchool: jest.fn(),
    };

    configService = {
      get: jest.fn((key: string) => {
        if (key === 'NODE_ENV') return 'development';
        if (key === 'COOKIE_SAME_SITE') return 'lax';
        if (key === 'FRONTEND_URL') return 'http://localhost:5173';
        return null;
      }),
    };

    emailService = {
      verifyEmailToken: jest.fn().mockResolvedValue({ success: true, userId: 'user-1' }),
      resendVerificationEmail: jest.fn().mockResolvedValue({ message: 'Sent' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: authService },
        { provide: ConfigService, useValue: configService },
        { provide: EmailService, useValue: emailService },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('Cookie Configuration (F-02 Hardening)', () => {
    it('should configure development cookie with SameSite=Lax and Secure=false', () => {
      configService.get.mockImplementation((k: string) => {
        if (k === 'NODE_ENV') return 'development';
        if (k === 'COOKIE_SAME_SITE') return 'lax';
        return null;
      });

      const options = controller.getRefreshCookieOptions(false);
      expect(options.httpOnly).toBe(true);
      expect(options.secure).toBe(false);
      expect(options.sameSite).toBe('lax');
      expect(options.path).toBe('/auth');
      expect(options.maxAge).toBe(7 * 24 * 60 * 60 * 1000);
    });

    it('should force Secure=true in production environment regardless of COOKIE_SECURE', () => {
      configService.get.mockImplementation((k: string) => {
        if (k === 'NODE_ENV') return 'production';
        if (k === 'COOKIE_SAME_SITE') return 'lax';
        return null;
      });

      const options = controller.getRefreshCookieOptions(false);
      expect(options.secure).toBe(true);
      expect(options.httpOnly).toBe(true);
    });

    it('should force Secure=true when SameSite=None even in development (RFC 6265bis)', () => {
      configService.get.mockImplementation((k: string) => {
        if (k === 'NODE_ENV') return 'development';
        if (k === 'COOKIE_SAME_SITE') return 'none';
        return null;
      });

      const options = controller.getRefreshCookieOptions(false);
      expect(options.sameSite).toBe('none');
      expect(options.secure).toBe(true); // Must be forced true!
    });

    it('should ensure clearRefreshCookie uses identical Path, SameSite, Secure and Domain attributes', () => {
      configService.get.mockImplementation((k: string) => {
        if (k === 'NODE_ENV') return 'production';
        if (k === 'COOKIE_SAME_SITE') return 'lax';
        if (k === 'COOKIE_DOMAIN') return '.bizpilot.com';
        return null;
      });

      const setOptions = controller.getRefreshCookieOptions(false);
      const clearOptions = controller.getRefreshCookieOptions(true);

      expect(clearOptions.path).toBe(setOptions.path);
      expect(clearOptions.sameSite).toBe(setOptions.sameSite);
      expect(clearOptions.secure).toBe(setOptions.secure);
      expect(clearOptions.domain).toBe(setOptions.domain);
      expect(clearOptions.maxAge).toBeUndefined(); // Clearing options does not set maxAge
    });
  });

  describe('login', () => {
    it('should authenticate, set HttpOnly cookie, and return token and user', async () => {
      const res = mockResponse();
      const req = mockRequest();
      authService.login.mockResolvedValue({
        accessToken: 'access_jwt',
        user: { id: 'user-1', email: 'test@example.com' },
        rawRefreshToken: 'raw_refresh_hex',
      });

      const result = await controller.login(
        { email: 'test@example.com', password: 'ValidPassword123!' },
        req as any,
        res,
      );

      expect(authService.login).toHaveBeenCalled();
      expect(res.cookie).toHaveBeenCalledWith(
        'bizpilot_refresh_token',
        'raw_refresh_hex',
        expect.objectContaining({
          httpOnly: true,
          path: '/auth',
          sameSite: 'lax',
        }),
      );
      expect(result.accessToken).toBe('access_jwt');
      expect(result.user.email).toBe('test@example.com');
    });
  });

  describe('refresh', () => {
    it('should rotate token and update cookie when valid cookie is present', async () => {
      const res = mockResponse();
      const req = mockRequest({
        cookies: { bizpilot_refresh_token: 'existing_raw_token' },
      });
      authService.refresh.mockResolvedValue({
        accessToken: 'new_access_jwt',
        newRawRefreshToken: 'rotated_raw_token',
      });

      const result = await controller.refresh(req as any, res);

      expect(authService.refresh).toHaveBeenCalledWith(
        'existing_raw_token',
        expect.any(Object),
      );
      expect(res.cookie).toHaveBeenCalledWith(
        'bizpilot_refresh_token',
        'rotated_raw_token',
        expect.objectContaining({
          httpOnly: true,
          path: '/auth',
        }),
      );
      expect(result.accessToken).toBe('new_access_jwt');
    });

    it('should throw UnauthorizedException if refresh cookie is missing', async () => {
      const res = mockResponse();
      const req = mockRequest({ cookies: {} });

      await expect(controller.refresh(req as any, res)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('logout and logoutAll', () => {
    it('should call logout and clear refresh cookie', async () => {
      const res = mockResponse();
      const req = mockRequest({
        cookies: { bizpilot_refresh_token: 'token_to_logout' },
      });

      const result = await controller.logout(req as any, res, 'session-id-1');

      expect(authService.logout).toHaveBeenCalledWith(
        'token_to_logout',
        'session-id-1',
      );
      expect(res.clearCookie).toHaveBeenCalledWith(
        'bizpilot_refresh_token',
        expect.objectContaining({
          httpOnly: true,
          path: '/auth',
        }),
      );
      expect(result.message).toBe('Logged out successfully');
    });

    it('should call logoutAll and clear refresh cookie', async () => {
      const res = mockResponse();

      const result = await controller.logoutAll('user-id-1', res);

      expect(authService.logoutAll).toHaveBeenCalledWith('user-id-1');
      expect(res.clearCookie).toHaveBeenCalledWith(
        'bizpilot_refresh_token',
        expect.any(Object),
      );
      expect(result.message).toBe('All sessions terminated successfully');
    });
  });

  describe('getMe', () => {
    it('should return user profile and memberships', async () => {
      authService.getMe.mockResolvedValue({
        user: { id: 'user-1', email: 'test@example.com' },
        memberships: [{ schoolId: 'school-1', role: 'ADMIN' }],
      });

      const result = await controller.getMe('user-1');

      expect(authService.getMe).toHaveBeenCalledWith('user-1');
      expect(result.user.id).toBe('user-1');
      expect(result.memberships).toHaveLength(1);
    });
  });

describe('CsrfOriginGuard', () => {
  let guard: CsrfOriginGuard;
  let configService: {
    get: ReturnType<typeof jest.fn>;
  };

  beforeEach(() => {
    configService = {
      get: jest.fn((k: string) => {
        if (k === 'FRONTEND_URL')
          return 'http://localhost:5173,https://app.bizpilot.com';
        return null;
      }),
    };
    guard = new CsrfOriginGuard(configService as any);
  });

  it('should allow matching Origin header', () => {
    const context: any = {
      switchToHttp: () => ({
        getRequest: () => ({
          method: 'POST',
          headers: { origin: 'http://localhost:5173' },
        }),
      }),
    };

    expect(guard.canActivate(context)).toBe(true);
  });

  it('should reject non-matching Origin header', () => {
    const context: any = {
      switchToHttp: () => ({
        getRequest: () => ({
          method: 'POST',
          headers: { origin: 'http://evil-attacker.com' },
        }),
      }),
    };

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('should reject requests with missing Origin and missing Referer when anti-CSRF headers are absent', () => {
    const context: any = {
      switchToHttp: () => ({
        getRequest: () => ({
          method: 'POST',
          headers: {}, // No origin, no referer, no custom headers
        }),
      }),
    };

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('should allow requests with custom anti-CSRF headers when Origin is absent', () => {
    const context: any = {
      switchToHttp: () => ({
        getRequest: () => ({
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-requested-with': 'XMLHttpRequest',
          },
        }),
      }),
    };

    expect(guard.canActivate(context)).toBe(true);
  });
});

describe('Email Verification Endpoints', () => {
    it('should delegate email token verification to emailService', async () => {
      const res = await controller.verifyEmail({ token: 'test-raw-token-123' });
      expect(emailService.verifyEmailToken).toHaveBeenCalledWith('test-raw-token-123');
      expect(res).toEqual({ success: true, userId: 'user-1' });
    });

    it('should delegate resend verification to emailService', async () => {
      const res = await controller.resendVerification({ email: 'user@example.com' });
      expect(emailService.resendVerificationEmail).toHaveBeenCalledWith('user@example.com');
      expect(res).toEqual({ message: 'Sent' });
    });
  });
});
