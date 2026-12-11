import {
  Injectable,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { Session, User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface ClientMetadata {
  userAgent?: string;
  ipAddress?: string;
}

export interface SessionWithToken {
  session: Session;
  rawRefreshToken: string;
}

export interface RotatedSessionResult {
  newRawRefreshToken: string;
  user: User;
  family: string;
}

@Injectable()
export class SessionService {
  private readonly logger = new Logger(SessionService.name);
  private readonly refreshTokenTtlDays: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    this.refreshTokenTtlDays = Number(
      this.configService.get<number>('REFRESH_TOKEN_EXPIRES_IN_DAYS') ?? 7,
    );
  }

  /**
   * Hashes a raw refresh token using SHA-256 into a 64-character hexadecimal digest.
   * Refresh tokens are never stored in plaintext.
   */
  hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  /**
   * Generates a cryptographically secure 32-byte hex string (64 characters).
   */
  generateRawToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Calculates the expiration date for a new refresh token.
   */
  getExpirationDate(): Date {
    return new Date(
      Date.now() + this.refreshTokenTtlDays * 24 * 60 * 60 * 1000,
    );
  }

  /**
   * Creates a new session record for a user.
   * A new family UUID is generated for new logins, representing an individual device.
   */
  async createSession(
    userId: string,
    family?: string,
    clientMetadata?: ClientMetadata,
  ): Promise<SessionWithToken> {
    const rawRefreshToken = this.generateRawToken();
    const tokenHash = this.hashToken(rawRefreshToken);
    const sessionFamily = family ?? crypto.randomUUID();
    const expiresAt = this.getExpirationDate();

    const session = await this.prisma.session.create({
      data: {
        userId,
        tokenHash,
        family: sessionFamily,
        expiresAt,
        userAgent: clientMetadata?.userAgent ?? null,
        ipAddress: clientMetadata?.ipAddress ?? null,
        isRevoked: false,
      },
    });

    return { session, rawRefreshToken };
  }

  /**
   * Atomically verifies and rotates a refresh token:
   * 1. Detects token reuse (if token has already been replaced by a successor).
   * 2. In confirmed reuse scenario: immediately revokes all sessions in the entire family.
   * 3. Handles concurrent rotation: if a race occurs, rolls back safely, re-reads the record,
   *    and if already rotated, revokes the complete token family immediately.
   */
  async verifyAndRotateToken(
    rawRefreshToken: string,
    clientMetadata?: ClientMetadata,
  ): Promise<RotatedSessionResult> {
    if (!rawRefreshToken || typeof rawRefreshToken !== 'string') {
      throw new UnauthorizedException('Refresh token is required');
    }

    const tokenHash = this.hashToken(rawRefreshToken);

    const session = await this.prisma.session.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!session) {
      throw new UnauthorizedException('Invalid or unknown refresh token');
    }

    // Confirmed reuse on arrival: token has already been replaced by a successor token
    if (session.replacedByTokenHash) {
      this.logger.warn(
        `Security Alert: Refresh token reuse detected for family ${session.family}. Revoking entire family.`,
      );
      await this.revokeSessionFamily(session.family);
      throw new UnauthorizedException(
        'Token reuse detected. All sessions in this family have been terminated for security.',
      );
    }

    // Ordinary revocation without a successor (e.g. user explicitly logged out or account deactivated)
    if (session.isRevoked) {
      throw new UnauthorizedException(
        'Refresh token has been revoked. Please re-authenticate.',
      );
    }

    // Expiration check
    if (session.expiresAt <= new Date()) {
      throw new UnauthorizedException('Refresh token has expired');
    }

    // User status check
    if (!session.user.isActive) {
      throw new UnauthorizedException('User account is disabled');
    }

    const newRawRefreshToken = this.generateRawToken();
    const newTokenHash = this.hashToken(newRawRefreshToken);
    const newExpiresAt = this.getExpirationDate();

    let rotationConflict = false;

    try {
      return await this.prisma.$transaction(async (tx) => {
        // Conditionally mark old session as revoked; ensures concurrent requests cannot both succeed
        const updated = await tx.session.updateMany({
          where: {
            id: session.id,
            isRevoked: false,
          },
          data: {
            isRevoked: true,
            revokedAt: new Date(),
            replacedByTokenHash: newTokenHash,
          },
        });

        if (updated.count === 0) {
          rotationConflict = true;
          throw new Error('CONCURRENT_ROTATION_COLLISION');
        }

        // Create new session generation in the same family
        await tx.session.create({
          data: {
            userId: session.userId,
            tokenHash: newTokenHash,
            family: session.family,
            expiresAt: newExpiresAt,
            userAgent: clientMetadata?.userAgent ?? session.userAgent,
            ipAddress: clientMetadata?.ipAddress ?? session.ipAddress,
            isRevoked: false,
          },
        });

        return {
          newRawRefreshToken,
          user: session.user,
          family: session.family,
        };
      });
    } catch (error: any) {
      if (
        rotationConflict ||
        error?.message === 'CONCURRENT_ROTATION_COLLISION'
      ) {
        // 1. Transaction has rolled back safely.
        // 2. Re-read the original token record in a fresh database operation outside the transaction.
        const refreshedSession = await this.prisma.session.findUnique({
          where: { tokenHash },
        });

        // 3. Determine whether the token has already been rotated by checking replacedByTokenHash.
        if (refreshedSession?.replacedByTokenHash) {
          // 4 & 5. Treat this concurrent consumption as confirmed token reuse and revoke the family immediately.
          this.logger.warn(
            `Security Alert: Immediate refresh-token reuse detected for family ${refreshedSession.family}. Revoking entire family.`,
          );
          await this.revokeSessionFamily(refreshedSession.family);
          throw new UnauthorizedException(
            'Token reuse detected during rotation. All sessions in this family have been terminated for security.',
          );
        }

        // If ordinarily revoked without successor during collision
        if (refreshedSession?.isRevoked) {
          throw new UnauthorizedException(
            'Refresh token has been revoked. Please re-authenticate.',
          );
        }

        throw new UnauthorizedException(
          'Concurrent token refresh collision. Please re-authenticate.',
        );
      }

      throw error;
    }
  }

  /**
   * Revokes all active session generations in a token family.
   */
  async revokeSessionFamily(family: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: {
        family,
        isRevoked: false,
      },
      data: {
        isRevoked: true,
        revokedAt: new Date(),
      },
    });
  }

  /**
   * Revokes all sessions belonging to a specific user (global logout).
   */
  async revokeAllUserSessions(userId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: {
        userId,
        isRevoked: false,
      },
      data: {
        isRevoked: true,
        revokedAt: new Date(),
      },
    });
  }

  /**
   * Checks whether a session family is currently active (unrevoked and unexpired)
   * AND strictly belongs to the specified userId (F-01: Session-user ownership binding).
   */
  async isSessionFamilyActive(
    family: string,
    userId: string,
  ): Promise<boolean> {
    if (!family || !userId) {
      return false;
    }

    const activeSession = await this.prisma.session.findFirst({
      where: {
        family,
        userId,
        isRevoked: false,
        expiresAt: {
          gt: new Date(),
        },
      },
    });
    return !!activeSession;
  }
}
