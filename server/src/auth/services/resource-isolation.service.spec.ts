import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { SchoolRole, VerificationStatus } from '@prisma/client';
import { ResourceIsolationService } from './resource-isolation.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('ResourceIsolationService', () => {
  let service: ResourceIsolationService;
  let prisma: {
    classMasterAssignment: {
      findFirst: ReturnType<typeof jest.fn>;
    };
    teacherAssignment: {
      findFirst: ReturnType<typeof jest.fn>;
    };
    parentProfile: {
      findUnique: ReturnType<typeof jest.fn>;
    };
    parentStudentLink: {
      findUnique: ReturnType<typeof jest.fn>;
      findMany: ReturnType<typeof jest.fn>;
    };
    student: {
      findUnique: ReturnType<typeof jest.fn>;
    };
    enrollment: {
      findFirst: ReturnType<typeof jest.fn>;
    };
    invoice: {
      findUnique: ReturnType<typeof jest.fn>;
    };
    payment: {
      findUnique: ReturnType<typeof jest.fn>;
    };
  };

  const schoolA = '11111111-1111-4111-8111-111111111111';
  const schoolB = '22222222-2222-4222-8222-222222222222';
  const teacherMembershipId = '33333333-3333-4333-8333-333333333333';
  const parentMembershipId = '44444444-4444-4444-8444-444444444444';
  const classId = '55555555-5555-4555-8555-555555555555';
  const subjectId = '66666666-6666-4666-8666-666666666666';
  const studentId = '77777777-7777-4777-8777-777777777777';
  const userId = '88888888-8888-4888-8888-888888888888';
  const invoiceId = '99999999-9999-4999-8999-999999999999';

  beforeEach(() => {
    prisma = {
      classMasterAssignment: {
        findFirst: jest.fn<any>(),
      },
      teacherAssignment: {
        findFirst: jest.fn<any>(),
      },
      parentProfile: {
        findUnique: jest.fn<any>(),
      },
      parentStudentLink: {
        findUnique: jest.fn<any>(),
        findMany: jest.fn<any>(),
      },
      student: {
        findUnique: jest.fn<any>(),
      },
      enrollment: {
        findFirst: jest.fn<any>(),
      },
      invoice: {
        findUnique: jest.fn<any>(),
      },
      payment: {
        findUnique: jest.fn<any>(),
      },
    };

    service = new ResourceIsolationService(prisma as unknown as PrismaService);
  });

  describe('assertSchoolTenantMatch', () => {
    it('should pass when targetSchoolId matches verifiedSchoolId', () => {
      expect(() => service.assertSchoolTenantMatch(schoolA, schoolA)).not.toThrow();
    });

    it('should throw ForbiddenException on cross-school mismatch', () => {
      expect(() => service.assertSchoolTenantMatch(schoolB, schoolA)).toThrow(
        'Tenant isolation violation: Cannot access or manipulate records from another school.',
      );
    });
  });

  describe('assertTeacherClassAccess', () => {
    it('should pass if teacher is assigned as Class Master', async () => {
      prisma.classMasterAssignment.findFirst.mockResolvedValueOnce({ id: 'cm-1' });

      await expect(
        service.assertTeacherClassAccess(teacherMembershipId, schoolA, classId),
      ).resolves.toBe(true);
    });

    it('should pass if teacher is assigned as Subject Teacher in that class', async () => {
      prisma.classMasterAssignment.findFirst.mockResolvedValueOnce(null);
      prisma.teacherAssignment.findFirst.mockResolvedValueOnce({ id: 'ta-1' });

      await expect(
        service.assertTeacherClassAccess(teacherMembershipId, schoolA, classId),
      ).resolves.toBe(true);
    });

    it('should throw ForbiddenException if teacher is not assigned to class in any capacity', async () => {
      prisma.classMasterAssignment.findFirst.mockResolvedValueOnce(null);
      prisma.teacherAssignment.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.assertTeacherClassAccess(teacherMembershipId, schoolA, classId),
      ).rejects.toThrow('Access denied: You are not assigned to instruct or oversee this class.');
    });
  });

  describe('assertTeacherSubjectAccess', () => {
    it('should pass if teacher is assigned to the specific subject in that class', async () => {
      prisma.teacherAssignment.findFirst.mockResolvedValueOnce({ id: 'ta-math' });

      await expect(
        service.assertTeacherSubjectAccess(teacherMembershipId, schoolA, classId, subjectId),
      ).resolves.toBe(true);
    });

    it('should throw ForbiddenException if teacher is not assigned to subject in that class', async () => {
      prisma.teacherAssignment.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.assertTeacherSubjectAccess(teacherMembershipId, schoolA, classId, subjectId),
      ).rejects.toThrow('Access denied: You are not assigned to teach this subject in this class.');
    });
  });

  describe('assertParentStudentAccess', () => {
    it('should throw ForbiddenException if parent profile does not exist', async () => {
      prisma.parentProfile.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.assertParentStudentAccess(parentMembershipId, schoolA, studentId),
      ).rejects.toThrow('Access denied: Parent profile not established for this membership.');
    });

    it('should throw ForbiddenException if student is not linked to parent profile', async () => {
      prisma.parentProfile.findUnique.mockResolvedValueOnce({ id: 'pp-1' });
      prisma.parentStudentLink.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.assertParentStudentAccess(parentMembershipId, schoolA, studentId),
      ).rejects.toThrow('Access denied: This student is not linked to your parent account.');
    });

    it('should throw ForbiddenException if link belongs to another school (tenant isolation)', async () => {
      prisma.parentProfile.findUnique.mockResolvedValueOnce({ id: 'pp-1' });
      prisma.parentStudentLink.findUnique.mockResolvedValueOnce({
        id: 'psl-1',
        schoolId: schoolB,
        verificationStatus: VerificationStatus.VERIFIED,
      });

      await expect(
        service.assertParentStudentAccess(parentMembershipId, schoolA, studentId),
      ).rejects.toThrow('Access denied: This student is not linked to your parent account.');
    });

    it('should throw ForbiddenException if relationship verification status is PENDING', async () => {
      prisma.parentProfile.findUnique.mockResolvedValueOnce({ id: 'pp-1' });
      prisma.parentStudentLink.findUnique.mockResolvedValueOnce({
        id: 'psl-1',
        schoolId: schoolA,
        verificationStatus: VerificationStatus.PENDING,
      });

      await expect(
        service.assertParentStudentAccess(parentMembershipId, schoolA, studentId),
      ).rejects.toThrow(
        'Access denied: Parent-student link verification status is PENDING. Only verified relationships can access student records.',
      );
    });

    it('should throw ForbiddenException if relationship verification status is REJECTED', async () => {
      prisma.parentProfile.findUnique.mockResolvedValueOnce({ id: 'pp-1' });
      prisma.parentStudentLink.findUnique.mockResolvedValueOnce({
        id: 'psl-1',
        schoolId: schoolA,
        verificationStatus: VerificationStatus.REJECTED,
      });

      await expect(
        service.assertParentStudentAccess(parentMembershipId, schoolA, studentId),
      ).rejects.toThrow(
        'Access denied: Parent-student link verification status is REJECTED. Only verified relationships can access student records.',
      );
    });

    it('should pass if student is actively and verified linked in the same school', async () => {
      prisma.parentProfile.findUnique.mockResolvedValueOnce({ id: 'pp-1' });
      prisma.parentStudentLink.findUnique.mockResolvedValueOnce({
        id: 'psl-1',
        schoolId: schoolA,
        verificationStatus: VerificationStatus.VERIFIED,
      });

      await expect(
        service.assertParentStudentAccess(parentMembershipId, schoolA, studentId),
      ).resolves.toBe(true);
    });
  });

  describe('getVerifiedStudentIdsForParent', () => {
    it('returns empty array if parent profile does not exist', async () => {
      prisma.parentProfile.findUnique.mockResolvedValueOnce(null);

      const result = await service.getVerifiedStudentIdsForParent(parentMembershipId, schoolA);
      expect(result).toEqual([]);
    });

    it('returns array of verified student IDs for parent profile', async () => {
      prisma.parentProfile.findUnique.mockResolvedValueOnce({ id: 'pp-1' });
      prisma.parentStudentLink.findMany.mockResolvedValueOnce([
        { studentId: 'student-1' },
        { studentId: 'student-2' },
      ]);

      const result = await service.getVerifiedStudentIdsForParent(parentMembershipId, schoolA);
      expect(result).toEqual(['student-1', 'student-2']);
      expect(prisma.parentStudentLink.findMany).toHaveBeenCalledWith({
        where: {
          schoolId: schoolA,
          parentProfileId: 'pp-1',
          verificationStatus: VerificationStatus.VERIFIED,
        },
        select: { studentId: true },
      });
    });
  });

  describe('assertInvoiceAccess', () => {
    it('allows SCHOOL_ADMIN full access to school invoices', async () => {
      const result = await service.assertInvoiceAccess({
        membership: { id: 'm-admin', schoolId: schoolA, role: SchoolRole.SCHOOL_ADMIN } as any,
        userId,
        schoolId: schoolA,
        invoiceId,
      });
      expect(result).toBe(true);
    });

    it('strictly forbids TEACHER from accessing school invoices', async () => {
      await expect(
        service.assertInvoiceAccess({
          membership: { id: teacherMembershipId, schoolId: schoolA, role: SchoolRole.TEACHER } as any,
          userId,
          schoolId: schoolA,
          invoiceId,
        }),
      ).rejects.toThrow('Access denied: Instructional staff have no access to school financial records.');
    });

    it('verifies PARENT invoice access strictly against VERIFIED linked children', async () => {
      prisma.invoice.findUnique.mockResolvedValueOnce({
        id: invoiceId,
        schoolId: schoolA,
        studentId,
      });
      prisma.parentProfile.findUnique.mockResolvedValueOnce({ id: 'pp-1' });
      prisma.parentStudentLink.findUnique.mockResolvedValueOnce({
        id: 'psl-1',
        schoolId: schoolA,
        verificationStatus: VerificationStatus.VERIFIED,
      });

      const result = await service.assertInvoiceAccess({
        membership: { id: parentMembershipId, schoolId: schoolA, role: SchoolRole.PARENT } as any,
        userId,
        schoolId: schoolA,
        invoiceId,
      });
      expect(result).toBe(true);
    });

    it('rejects PARENT invoice access if child relationship is PENDING', async () => {
      prisma.invoice.findUnique.mockResolvedValueOnce({
        id: invoiceId,
        schoolId: schoolA,
        studentId,
      });
      prisma.parentProfile.findUnique.mockResolvedValueOnce({ id: 'pp-1' });
      prisma.parentStudentLink.findUnique.mockResolvedValueOnce({
        id: 'psl-1',
        schoolId: schoolA,
        verificationStatus: VerificationStatus.PENDING,
      });

      await expect(
        service.assertInvoiceAccess({
          membership: { id: parentMembershipId, schoolId: schoolA, role: SchoolRole.PARENT } as any,
          userId,
          schoolId: schoolA,
          invoiceId,
        }),
      ).rejects.toThrow('Access denied: Parent-student link verification status is PENDING.');
    });

    it('allows STUDENT to access their own invoice', async () => {
      prisma.invoice.findUnique.mockResolvedValueOnce({
        id: invoiceId,
        schoolId: schoolA,
        studentId,
      });
      prisma.student.findUnique.mockResolvedValueOnce({
        id: studentId,
        schoolId: schoolA,
        userId,
      });

      const result = await service.assertInvoiceAccess({
        membership: { id: 'm-student', schoolId: schoolA, role: SchoolRole.STUDENT } as any,
        userId,
        schoolId: schoolA,
        invoiceId,
      });
      expect(result).toBe(true);
    });
  });

  describe('assertStudentOwnRecord', () => {
    it('should throw NotFoundException if student does not exist in school', async () => {
      prisma.student.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.assertStudentOwnRecord(userId, schoolA, studentId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if student record belongs to a different user account', async () => {
      prisma.student.findUnique.mockResolvedValueOnce({
        id: studentId,
        schoolId: schoolA,
        userId: 'other-user-uuid',
      });

      await expect(
        service.assertStudentOwnRecord(userId, schoolA, studentId),
      ).rejects.toThrow('Access denied: You can only access your own student record.');
    });

    it('should pass if student record belongs to requesting user', async () => {
      prisma.student.findUnique.mockResolvedValueOnce({
        id: studentId,
        schoolId: schoolA,
        userId: userId,
      });

      await expect(
        service.assertStudentOwnRecord(userId, schoolA, studentId),
      ).resolves.toBe(true);
    });
  });

  describe('assertStudentAccessByRole', () => {
    it('SCHOOL_ADMIN should have entire-school access automatically', async () => {
      const result = await service.assertStudentAccessByRole({
        membership: { id: 'm-1', schoolId: schoolA, role: SchoolRole.SCHOOL_ADMIN } as any,
        userId,
        schoolId: schoolA,
        studentId,
      });

      expect(result).toBe(true);
    });

    it('TEACHER should be checked against class enrollment', async () => {
      prisma.enrollment.findFirst.mockResolvedValueOnce({ classId });
      prisma.classMasterAssignment.findFirst.mockResolvedValueOnce({ id: 'cm-1' });

      const result = await service.assertStudentAccessByRole({
        membership: { id: teacherMembershipId, schoolId: schoolA, role: SchoolRole.TEACHER } as any,
        userId,
        schoolId: schoolA,
        studentId,
      });

      expect(result).toBe(true);
    });

    it('PARENT should be checked via linked child', async () => {
      prisma.parentProfile.findUnique.mockResolvedValueOnce({ id: 'pp-1' });
      prisma.parentStudentLink.findUnique.mockResolvedValueOnce({
        id: 'psl-1',
        schoolId: schoolA,
        verificationStatus: VerificationStatus.VERIFIED,
      });

      const result = await service.assertStudentAccessByRole({
        membership: { id: parentMembershipId, schoolId: schoolA, role: SchoolRole.PARENT } as any,
        userId,
        schoolId: schoolA,
        studentId,
      });

      expect(result).toBe(true);
    });

    it('STUDENT should be checked via own record', async () => {
      prisma.student.findUnique.mockResolvedValueOnce({
        id: studentId,
        schoolId: schoolA,
        userId,
      });

      const result = await service.assertStudentAccessByRole({
        membership: { id: 'm-student', schoolId: schoolA, role: SchoolRole.STUDENT } as any,
        userId,
        schoolId: schoolA,
        studentId,
      });

      expect(result).toBe(true);
    });
  });

  describe('assertPaymentAccess', () => {
    const paymentId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

    it('rejects cross-school membership even for SCHOOL_ADMIN', async () => {
      await expect(
        service.assertPaymentAccess({
          membership: { id: 'm-admin-b', schoolId: schoolB, role: SchoolRole.SCHOOL_ADMIN } as any,
          userId,
          schoolId: schoolA,
          paymentId,
        }),
      ).rejects.toThrow('Tenant isolation violation');
    });

    it('strictly forbids TEACHER from accessing payment records', async () => {
      await expect(
        service.assertPaymentAccess({
          membership: { id: teacherMembershipId, schoolId: schoolA, role: SchoolRole.TEACHER } as any,
          userId,
          schoolId: schoolA,
          paymentId,
        }),
      ).rejects.toThrow(
        'Access denied: Instructional staff have no access to school financial records.',
      );
    });

    it('allows SCHOOL_ADMIN within own school', async () => {
      await expect(
        service.assertPaymentAccess({
          membership: { id: 'm-admin', schoolId: schoolA, role: SchoolRole.SCHOOL_ADMIN } as any,
          userId,
          schoolId: schoolA,
          paymentId,
        }),
      ).resolves.toBe(true);
    });

    it('throws NotFoundException when payment does not exist in school', async () => {
      prisma.payment.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.assertPaymentAccess({
          membership: { id: parentMembershipId, schoolId: schoolA, role: SchoolRole.PARENT } as any,
          userId,
          schoolId: schoolA,
          paymentId,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('enforces VERIFIED parent-child link for PARENT and rejects PENDING/REJECTED links', async () => {
      prisma.payment.findUnique.mockResolvedValue({
        id: paymentId,
        schoolId: schoolA,
        invoice: { id: invoiceId, schoolId: schoolA, studentId },
      });

      // PENDING rejected
      prisma.parentProfile.findUnique.mockResolvedValueOnce({ id: 'pp-1' });
      prisma.parentStudentLink.findUnique.mockResolvedValueOnce({
        id: 'psl-pending',
        schoolId: schoolA,
        verificationStatus: VerificationStatus.PENDING,
      });

      await expect(
        service.assertPaymentAccess({
          membership: { id: parentMembershipId, schoolId: schoolA, role: SchoolRole.PARENT } as any,
          userId,
          schoolId: schoolA,
          paymentId,
        }),
      ).rejects.toThrow('verification status is PENDING');

      // VERIFIED allowed
      prisma.parentProfile.findUnique.mockResolvedValueOnce({ id: 'pp-1' });
      prisma.parentStudentLink.findUnique.mockResolvedValueOnce({
        id: 'psl-verified',
        schoolId: schoolA,
        verificationStatus: VerificationStatus.VERIFIED,
      });

      await expect(
        service.assertPaymentAccess({
          membership: { id: parentMembershipId, schoolId: schoolA, role: SchoolRole.PARENT } as any,
          userId,
          schoolId: schoolA,
          paymentId,
        }),
      ).resolves.toBe(true);
    });

    it('enforces own-record isolation for STUDENT', async () => {
      prisma.payment.findUnique.mockResolvedValue({
        id: paymentId,
        schoolId: schoolA,
        invoice: { id: invoiceId, schoolId: schoolA, studentId },
      });

      // Other student's payment rejected
      prisma.student.findUnique.mockResolvedValueOnce({
        id: studentId,
        schoolId: schoolA,
        userId: 'different-user-id',
      });

      await expect(
        service.assertPaymentAccess({
          membership: { id: 'm-student', schoolId: schoolA, role: SchoolRole.STUDENT } as any,
          userId,
          schoolId: schoolA,
          paymentId,
        }),
      ).rejects.toThrow('Access denied: You can only access your own student record.');

      // Own payment allowed
      prisma.student.findUnique.mockResolvedValueOnce({
        id: studentId,
        schoolId: schoolA,
        userId,
      });

      await expect(
        service.assertPaymentAccess({
          membership: { id: 'm-student', schoolId: schoolA, role: SchoolRole.STUDENT } as any,
          userId,
          schoolId: schoolA,
          paymentId,
        }),
      ).resolves.toBe(true);
    });
  });
});
