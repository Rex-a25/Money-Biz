import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { UsersService } from '../users/users.service';
import { PasswordService } from '../users/password.service';
import { SessionService, ClientMetadata } from './session.service';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RegisterSchoolDto } from './dto/register-school.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { SafeUser, toSafeUser } from '../users/entities/safe-user.entity';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  // Constant-time dummy hash with cost factor 12 used to mitigate timing attacks on unknown emails
  private readonly dummyHash =
    '$2b$12$e8j.K2r2m9vXy5u8u7h5z.V/j7u6w5x4y3z2a1b0c9d8e7f6g5h4i';

  constructor(
    private readonly usersService: UsersService,
    private readonly passwordService: PasswordService,
    private readonly sessionService: SessionService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Authenticates user credentials and opens a new session.
   * Protects against account enumeration via timing-safe dummy bcrypt hash comparison.
   */
  async login(
    loginDto: LoginDto,
    clientMetadata?: ClientMetadata,
  ): Promise<{
    accessToken: string;
    user: SafeUser;
    rawRefreshToken: string;
  }> {
    const normalizedEmail = this.usersService.normalizeEmail(loginDto.email);
    const user = await this.usersService.findAuthUserByEmail(normalizedEmail);

    if (!user) {
      // Execute dummy comparison to prevent response-latency timing enumeration attacks
      await this.passwordService.comparePassword(
        loginDto.password,
        this.dummyHash,
      );
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Account is disabled');
    }

    const isPasswordValid = await this.passwordService.comparePassword(
      loginDto.password,
      user.passwordHash,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // Create session with a new family UUID representing this device login
    const { session, rawRefreshToken } =
      await this.sessionService.createSession(
        user.id,
        undefined,
        clientMetadata,
      );

    const payload: JwtPayload = {
      sub: user.id,
      sid: session.family,
    };

    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      user: toSafeUser(user),
      rawRefreshToken,
    };
  }

  /**
   * Rotates a refresh token session and returns a fresh short-lived access token.
   */
  async refresh(
    rawRefreshToken: string,
    clientMetadata?: ClientMetadata,
  ): Promise<{
    accessToken: string;
    newRawRefreshToken: string;
  }> {
    const { newRawRefreshToken, user, family } =
      await this.sessionService.verifyAndRotateToken(
        rawRefreshToken,
        clientMetadata,
      );

    const payload: JwtPayload = {
      sub: user.id,
      sid: family,
    };

    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      newRawRefreshToken,
    };
  }

  /**
   * Individual device logout: revokes the current token family.
   */
  async logout(
    rawRefreshToken?: string,
    sessionFamily?: string,
  ): Promise<void> {
    if (rawRefreshToken) {
      const tokenHash = this.sessionService.hashToken(rawRefreshToken);
      const session = await this.prisma.session.findUnique({
        where: { tokenHash },
      });
      if (session) {
        await this.sessionService.revokeSessionFamily(session.family);
        return;
      }
    }

    if (sessionFamily) {
      await this.sessionService.revokeSessionFamily(sessionFamily);
    }
  }

  /**
   * Global logout: revokes all active sessions for a user across all devices.
   */
  async logoutAll(userId: string): Promise<void> {
    await this.sessionService.revokeAllUserSessions(userId);
  }

  /**
   * Retrieves authenticated user details and active school memberships.
   */
  async getMe(userId: string): Promise<{
    user: SafeUser;
    memberships: Array<{
      schoolId: string;
      schoolName: string;
      role: string;
      status: string;
    }>;
  }> {
    const user = await this.usersService.findById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User account is inactive or not found');
    }

    const memberships = await this.prisma.schoolMembership.findMany({
      where: {
        userId,
        status: 'ACTIVE',
      },
      include: {
        school: true,
      },
    });

    return {
      user,
      memberships: memberships.map((m) => ({
        schoolId: m.schoolId,
        schoolName: m.school.name,
        role: m.role,
        status: m.status,
      })),
    };
  }

  /**
   * Transactional school and initial administrator onboarding.
   * Gated if public registration without verified email is disallowed.
   */
  async registerSchool(
    dto: RegisterSchoolDto,
    clientMetadata?: ClientMetadata,
  ): Promise<{
    accessToken: string;
    user: SafeUser;
    school: { id: string; name: string; slug: string; role: string };
    rawRefreshToken: string;
  }> {
    const allowPublicRegistration =
      this.configService.get<string>('ENABLE_PUBLIC_SCHOOL_REGISTRATION') ===
      'true';

    if (!allowPublicRegistration) {
      throw new ForbiddenException(
        'Public administrator registration is restricted pending email verification provider configuration.',
      );
    }

    const normalizedAdminEmail = this.usersService.normalizeEmail(
      dto.adminEmail,
    );

    // 1. Verify email uniqueness
    const existingUser =
      await this.usersService.findByEmail(normalizedAdminEmail);
    if (existingUser) {
      throw new ConflictException(
        'An account with this email address already exists. Please log in first.',
      );
    }

    // 2. Verify school slug uniqueness
    const existingSchool = await this.prisma.school.findUnique({
      where: { slug: dto.slug },
    });
    if (existingSchool) {
      throw new ConflictException(
        'A school with this slug identifier already exists.',
      );
    }

    // 3. Hash password using PasswordService (verifying 12 code points / <= 72 bytes)
    const passwordHash = await this.passwordService.hashPassword(
      dto.adminPassword,
    );

    const rawRefreshToken = this.sessionService.generateRawToken();
    const tokenHash = this.sessionService.hashToken(rawRefreshToken);
    const sessionFamily = crypto.randomUUID();
    const expiresAt = this.sessionService.getExpirationDate();

    // 4. Atomic transaction across School, User, Membership, and Session
    const result = await this.prisma.$transaction(async (tx) => {
      // Create School
      const school = await tx.school.create({
        data: {
          name: dto.schoolName,
          slug: dto.slug,
          contactEmail: this.usersService.normalizeEmail(dto.contactEmail),
          phone: dto.phone,
          status: 'ACTIVE',
        },
      });

      // Create User (strictly isPlatformAdmin: false)
      const user = await tx.user.create({
        data: {
          email: normalizedAdminEmail,
          passwordHash,
          fullName: dto.adminFullName,
          isActive: true,
          isPlatformAdmin: false,
        },
      });

      // Create School Membership
      await tx.schoolMembership.create({
        data: {
          userId: user.id,
          schoolId: school.id,
          role: 'SCHOOL_ADMIN',
          status: 'ACTIVE',
        },
      });

      // Create Session
      await tx.session.create({
        data: {
          userId: user.id,
          tokenHash,
          family: sessionFamily,
          expiresAt,
          userAgent: clientMetadata?.userAgent ?? null,
          ipAddress: clientMetadata?.ipAddress ?? null,
          isRevoked: false,
        },
      });

      return { school, user };
    });

    const payload: JwtPayload = {
      sub: result.user.id,
      sid: sessionFamily,
    };

    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      user: toSafeUser(result.user),
      school: {
        id: result.school.id,
        name: result.school.name,
        slug: result.school.slug,
        role: 'SCHOOL_ADMIN',
      },
      rawRefreshToken,
    };
  }
}
