import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import {
  SchoolRole,
  MembershipStatus,
  SchoolStatus,
  SchoolMembership,
} from '@prisma/client';
import * as crypto from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { AuditLogService } from '../audit/audit-log.service';
import { InviteStaffDto } from './dto/invite-staff.dto';
import { InviteParentDto } from './dto/invite-parent.dto';

@Injectable()
export class MembershipsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
    private readonly auditLogService: AuditLogService,
  ) {}

  generateRawToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  /**
   * Asserts that the caller is an active SCHOOL_ADMIN in the target school.
   */
  async assertCallerIsAdmin(schoolId: string, adminUserId: string): Promise<SchoolMembership> {
    const adminMembership = await this.prisma.schoolMembership.findUnique({
      where: {
        userId_schoolId: {
          userId: adminUserId,
          schoolId,
        },
      },
    });

    if (
      !adminMembership ||
      adminMembership.role !== SchoolRole.SCHOOL_ADMIN ||
      adminMembership.status !== MembershipStatus.ACTIVE
    ) {
      throw new ForbiddenException(
        'Access denied: Active School Administrator privileges in this school are required.',
      );
    }

    return adminMembership;
  }

  /**
   * Invites an instructional staff member (e.g. TEACHER) to the school.
   * Prohibits privilege escalation to SCHOOL_ADMIN or platform administrator.
   */
  async inviteStaff(
    schoolId: string,
    adminUserId: string,
    dto: InviteStaffDto,
    clientMetadata?: { ipAddress?: string; userAgent?: string },
  ): Promise<{ message: string; invitationId: string }> {
    const admin = await this.assertCallerIsAdmin(schoolId, adminUserId);

    if (dto.role === SchoolRole.SCHOOL_ADMIN) {
      throw new BadRequestException(
        'Cannot invite administrators via staff invitation endpoint.',
      );
    }

    const normalizedEmail = dto.email.toLowerCase().trim();

    // Check if the user already has an active membership in this school
    const existingUser = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      const existingMembership = await this.prisma.schoolMembership.findUnique({
        where: {
          userId_schoolId: {
            userId: existingUser.id,
            schoolId,
          },
        },
      });

      if (existingMembership && existingMembership.status === MembershipStatus.ACTIVE) {
        throw new ConflictException(
          'A member with this email address already holds an active membership in this school.',
        );
      }
    }

    const rawToken = this.generateRawToken();
    const tokenHash = this.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const invitation = await this.prisma.$transaction(async (tx) => {
      // Create or ensure an INVITED membership if user already exists
      let membershipId: string | null = null;
      if (existingUser) {
        const mem = await tx.schoolMembership.upsert({
          where: {
            userId_schoolId: {
              userId: existingUser.id,
              schoolId,
            },
          },
          update: {
            role: dto.role,
            status: MembershipStatus.INVITED,
          },
          create: {
            userId: existingUser.id,
            schoolId,
            role: dto.role,
            status: MembershipStatus.INVITED,
          },
        });
        membershipId = mem.id;
      }

      return tx.schoolInvitation.create({
        data: {
          schoolId,
          invitedEmail: normalizedEmail,
          role: dto.role,
          tokenHash,
          inviterUserId: adminUserId,
          membershipId,
          expiresAt,
          isClaimed: false,
        },
      });
    });

    // Record audit log
    await this.auditLogService.logStaffInvitation({
      schoolId,
      actorUserId: adminUserId,
      actorMembershipId: admin.id,
      invitedEmail: normalizedEmail,
      role: dto.role,
      membershipId: invitation.id,
      ipAddress: clientMetadata?.ipAddress,
      userAgent: clientMetadata?.userAgent,
    });

    return {
      message: `Staff invitation successfully dispatched to ${normalizedEmail}.`,
      invitationId: invitation.id,
    };
  }

  /**
   * Invites a parent and authorizes linkage to a verified student record.
   */
  async inviteParent(
    schoolId: string,
    adminUserId: string,
    dto: InviteParentDto,
    clientMetadata?: { ipAddress?: string; userAgent?: string },
  ): Promise<{ message: string; invitationId: string }> {
    const admin = await this.assertCallerIsAdmin(schoolId, adminUserId);

    // Verify student belongs to this school
    const student = await this.prisma.student.findUnique({
      where: { id: dto.studentId },
    });

    if (!student || student.schoolId !== schoolId) {
      throw new NotFoundException(
        'Student record not found in this school.',
      );
    }

    const normalizedEmail = dto.parentEmail.toLowerCase().trim();
    const rawToken = this.generateRawToken();
    const tokenHash = this.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const invitation = await this.prisma.schoolInvitation.create({
      data: {
        schoolId,
        invitedEmail: normalizedEmail,
        role: SchoolRole.PARENT,
        tokenHash,
        inviterUserId: adminUserId,
        targetStudentId: student.id,
        relationshipType: dto.relationshipType,
        expiresAt,
        isClaimed: false,
      },
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId: adminUserId,
      actorMembershipId: admin.id,
      action: 'PARENT_INVITED',
      entityType: 'Student',
      entityId: student.id,
      metadata: {
        parentEmail: normalizedEmail,
        relationshipType: dto.relationshipType,
        invitationId: invitation.id,
      },
      ipAddress: clientMetadata?.ipAddress,
      userAgent: clientMetadata?.userAgent,
    });

    return {
      message: `Parent invitation created for student ${student.firstName} ${student.lastName}.`,
      invitationId: invitation.id,
    };
  }

  /**
   * Accepts an invitation and binds the authenticated user to the school/student.
   */
  async acceptInvitation(
    rawToken: string,
    authenticatedUserId: string,
    clientMetadata?: { ipAddress?: string; userAgent?: string },
  ): Promise<{ message: string; schoolId: string; role: SchoolRole }> {
    if (!rawToken || typeof rawToken !== 'string') {
      throw new BadRequestException('Invitation token is required');
    }

    const tokenHash = this.hashToken(rawToken);

    const invitation = await this.prisma.schoolInvitation.findUnique({
      where: { tokenHash },
      include: { school: true },
    });

    if (!invitation) {
      throw new BadRequestException('Invalid or expired invitation token.');
    }

    if (invitation.isClaimed) {
      throw new BadRequestException('This invitation has already been accepted.');
    }

    if (invitation.expiresAt <= new Date()) {
      throw new BadRequestException('This invitation has expired.');
    }

    if (
      invitation.school.status === SchoolStatus.SUSPENDED ||
      invitation.school.status === SchoolStatus.INACTIVE
    ) {
      throw new ForbiddenException('The school account is currently suspended or inactive.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: authenticatedUserId },
    });

    if (!user || !user.isActive) {
      throw new ForbiddenException('User account is invalid or deactivated.');
    }

    // Verify authenticated user's email matches the invited email address
    const normalizedInvitedEmail = invitation.invitedEmail.toLowerCase().trim();
    const normalizedUserEmail = user.email.toLowerCase().trim();
    if (normalizedUserEmail !== normalizedInvitedEmail) {
      throw new ForbiddenException(
        'Authenticated user email does not match the invited email address.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      // 1. Atomically claim the invitation to guarantee single-use consumption even under concurrent races
      const claimResult = await tx.schoolInvitation.updateMany({
        where: {
          id: invitation.id,
          isClaimed: false,
          expiresAt: { gt: new Date() },
        },
        data: {
          isClaimed: true,
          claimedAt: new Date(),
          claimedByUserId: user.id,
        },
      });

      if (claimResult.count === 0) {
        throw new BadRequestException(
          'This invitation has already been accepted or has expired.',
        );
      }

      // 2. Ensure or update SchoolMembership
      const membership = await tx.schoolMembership.upsert({
        where: {
          userId_schoolId: {
            userId: user.id,
            schoolId: invitation.schoolId,
          },
        },
        update: {
          role: invitation.role,
          status: MembershipStatus.ACTIVE,
        },
        create: {
          userId: user.id,
          schoolId: invitation.schoolId,
          role: invitation.role,
          status: MembershipStatus.ACTIVE,
        },
      });

      // 3. Link membership to invitation
      await tx.schoolInvitation.update({
        where: { id: invitation.id },
        data: {
          membershipId: membership.id,
        },
      });

      // 4. If PARENT invitation: create ParentProfile and ParentStudentLink
      if (invitation.role === SchoolRole.PARENT && invitation.targetStudentId) {
        const parentProfile = await tx.parentProfile.upsert({
          where: {
            membershipId_schoolId: {
              membershipId: membership.id,
              schoolId: invitation.schoolId,
            },
          },
          update: {},
          create: {
            schoolId: invitation.schoolId,
            membershipId: membership.id,
          },
        });

        await tx.parentStudentLink.upsert({
          where: {
            parentProfileId_studentId: {
              parentProfileId: parentProfile.id,
              studentId: invitation.targetStudentId,
            },
          },
          update: {
            relationshipType: invitation.relationshipType || undefined,
          },
          create: {
            schoolId: invitation.schoolId,
            parentProfileId: parentProfile.id,
            studentId: invitation.targetStudentId,
            relationshipType: invitation.relationshipType || undefined,
          },
        });
      }
    });

    await this.auditLogService.log({
      schoolId: invitation.schoolId,
      actorUserId: user.id,
      action: 'INVITATION_ACCEPTED',
      entityType: 'SchoolMembership',
      entityId: invitation.id,
      metadata: {
        role: invitation.role,
        acceptedEmail: user.email,
      },
      ipAddress: clientMetadata?.ipAddress,
      userAgent: clientMetadata?.userAgent,
    });

    return {
      message: 'Invitation accepted successfully.',
      schoolId: invitation.schoolId,
      role: invitation.role,
    };
  }

  /**
   * Retrieves all memberships in the verified school.
   */
  async getSchoolMemberships(schoolId: string): Promise<any[]> {
    const memberships = await this.prisma.schoolMembership.findMany({
      where: { schoolId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            fullName: true,
            phone: true,
            avatarUrl: true,
            isActive: true,
            isEmailVerified: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return memberships;
  }

  /**
   * Suspends a membership.
   * Protects the last active School Administrator from being suspended using concurrency-safe row locking.
   */
  async suspendMembership(
    schoolId: string,
    adminUserId: string,
    targetMembershipId: string,
    reason?: string,
    clientMetadata?: { ipAddress?: string; userAgent?: string },
  ): Promise<SchoolMembership> {
    const admin = await this.assertCallerIsAdmin(schoolId, adminUserId);

    const updated = await this.prisma.$transaction(async (tx) => {
      const target = await tx.schoolMembership.findUnique({
        where: { id: targetMembershipId },
      });

      if (!target || target.schoolId !== schoolId) {
        throw new NotFoundException('Target membership not found in this school.');
      }

      if (target.role === SchoolRole.SCHOOL_ADMIN && target.status === MembershipStatus.ACTIVE) {
        // Concurrency-safe lock on all active admins for this school to prevent simultaneous demotions/suspensions
        const activeAdmins = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM "school_memberships"
          WHERE "schoolId" = ${schoolId}::uuid
            AND "role" = 'SCHOOL_ADMIN'::"SchoolRole"
            AND "status" = 'ACTIVE'::"MembershipStatus"
          FOR UPDATE
        `;

        if (activeAdmins.length <= 1) {
          throw new BadRequestException(
            'Cannot suspend the last active School Administrator. Appoint another active administrator first.',
          );
        }
      }

      return tx.schoolMembership.update({
        where: { id: targetMembershipId },
        data: {
          status: MembershipStatus.SUSPENDED,
        },
      });
    });

    await this.auditLogService.logMembershipChange({
      schoolId,
      actorUserId: adminUserId,
      actorMembershipId: admin.id,
      targetMembershipId: updated.id,
      action: 'MEMBERSHIP_SUSPENDED',
      metadata: { reason },
      ipAddress: clientMetadata?.ipAddress,
      userAgent: clientMetadata?.userAgent,
    });

    return updated;
  }

  /**
   * Reactivates a suspended membership.
   */
  async reactivateMembership(
    schoolId: string,
    adminUserId: string,
    targetMembershipId: string,
    clientMetadata?: { ipAddress?: string; userAgent?: string },
  ): Promise<SchoolMembership> {
    const admin = await this.assertCallerIsAdmin(schoolId, adminUserId);

    const target = await this.prisma.schoolMembership.findUnique({
      where: { id: targetMembershipId },
    });

    if (!target || target.schoolId !== schoolId) {
      throw new NotFoundException('Target membership not found in this school.');
    }

    const updated = await this.prisma.schoolMembership.update({
      where: { id: targetMembershipId },
      data: {
        status: MembershipStatus.ACTIVE,
      },
    });

    await this.auditLogService.logMembershipChange({
      schoolId,
      actorUserId: adminUserId,
      actorMembershipId: admin.id,
      targetMembershipId: target.id,
      action: 'MEMBERSHIP_REACTIVATED',
      ipAddress: clientMetadata?.ipAddress,
      userAgent: clientMetadata?.userAgent,
    });

    return updated;
  }

  /**
   * Deactivates a membership.
   * Protects the last active School Administrator from being deactivated using concurrency-safe row locking.
   */
  async deactivateMembership(
    schoolId: string,
    adminUserId: string,
    targetMembershipId: string,
    reason?: string,
    clientMetadata?: { ipAddress?: string; userAgent?: string },
  ): Promise<SchoolMembership> {
    const admin = await this.assertCallerIsAdmin(schoolId, adminUserId);

    const updated = await this.prisma.$transaction(async (tx) => {
      const target = await tx.schoolMembership.findUnique({
        where: { id: targetMembershipId },
      });

      if (!target || target.schoolId !== schoolId) {
        throw new NotFoundException('Target membership not found in this school.');
      }

      if (target.role === SchoolRole.SCHOOL_ADMIN && target.status === MembershipStatus.ACTIVE) {
        // Concurrency-safe lock on all active admins for this school to prevent simultaneous deactivations
        const activeAdmins = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM "school_memberships"
          WHERE "schoolId" = ${schoolId}::uuid
            AND "role" = 'SCHOOL_ADMIN'::"SchoolRole"
            AND "status" = 'ACTIVE'::"MembershipStatus"
          FOR UPDATE
        `;

        if (activeAdmins.length <= 1) {
          throw new BadRequestException(
            'Cannot deactivate the last active School Administrator. Appoint another active administrator first.',
          );
        }
      }

      return tx.schoolMembership.update({
        where: { id: targetMembershipId },
        data: {
          status: MembershipStatus.DEACTIVATED,
        },
      });
    });

    await this.auditLogService.logMembershipChange({
      schoolId,
      actorUserId: adminUserId,
      actorMembershipId: admin.id,
      targetMembershipId: updated.id,
      action: 'MEMBERSHIP_DEACTIVATED',
      metadata: { reason },
      ipAddress: clientMetadata?.ipAddress,
      userAgent: clientMetadata?.userAgent,
    });

    return updated;
  }

  /**
   * Updates a member's role.
   * Protects the last active School Administrator from being demoted using concurrency-safe row locking.
   */
  async updateMembershipRole(
    schoolId: string,
    adminUserId: string,
    targetMembershipId: string,
    newRole: SchoolRole,
    clientMetadata?: { ipAddress?: string; userAgent?: string },
  ): Promise<SchoolMembership> {
    const admin = await this.assertCallerIsAdmin(schoolId, adminUserId);

    let previousRole: SchoolRole | undefined;

    const updated = await this.prisma.$transaction(async (tx) => {
      const target = await tx.schoolMembership.findUnique({
        where: { id: targetMembershipId },
      });

      if (!target || target.schoolId !== schoolId) {
        throw new NotFoundException('Target membership not found in this school.');
      }

      previousRole = target.role;

      if (
        target.role === SchoolRole.SCHOOL_ADMIN &&
        newRole !== SchoolRole.SCHOOL_ADMIN &&
        target.status === MembershipStatus.ACTIVE
      ) {
        // Concurrency-safe lock on all active admins for this school to prevent simultaneous demotions
        const activeAdmins = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM "school_memberships"
          WHERE "schoolId" = ${schoolId}::uuid
            AND "role" = 'SCHOOL_ADMIN'::"SchoolRole"
            AND "status" = 'ACTIVE'::"MembershipStatus"
          FOR UPDATE
        `;

        if (activeAdmins.length <= 1) {
          throw new BadRequestException(
            'Cannot change role of the last active School Administrator. Appoint another active administrator first.',
          );
        }
      }

      return tx.schoolMembership.update({
        where: { id: targetMembershipId },
        data: {
          role: newRole,
        },
      });
    });

    await this.auditLogService.logMembershipChange({
      schoolId,
      actorUserId: adminUserId,
      actorMembershipId: admin.id,
      targetMembershipId: updated.id,
      action: 'MEMBERSHIP_ROLE_UPDATED',
      metadata: {
        previousRole,
        newRole,
      },
      ipAddress: clientMetadata?.ipAddress,
      userAgent: clientMetadata?.userAgent,
    });

    return updated;
  }
}
