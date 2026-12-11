import {
  Controller,
  Post,
  Get,
  Body,
  Req,
  Res,
  UseGuards,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { Throttle } from './decorators/throttle.decorator';
import { AuthService } from './auth.service';
import { EmailService } from '../email/email.service';
import { LoginDto } from './dto/login.dto';
import { RegisterSchoolDto } from './dto/register-school.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { ResendVerificationDto } from './dto/resend-verification.dto';
import { Public } from './decorators/public.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import { CsrfOriginGuard } from './guards/csrf-origin.guard';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
  ) {}

  getRefreshCookieOptions(isClearing: boolean = false): {
    httpOnly: boolean;
    secure: boolean;
    sameSite: 'lax' | 'strict' | 'none';
    path: string;
    maxAge?: number;
    domain?: string;
  } {
    const isProduction =
      this.configService.get<string>('NODE_ENV') === 'production';

    // SameSite=Lax remains default if unspecified or unrecognized
    let sameSite = (
      this.configService.get<string>('COOKIE_SAME_SITE') ?? 'lax'
    ).toLowerCase();
    if (!['lax', 'strict', 'none'].includes(sameSite)) {
      sameSite = 'lax';
    }

    // Production always requires Secure=true; SameSite=None always requires Secure=true
    const secure =
      isProduction ||
      sameSite === 'none' ||
      this.configService.get<string>('COOKIE_SECURE') === 'true';

    const cookieDomain = this.configService.get<string>('COOKIE_DOMAIN');

    const options: {
      httpOnly: boolean;
      secure: boolean;
      sameSite: 'lax' | 'strict' | 'none';
      path: string;
      maxAge?: number;
      domain?: string;
    } = {
      httpOnly: true,
      secure,
      sameSite: sameSite as 'lax' | 'strict' | 'none',
      path: '/auth',
      ...(cookieDomain ? { domain: cookieDomain } : {}),
    };

    if (!isClearing) {
      options.maxAge = 7 * 24 * 60 * 60 * 1000;
    }

    return options;
  }

  private setRefreshCookie(res: Response, rawToken: string): void {
    const options = this.getRefreshCookieOptions(false);
    res.cookie('bizpilot_refresh_token', rawToken, options);
  }

  private clearRefreshCookie(res: Response): void {
    const options = this.getRefreshCookieOptions(true);
    res.clearCookie('bizpilot_refresh_token', options);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() loginDto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const clientMetadata = {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    };

    const { accessToken, user, rawRefreshToken } = await this.authService.login(
      loginDto,
      clientMetadata,
    );

    this.setRefreshCookie(res, rawRefreshToken);

    return {
      accessToken,
      user,
    };
  }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @UseGuards(CsrfOriginGuard)
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const rawRefreshToken = req.cookies?.['bizpilot_refresh_token'];
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Refresh token cookie is missing');
    }

    const clientMetadata = {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    };

    const { accessToken, newRawRefreshToken } = await this.authService.refresh(
      rawRefreshToken,
      clientMetadata,
    );

    this.setRefreshCookie(res, newRawRefreshToken);

    return {
      accessToken,
    };
  }

  @UseGuards(CsrfOriginGuard)
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @CurrentUser('sessionId') sessionId?: string,
  ) {
    const rawRefreshToken = req.cookies?.['bizpilot_refresh_token'];
    await this.authService.logout(rawRefreshToken, sessionId);
    this.clearRefreshCookie(res);

    return {
      message: 'Logged out successfully',
    };
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  async logoutAll(
    @CurrentUser('id') userId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.authService.logoutAll(userId);
    this.clearRefreshCookie(res);

    return {
      message: 'All sessions terminated successfully',
    };
  }

  @Get('me')
  async getMe(@CurrentUser('id') userId: string) {
    return this.authService.getMe(userId);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('register-school')
  @HttpCode(HttpStatus.CREATED)
  async registerSchool(
    @Body() dto: RegisterSchoolDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const clientMetadata = {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    };

    const { accessToken, user, school, rawRefreshToken } =
      await this.authService.registerSchool(dto, clientMetadata);

    this.setRefreshCookie(res, rawRefreshToken);

    return {
      accessToken,
      user,
      school,
    };
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  async verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.emailService.verifyEmailToken(dto.token);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  async resendVerification(@Body() dto: ResendVerificationDto) {
    return this.emailService.resendVerificationEmail(dto.email);
  }
}
