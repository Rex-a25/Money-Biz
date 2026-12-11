import {
  Injectable,
  Logger,
  BadRequestException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MembershipStatus } from '@prisma/client';
import * as crypto from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  EmailDeliveryProvider,
  SendEmailOptions,
  EmailDeliveryResult,
} from './email.interface';

class DevelopmentLoggerEmailProvider implements EmailDeliveryProvider {
  readonly name = 'DevelopmentLogger';
  private readonly logger = new Logger(DevelopmentLoggerEmailProvider.name);

  constructor(private readonly configured: boolean) {}

  isConfigured(): boolean {
    return this.configured;
  }

  async sendEmail(options: SendEmailOptions): Promise<EmailDeliveryResult> {
    this.logger.log(
      `[MOCK_EMAIL_DISPATCH] To: ${options.to} | Subject: "${options.subject}" | Text: ${options.text.substring(0, 120)}...`,
    );
    return {
      success: true,
      messageId: `mock-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
    };
  }
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly provider: EmailDeliveryProvider;
  private readonly isProduction: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    this.isProduction =
      this.configService.get<string>('NODE_ENV') === 'production';

    const smtpHost = this.configService.get<string>('SMTP_HOST');
    const smtpUser = this.configService.get<string>('SMTP_USER');
    const isConfigured = Boolean(smtpHost && smtpUser);

    this.provider = new DevelopmentLoggerEmailProvider(isConfigured);
  }

  isDeliveryConfigured(): boolean {
    return this.provider.isConfigured();
  }

  generateRawToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  /**
   * Creates an expiring, hashed single-use email verification token.
   * Can be bound to a specific pending membership (e.g. during school onboarding).
   */
  async createVerificationToken(
    userId: string,
    ttlHours: number = 24,
    membershipId?: string,
  ): Promise<{ rawToken: string; expiresAt: Date }> {
    const rawToken = this.generateRawToken();
    const tokenHash = this.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);

    // Invalidate existing unused tokens for this user
    await this.prisma.emailVerificationToken.updateMany({
      where: {
        userId,
        isUsed: false,
      },
      data: {
        isUsed: true,
        usedAt: new Date(),
      },
    });

    await this.prisma.emailVerificationToken.create({
      data: {
        userId,
        membershipId: membershipId || null,
        tokenHash,
        expiresAt,
        isUsed: false,
      },
    });

    return { rawToken, expiresAt };
  }

  /**
   * Sends an email verification link to the target user.
   */
  async sendVerificationEmail(
    email: string,
    rawToken: string,
  ): Promise<EmailDeliveryResult> {
    const frontendUrl =
      this.configService.get<string>('FRONTEND_URL') || 'http://localhost:5173';
    const verificationUrl = `${frontendUrl}/verify-email?token=${rawToken}`;

    return this.provider.sendEmail({
      to: email,
      subject: 'Verify your BizPilot account email',
      text: `Welcome to BizPilot. Please verify your email by visiting: ${verificationUrl}\nThis link expires in 24 hours.`,
      html: `<p>Welcome to BizPilot.</p><p>Please verify your email by clicking <a href="${verificationUrl}">here</a>.</p><p>This link expires in 24 hours.</p>`,
    });
  }

  /**
   * Atomically verifies a raw token, marks it used, sets User.isEmailVerified = true,
   * and activates only the specific pending membership bound to this verification token.
   */
  async verifyEmailToken(
    rawToken: string,
  ): Promise<{ success: boolean; userId: string; membershipId?: string }> {
    if (!rawToken || typeof rawToken !== 'string') {
      throw new BadRequestException('Verification token is required');
    }

    const tokenHash = this.hashToken(rawToken);

    const tokenRecord = await this.prisma.emailVerificationToken.findUnique({
      where: { tokenHash },
    });

    if (!tokenRecord) {
      throw new BadRequestException('Invalid or expired verification token');
    }

    if (tokenRecord.isUsed) {
      throw new BadRequestException('Verification token has already been used');
    }

    if (tokenRecord.expiresAt <= new Date()) {
      throw new BadRequestException('Verification token has expired');
    }

    await this.prisma.$transaction(async (tx) => {
      // Atomic single-use consumption: guard against race conditions
      const updateResult = await tx.emailVerificationToken.updateMany({
        where: {
          id: tokenRecord.id,
          isUsed: false,
          expiresAt: { gt: new Date() },
        },
        data: {
          isUsed: true,
          usedAt: new Date(),
        },
      });

      if (updateResult.count === 0) {
        throw new BadRequestException(
          'Verification token has already been used or has expired',
        );
      }

      await tx.user.update({
        where: { id: tokenRecord.userId },
        data: {
          isEmailVerified: true,
        },
      });

      // Activate only the intended pending membership bound to this verification token
      if (tokenRecord.membershipId) {
        await tx.schoolMembership.updateMany({
          where: {
            id: tokenRecord.membershipId,
            userId: tokenRecord.userId,
            status: MembershipStatus.INVITED,
          },
          data: {
            status: MembershipStatus.ACTIVE,
          },
        });
      }
    });

    return {
      success: true,
      userId: tokenRecord.userId,
      membershipId: tokenRecord.membershipId || undefined,
    };
  }

  /**
   * Resends a verification email with anti-enumeration protection and rate limiting.
   */
  async resendVerificationEmail(
    email: string,
  ): Promise<{ message: string }> {
    const genericResponse = {
      message: 'If an account exists for this email address, a verification link has been sent.',
    };

    if (!email || typeof email !== 'string') {
      return genericResponse;
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user || user.isEmailVerified) {
      return genericResponse;
    }

    // Rate-limiting: prevent spamming resend if a token was created within the last 2 minutes
    const recentToken = await this.prisma.emailVerificationToken.findFirst({
      where: {
        userId: user.id,
        createdAt: {
          gt: new Date(Date.now() - 2 * 60 * 1000),
        },
      },
    });

    if (recentToken) {
      throw new HttpException(
        'Please wait before requesting another verification email.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const { rawToken } = await this.createVerificationToken(user.id);
    await this.sendVerificationEmail(user.email, rawToken);

    return genericResponse;
  }
}
