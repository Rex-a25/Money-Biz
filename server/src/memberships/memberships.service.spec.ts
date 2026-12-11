import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { ForbiddenException } from '@nestjs/common';
import {
  SchoolRole,
  MembershipStatus,
  SchoolStatus,
  RelationshipType,
} from '@prisma/client';
import { MembershipsService } from './memberships.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { AuditLogService } from '../audit/audit-log.service';

describe('MembershipsService', () => {
  let service: MembershipsService;
  let prisma: {
    schoolMembership: {
      findUnique: ReturnType<typeof jest.fn>;
      findMany: ReturnType<typeof jest.fn>;
      count: ReturnType<typeof jest.fn>;
      upsert: ReturnType<typeof jest.fn>;
      update: ReturnType<typeof jest.fn>;
    };
    user: {
      findUnique: ReturnType<typeof jest.fn>;
    };
    student: {
      findUnique: ReturnType<typeof jest.fn>;
    };
    schoolInvitation: {
      create: ReturnType<typeof jest.fn>;
      findUnique: ReturnType<typeof jest.fn>;
      update: ReturnType<typeof jest.fn>;
      updateMany: ReturnType<typeof jest.fn>;
    };
    parentProfile: {
      upsert: ReturnType<typeof jest.fn>;
    };
    parentStudentLink: {
      upsert: ReturnType<typeof jest.fn>;
    };
    $queryRaw: ReturnType<typeof jest.fn>;
    $transaction: ReturnType<typeof jest.fn>;
  };
  let emailService: {
    sendEmail: ReturnType<typeof jest.fn>;
  };
  let auditLogService: {
    logStaffInvitation: ReturnType<typeof jest.fn>;
    logMembershipChange: ReturnType<typeof jest.fn>;
    log: ReturnType<typeof jest.fn>;
  };

  const schoolA = '11111111-1111-4111-8111-111111111111';
  const schoolB = '22222222-2222-4222-8222-222222222222';
  const adminUserId = '33333333-3333-4333-8333-333333333333';
  const adminMembershipId = '44444444-4444-4444-8444-444444444444';
  const targetMembershipId = '55555555-5555-4555-8555-555555555555';
  const studentId = '66666666-6666-4666-8666-666666666666';

  const mockAdminMembership = {
    id: adminMembershipId,
    userId: adminUserId,
    schoolId: schoolA,
    role: SchoolRole.SCHOOL_ADMIN,
    status: MembershipStatus.ACTIVE,
  };

  beforeEach(() => {
    prisma = {
      schoolMembership: {
        findUnique: jest.fn<any>(),
        findMany: jest.fn<any>(),
        count: jest.fn<any>(),
        upsert: jest.fn<any>(),
        update: jest.fn<any>(),
      },
      user: {
        findUnique: jest.fn<any>(),
      },
      student: {
        findUnique: jest.fn<any>(),
      },
      schoolInvitation: {
        create: jest.fn<any>(),
        findUnique: jest.fn<any>(),
        update: jest.fn<any>(),
        updateMany: jest.fn<any>().mockResolvedValue({ count: 1 }),
      },
      parentProfile: {
        upsert: jest.fn<any>(),
      },
      parentStudentLink: {
        upsert: jest.fn<any>(),
      },
      $queryRaw: jest.fn<any>().mockResolvedValue([{ id: 'admin-1' }, { id: 'admin-2' }]),
      $transaction: jest.fn<any>().mockImplementation(async (cb: any) => {
        return cb(prisma);
      }),
    };

    emailService = {
      sendEmail: jest.fn<any>().mockResolvedValue({ success: true }),
    };

    auditLogService = {
      logStaffInvitation: jest.fn<any>().mockResolvedValue(undefined),
      logMembershipChange: jest.fn<any>().mockResolvedValue(undefined),
      log: jest.fn<any>().mockResolvedValue(undefined),
    };

    service = new MembershipsService(
      prisma as unknown as PrismaService,
      emailService as unknown as EmailService,
      auditLogService as unknown as AuditLogService,
    );
  });

  describe('inviteStaff', () => {
    it('should throw ForbiddenException if caller is not an active SCHOOL_ADMIN', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.inviteStaff(schoolA, adminUserId, {
          email: 'teacher@school.com',
          role: SchoolRole.TEACHER,
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException if attempting to invite a SCHOOL_ADMIN (privilege escalation defense)', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValueOnce(mockAdminMembership);

      await expect(
        service.inviteStaff(schoolA, adminUserId, {
          email: 'newadmin@school.com',
          role: SchoolRole.SCHOOL_ADMIN,
        }),
      ).rejects.toThrow(
        'Cannot invite administrators via staff invitation endpoint.',
      );
    });

    it('should throw ConflictException if user already has an active membership in the school', async () => {
      prisma.schoolMembership.findUnique
        .mockResolvedValueOnce(mockAdminMembership) // Caller admin check
        .mockResolvedValueOnce({
          id: 'existing-mem-id',
          status: MembershipStatus.ACTIVE,
        }); // Target existing membership check

      prisma.user.findUnique.mockResolvedValueOnce({
        id: 'existing-user-id',
        email: 'teacher@school.com',
      });

      await expect(
        service.inviteStaff(schoolA, adminUserId, {
          email: 'teacher@school.com',
          role: SchoolRole.TEACHER,
        }),
      ).rejects.toThrow(
        'A member with this email address already holds an active membership in this school.',
      );
    });

    it('should create single-use staff invitation with hashed token and log audit event', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValueOnce(mockAdminMembership);
      prisma.user.findUnique.mockResolvedValueOnce(null);

      const createdInvitation = {
        id: 'invitation-uuid-1',
        schoolId: schoolA,
        invitedEmail: 'teacher@school.com',
        role: SchoolRole.TEACHER,
      };

      prisma.schoolInvitation.create.mockResolvedValueOnce(createdInvitation);

      const result = await service.inviteStaff(schoolA, adminUserId, {
        email: 'teacher@school.com',
        role: SchoolRole.TEACHER,
      });

      expect(prisma.schoolInvitation.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          schoolId: schoolA,
          invitedEmail: 'teacher@school.com',
          role: SchoolRole.TEACHER,
          isClaimed: false,
        }),
      });

      expect(auditLogService.logStaffInvitation).toHaveBeenCalledWith(
        expect.objectContaining({
          schoolId: schoolA,
          actorUserId: adminUserId,
          role: SchoolRole.TEACHER,
        }),
      );

      expect(result.invitationId).toBe(createdInvitation.id);
    });
  });

  describe('inviteParent', () => {
    it('should throw NotFoundException if student does not exist or belongs to another school', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValueOnce(mockAdminMembership);
      prisma.student.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.inviteParent(schoolA, adminUserId, {
          parentEmail: 'parent@home.com',
          studentId: 'unknown-student-id',
          relationshipType: RelationshipType.MOTHER,
        }),
      ).rejects.toThrow('Student record not found in this school.');
    });

    it('should create parent invitation authorized for verified student', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValueOnce(mockAdminMembership);
      prisma.student.findUnique.mockResolvedValueOnce({
        id: studentId,
        schoolId: schoolA,
        firstName: 'Emma',
        lastName: 'Watson',
      });

      const createdInvitation = {
        id: 'inv-parent-1',
      };
      prisma.schoolInvitation.create.mockResolvedValueOnce(createdInvitation);

      const result = await service.inviteParent(schoolA, adminUserId, {
        parentEmail: 'parent@home.com',
        studentId,
        relationshipType: RelationshipType.MOTHER,
      });

      expect(prisma.schoolInvitation.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          schoolId: schoolA,
          invitedEmail: 'parent@home.com',
          role: SchoolRole.PARENT,
          targetStudentId: studentId,
          relationshipType: RelationshipType.MOTHER,
          isClaimed: false,
        }),
      });

      expect(auditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'PARENT_INVITED',
          entityId: studentId,
        }),
      );

      expect(result.invitationId).toBe(createdInvitation.id);
    });
  });

  describe('acceptInvitation', () => {
    it('should throw BadRequestException if token is missing or not found', async () => {
      prisma.schoolInvitation.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.acceptInvitation('invalid-token', adminUserId),
      ).rejects.toThrow('Invalid or expired invitation token.');
    });

    it('should reject invitation reuse (already claimed invitation)', async () => {
      prisma.schoolInvitation.findUnique.mockResolvedValueOnce({
        id: 'inv-1',
        isClaimed: true,
        expiresAt: new Date(Date.now() + 100000),
        school: { status: SchoolStatus.ACTIVE },
      });

      await expect(
        service.acceptInvitation('reused-token', adminUserId),
      ).rejects.toThrow('This invitation has already been accepted.');
    });

    it('should reject expired invitation', async () => {
      prisma.schoolInvitation.findUnique.mockResolvedValueOnce({
        id: 'inv-2',
        isClaimed: false,
        expiresAt: new Date(Date.now() - 5000), // Expired
        school: { status: SchoolStatus.ACTIVE },
      });

      await expect(
        service.acceptInvitation('expired-token', adminUserId),
      ).rejects.toThrow('This invitation has expired.');
    });

    it('should reject if school is SUSPENDED', async () => {
      prisma.schoolInvitation.findUnique.mockResolvedValueOnce({
        id: 'inv-3',
        isClaimed: false,
        expiresAt: new Date(Date.now() + 100000),
        school: { status: SchoolStatus.SUSPENDED },
      });

      await expect(
        service.acceptInvitation('token-suspended-school', adminUserId),
      ).rejects.toThrow('The school account is currently suspended or inactive.');
    });

    it('should successfully accept TEACHER invitation: activates membership', async () => {
      prisma.schoolInvitation.findUnique.mockResolvedValueOnce({
        id: 'inv-teacher',
        schoolId: schoolA,
        invitedEmail: 'teacher@school.com',
        role: SchoolRole.TEACHER,
        isClaimed: false,
        expiresAt: new Date(Date.now() + 100000),
        school: { status: SchoolStatus.ACTIVE },
      });

      prisma.user.findUnique.mockResolvedValueOnce({
        id: 'user-teacher-id',
        email: 'teacher@school.com',
        isActive: true,
      });

      prisma.schoolMembership.upsert.mockResolvedValueOnce({
        id: 'new-membership-id',
        role: SchoolRole.TEACHER,
        status: MembershipStatus.ACTIVE,
      });

      const result = await service.acceptInvitation('raw-teacher-token', 'user-teacher-id');

      expect(result.role).toBe(SchoolRole.TEACHER);
      expect(result.schoolId).toBe(schoolA);

      expect(prisma.schoolInvitation.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'inv-teacher',
          isClaimed: false,
          expiresAt: { gt: expect.any(Date) },
        },
        data: expect.objectContaining({
          isClaimed: true,
          claimedByUserId: 'user-teacher-id',
        }),
      });

      expect(prisma.schoolMembership.upsert).toHaveBeenCalledWith({
        where: {
          userId_schoolId: {
            userId: 'user-teacher-id',
            schoolId: schoolA,
          },
        },
        update: {
          role: SchoolRole.TEACHER,
          status: MembershipStatus.ACTIVE,
        },
        create: {
          userId: 'user-teacher-id',
          schoolId: schoolA,
          role: SchoolRole.TEACHER,
          status: MembershipStatus.ACTIVE,
        },
      });

      expect(prisma.schoolInvitation.update).toHaveBeenCalledWith({
        where: { id: 'inv-teacher' },
        data: {
          membershipId: 'new-membership-id',
        },
      });
    });

    it('should successfully accept PARENT invitation: activates membership, creates ParentProfile and ParentStudentLink', async () => {
      prisma.schoolInvitation.findUnique.mockResolvedValueOnce({
        id: 'inv-parent',
        schoolId: schoolA,
        invitedEmail: 'dad@family.com',
        role: SchoolRole.PARENT,
        targetStudentId: studentId,
        relationshipType: RelationshipType.FATHER,
        isClaimed: false,
        expiresAt: new Date(Date.now() + 100000),
        school: { status: SchoolStatus.ACTIVE },
      });

      prisma.user.findUnique.mockResolvedValueOnce({
        id: 'user-parent-id',
        email: 'dad@family.com',
        isActive: true,
      });

      const parentMembership = {
        id: 'parent-mem-uuid',
        role: SchoolRole.PARENT,
        status: MembershipStatus.ACTIVE,
      };

      const parentProfile = {
        id: 'parent-profile-uuid',
        schoolId: schoolA,
      };

      prisma.schoolMembership.upsert.mockResolvedValueOnce(parentMembership);
      prisma.parentProfile.upsert.mockResolvedValueOnce(parentProfile);
      prisma.parentStudentLink.upsert.mockResolvedValueOnce({ id: 'link-uuid' });

      const result = await service.acceptInvitation('raw-parent-token', 'user-parent-id');

      expect(result.role).toBe(SchoolRole.PARENT);
      expect(prisma.parentProfile.upsert).toHaveBeenCalled();
      expect(prisma.parentStudentLink.upsert).toHaveBeenCalledWith({
        where: {
          parentProfileId_studentId: {
            parentProfileId: parentProfile.id,
            studentId,
          },
        },
        update: {
          relationshipType: RelationshipType.FATHER,
        },
        create: {
          schoolId: schoolA,
          parentProfileId: parentProfile.id,
          studentId,
          relationshipType: RelationshipType.FATHER,
        },
      });
    });

    it('should reject invitation acceptance if authenticated user email does not match invitedEmail', async () => {
      prisma.schoolInvitation.findUnique.mockResolvedValueOnce({
        id: 'inv-email-mismatch',
        schoolId: schoolA,
        invitedEmail: 'invited-staff@school.com',
        role: SchoolRole.TEACHER,
        isClaimed: false,
        expiresAt: new Date(Date.now() + 100000),
        school: { status: SchoolStatus.ACTIVE },
      });

      prisma.user.findUnique.mockResolvedValueOnce({
        id: 'attacker-user-id',
        email: 'attacker@other.com',
        isActive: true,
      });

      await expect(
        service.acceptInvitation('raw-mismatch-token', 'attacker-user-id'),
      ).rejects.toThrow(
        new ForbiddenException('Authenticated user email does not match the invited email address.'),
      );

      expect(prisma.schoolMembership.upsert).not.toHaveBeenCalled();
    });

    it('should reject simultaneous invitation acceptance via atomic single-use claim check', async () => {
      prisma.schoolInvitation.findUnique.mockResolvedValueOnce({
        id: 'inv-concurrent-race',
        schoolId: schoolA,
        invitedEmail: 'staff@school.com',
        role: SchoolRole.TEACHER,
        isClaimed: false,
        expiresAt: new Date(Date.now() + 100000),
        school: { status: SchoolStatus.ACTIVE },
      });

      prisma.user.findUnique.mockResolvedValueOnce({
        id: 'user-race-id',
        email: 'staff@school.com',
        isActive: true,
      });

      // Simulate concurrent race where another transaction claimed the token first
      prisma.schoolInvitation.updateMany.mockResolvedValueOnce({ count: 0 });

      await expect(
        service.acceptInvitation('raw-race-token', 'user-race-id'),
      ).rejects.toThrow('This invitation has already been accepted or has expired.');
    });
  });

  describe('Membership Administration & Last Administrator Protection', () => {
    it('should reject cross-school membership manipulation', async () => {
      prisma.schoolMembership.findUnique
        .mockResolvedValueOnce(mockAdminMembership) // Admin check in schoolA
        .mockResolvedValueOnce({
          id: targetMembershipId,
          schoolId: schoolB, // Belongs to schoolB!
        });

      await expect(
        service.suspendMembership(schoolA, adminUserId, targetMembershipId),
      ).rejects.toThrow('Target membership not found in this school.');
    });

    it('should throw BadRequestException when attempting to suspend the last active School Administrator', async () => {
      prisma.schoolMembership.findUnique
        .mockResolvedValueOnce(mockAdminMembership) // Admin check
        .mockResolvedValueOnce({
          id: targetMembershipId,
          schoolId: schoolA,
          role: SchoolRole.SCHOOL_ADMIN,
          status: MembershipStatus.ACTIVE,
        });

      prisma.$queryRaw.mockResolvedValueOnce([{ id: targetMembershipId }]); // Only 1 active administrator remaining

      await expect(
        service.suspendMembership(schoolA, adminUserId, targetMembershipId),
      ).rejects.toThrow(
        'Cannot suspend the last active School Administrator. Appoint another active administrator first.',
      );
    });

    it('should successfully suspend a member when not the last administrator', async () => {
      prisma.schoolMembership.findUnique
        .mockResolvedValueOnce(mockAdminMembership)
        .mockResolvedValueOnce({
          id: targetMembershipId,
          schoolId: schoolA,
          role: SchoolRole.TEACHER,
          status: MembershipStatus.ACTIVE,
        });

      prisma.schoolMembership.update.mockResolvedValueOnce({
        id: targetMembershipId,
        status: MembershipStatus.SUSPENDED,
      });

      const updated = await service.suspendMembership(schoolA, adminUserId, targetMembershipId, 'Misconduct');

      expect(updated.status).toBe(MembershipStatus.SUSPENDED);
      expect(auditLogService.logMembershipChange).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'MEMBERSHIP_SUSPENDED',
          targetMembershipId,
        }),
      );
    });

    it('should successfully reactivate a suspended member', async () => {
      prisma.schoolMembership.findUnique
        .mockResolvedValueOnce(mockAdminMembership)
        .mockResolvedValueOnce({
          id: targetMembershipId,
          schoolId: schoolA,
          status: MembershipStatus.SUSPENDED,
        });

      prisma.schoolMembership.update.mockResolvedValueOnce({
        id: targetMembershipId,
        status: MembershipStatus.ACTIVE,
      });

      const updated = await service.reactivateMembership(schoolA, adminUserId, targetMembershipId);

      expect(updated.status).toBe(MembershipStatus.ACTIVE);
      expect(auditLogService.logMembershipChange).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'MEMBERSHIP_REACTIVATED',
        }),
      );
    });

    it('should throw BadRequestException when attempting to deactivate the last active School Administrator', async () => {
      prisma.schoolMembership.findUnique
        .mockResolvedValueOnce(mockAdminMembership) // Admin check
        .mockResolvedValueOnce({
          id: targetMembershipId,
          schoolId: schoolA,
          role: SchoolRole.SCHOOL_ADMIN,
          status: MembershipStatus.ACTIVE,
        });

      prisma.$queryRaw.mockResolvedValueOnce([{ id: targetMembershipId }]); // Only 1 active administrator remaining

      await expect(
        service.deactivateMembership(schoolA, adminUserId, targetMembershipId),
      ).rejects.toThrow(
        'Cannot deactivate the last active School Administrator. Appoint another active administrator first.',
      );
    });

    it('should successfully deactivate a member when not the last administrator', async () => {
      prisma.schoolMembership.findUnique
        .mockResolvedValueOnce(mockAdminMembership)
        .mockResolvedValueOnce({
          id: targetMembershipId,
          schoolId: schoolA,
          role: SchoolRole.TEACHER,
          status: MembershipStatus.ACTIVE,
        });

      prisma.schoolMembership.update.mockResolvedValueOnce({
        id: targetMembershipId,
        status: MembershipStatus.DEACTIVATED,
      });

      const updated = await service.deactivateMembership(schoolA, adminUserId, targetMembershipId, 'Left school');

      expect(updated.status).toBe(MembershipStatus.DEACTIVATED);
      expect(auditLogService.logMembershipChange).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'MEMBERSHIP_DEACTIVATED',
          targetMembershipId,
        }),
      );
    });

    it('should throw BadRequestException when attempting to demote the last active School Administrator', async () => {
      prisma.schoolMembership.findUnique
        .mockResolvedValueOnce(mockAdminMembership)
        .mockResolvedValueOnce({
          id: targetMembershipId,
          schoolId: schoolA,
          role: SchoolRole.SCHOOL_ADMIN,
          status: MembershipStatus.ACTIVE,
        });

      prisma.$queryRaw.mockResolvedValueOnce([{ id: targetMembershipId }]);

      await expect(
        service.updateMembershipRole(schoolA, adminUserId, targetMembershipId, SchoolRole.TEACHER),
      ).rejects.toThrow(
        'Cannot change role of the last active School Administrator. Appoint another active administrator first.',
      );
    });

    it('should successfully update member role when multiple administrators exist', async () => {
      prisma.schoolMembership.findUnique
        .mockResolvedValueOnce(mockAdminMembership)
        .mockResolvedValueOnce({
          id: targetMembershipId,
          schoolId: schoolA,
          role: SchoolRole.TEACHER,
          status: MembershipStatus.ACTIVE,
        });

      prisma.schoolMembership.update.mockResolvedValueOnce({
        id: targetMembershipId,
        role: SchoolRole.SCHOOL_ADMIN,
      });

      const updated = await service.updateMembershipRole(
        schoolA,
        adminUserId,
        targetMembershipId,
        SchoolRole.SCHOOL_ADMIN,
      );

      expect(updated.role).toBe(SchoolRole.SCHOOL_ADMIN);
      expect(auditLogService.logMembershipChange).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'MEMBERSHIP_ROLE_UPDATED',
        }),
      );
    });
  });
});
