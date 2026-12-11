import {
  Injectable,
  ConflictException,
  ForbiddenException,
  BadRequestException,
  UnauthorizedException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SchoolRole, SchoolStatus, MembershipStatus, School } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PasswordService } from '../users/password.service';
import { EmailService } from '../email/email.service';
import { AuditLogService } from '../audit/audit-log.service';
import { OnboardSchoolDto } from './dto/onboard-school.dto';
import { SafeUser, toSafeUser } from '../users/entities/safe-user.entity';

export interface OnboardSchoolResult {
  school: School;
  user: SafeUser;
  membershipId: string;
  role: SchoolRole;
  isEmailVerified: boolean;
  message: string;
}

@Injectable()
export class SchoolsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly emailService: EmailService,
    private readonly auditLogService: AuditLogService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Onboards a new school with an initial School Administrator.
   * If caller is already authenticated, associates their existing global account.
   * If caller is public, requires email verification and validates that public registration is enabled.
   */
  async onboardSchool(
    dto: OnboardSchoolDto,
    authenticatedUserId?: string,
    clientMetadata?: { ipAddress?: string; userAgent?: string },
  ): Promise<OnboardSchoolResult> {
    const isPublicRegistrationEnabled =
      this.configService.get<string>('ENABLE_PUBLIC_SCHOOL_REGISTRATION') === 'true';

    // 1. Guard public school registration
    if (!authenticatedUserId) {
      if (!isPublicRegistrationEnabled || !this.emailService.isDeliveryConfigured()) {
        throw new ForbiddenException(
          'Public school onboarding is currently disabled pending email delivery verification. Please contact support.',
        );
      }

      if (!dto.adminEmail || !dto.adminPassword || !dto.adminFullName) {
        throw new BadRequestException(
          'Administrator email, full name, and password are required for public school registration.',
        );
      }
    }

    // 2. Validate slug uniqueness
    const normalizedSlug = dto.slug.toLowerCase().trim();
    const existingSlug = await this.prisma.school.findUnique({
      where: { slug: normalizedSlug },
    });

    if (existingSlug) {
      throw new ConflictException(
        `A school with the URL slug "${normalizedSlug}" already exists. Please choose a different slug.`,
      );
    }

    // 3. Resolve administrator user
    let userRecord: any;
    let passwordHash: string | undefined;

    if (authenticatedUserId) {
      userRecord = await this.prisma.user.findUnique({
        where: { id: authenticatedUserId },
      });
      if (!userRecord || !userRecord.isActive) {
        throw new UnauthorizedException('Authenticated user account is invalid or disabled.');
      }
    } else {
      const normalizedAdminEmail = dto.adminEmail!.toLowerCase().trim();
      const existingUser = await this.prisma.user.findUnique({
        where: { email: normalizedAdminEmail },
      });

      if (existingUser) {
        throw new ConflictException(
          'An account with this email address already exists. Please log in before creating or claiming a school.',
        );
      }

      passwordHash = await this.passwordService.hashPassword(dto.adminPassword!);
    }

    // 4. Transactional creation of School, User (if new), and SchoolMembership
    const result = await this.prisma.$transaction(async (tx) => {
      let finalUser = userRecord;

      if (!finalUser) {
        finalUser = await tx.user.create({
          data: {
            email: dto.adminEmail!.toLowerCase().trim(),
            passwordHash: passwordHash!,
            fullName: dto.adminFullName!.trim(),
            phone: dto.adminPhone?.trim() || null,
            isActive: true,
            isPlatformAdmin: false,
            isEmailVerified: false,
          },
        });
      }

      const school = await tx.school.create({
        data: {
          name: dto.name.trim(),
          slug: normalizedSlug,
          contactEmail: dto.contactEmail.toLowerCase().trim(),
          phone: dto.phone.trim(),
          address: dto.address?.trim() || null,
          currency: dto.currency?.toUpperCase().trim() || 'NGN',
          timezone: dto.timezone?.trim() || 'Africa/Lagos',
          status: SchoolStatus.ACTIVE,
        },
      });

      // Administrator access status: ACTIVE if email already verified, otherwise INVITED pending verification
      const membershipStatus = finalUser.isEmailVerified
        ? MembershipStatus.ACTIVE
        : MembershipStatus.INVITED;

      const membership = await tx.schoolMembership.create({
        data: {
          userId: finalUser.id,
          schoolId: school.id,
          role: SchoolRole.SCHOOL_ADMIN,
          status: membershipStatus,
        },
      });

      return {
        school,
        user: finalUser,
        membership,
      };
    });

    // 5. If user's email is not yet verified, issue a verification token bound to this specific onboarding membership
    if (!result.user.isEmailVerified) {
      const { rawToken } = await this.emailService.createVerificationToken(
        result.user.id,
        24,
        result.membership.id,
      );
      await this.emailService.sendVerificationEmail(result.user.email, rawToken);
    }

    // 6. Record audit log
    await this.auditLogService.log({
      schoolId: result.school.id,
      actorUserId: result.user.id,
      actorMembershipId: result.membership.id,
      action: 'SCHOOL_ONBOARDED',
      entityType: 'School',
      entityId: result.school.id,
      metadata: {
        schoolName: result.school.name,
        slug: result.school.slug,
        initialAdminEmail: result.user.email,
        isEmailVerified: result.user.isEmailVerified,
      },
      ipAddress: clientMetadata?.ipAddress,
      userAgent: clientMetadata?.userAgent,
    });

    const safeUser: SafeUser = toSafeUser(result.user);

    return {
      school: result.school,
      user: safeUser,
      membershipId: result.membership.id,
      role: result.membership.role,
      isEmailVerified: result.user.isEmailVerified,
      message: result.user.isEmailVerified
        ? 'School successfully registered. Administrator account is active.'
        : 'School registered. Please check your email to verify your administrator account.',
    };
  }

  /**
   * Retrieves school details by verified ID.
   */
  async findById(schoolId: string): Promise<School> {
    const school = await this.prisma.school.findUnique({
      where: { id: schoolId },
    });
    if (!school) {
      throw new NotFoundException('School not found');
    }
    return school;
  }
}
