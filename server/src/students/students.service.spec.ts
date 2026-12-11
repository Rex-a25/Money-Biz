import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { BadRequestException, ConflictException } from '@nestjs/common';
import {
  StudentStatus,
  EnrollmentStatus,
  VerificationStatus,
  RelationshipType,
  SchoolRole,
} from '@prisma/client';
import { StudentsService } from './students.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogService } from '../audit/audit-log.service';

describe('StudentsService', () => {
  let service: StudentsService;
  let prisma: any;
  let auditLogService: any;

  const mockSchoolId = '11111111-1111-1111-1111-111111111111';
  const mockAdminId = '22222222-2222-2222-2222-222222222222';
  const mockStudentId = '55555555-5555-5555-5555-555555555555';
  const mockClassId = '44444444-4444-4444-4444-444444444444';
  const mockSessionId = '33333333-3333-3333-3333-333333333333';
  const mockTermId = '66666666-6666-6666-6666-666666666666';

  const mockStudent = {
    id: mockStudentId,
    schoolId: mockSchoolId,
    admissionNumber: 'ADM-2026-001',
    firstName: 'Amara',
    lastName: 'Okonkwo',
    status: StudentStatus.ACTIVE,
    enrollmentDate: new Date('2026-09-01'),
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    prisma = {
      student: {
        findUnique: jest.fn<any>(),
        findFirst: jest.fn<any>(),
        findMany: jest.fn<any>(),
        count: jest.fn<any>(),
        create: jest.fn<any>(),
        update: jest.fn<any>(),
      },
      academicSession: {
        findUnique: jest.fn<any>(),
      },
      term: {
        findUnique: jest.fn<any>(),
      },
      class: {
        findUnique: jest.fn<any>(),
      },
      classSection: {
        findUnique: jest.fn<any>(),
      },
      enrollment: {
        findUnique: jest.fn<any>(),
        findMany: jest.fn<any>(),
        count: jest.fn<any>(),
        create: jest.fn<any>(),
        update: jest.fn<any>(),
        updateMany: jest.fn<any>(),
      },
      parentProfile: {
        findUnique: jest.fn<any>(),
        create: jest.fn<any>(),
      },
      parentStudentLink: {
        findUnique: jest.fn<any>(),
        findMany: jest.fn<any>(),
        create: jest.fn<any>(),
        update: jest.fn<any>(),
      },
      schoolMembership: {
        findUnique: jest.fn<any>(),
      },
      user: {
        findUnique: jest.fn<any>(),
      },
      $transaction: jest.fn<any>((cb: any) => cb(prisma)),
    };

    auditLogService = {
      log: jest.fn<any>().mockResolvedValue(undefined as never),
    };

    service = new StudentsService(
      prisma as unknown as PrismaService,
      auditLogService as unknown as AuditLogService,
    );
  });

  describe('createStudent', () => {
    it('creates a student with unique admission number in tenant', async () => {
      prisma.student.findUnique.mockResolvedValue(null);
      prisma.student.create.mockResolvedValue(mockStudent);

      const result = await service.createStudent(
        mockSchoolId,
        {
          admissionNumber: 'ADM-2026-001',
          firstName: 'Amara',
          lastName: 'Okonkwo',
        },
        mockAdminId,
      );

      expect(result.id).toBe(mockStudentId);
      expect(prisma.student.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            admissionNumber: 'ADM-2026-001',
            schoolId: mockSchoolId,
          }),
        }),
      );
      expect(auditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'STUDENT_CREATE' }),
      );
    });

    it('rejects duplicate admission number within the same school', async () => {
      prisma.student.findUnique.mockResolvedValue(mockStudent);

      await expect(
        service.createStudent(
          mockSchoolId,
          {
            admissionNumber: 'ADM-2026-001',
            firstName: 'Amara',
            lastName: 'Okonkwo',
          },
          mockAdminId,
        ),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('enrollStudent', () => {
    it('creates enrollment for an active student', async () => {
      prisma.student.findUnique.mockResolvedValue(mockStudent);
      prisma.academicSession.findUnique.mockResolvedValue({ id: mockSessionId, schoolId: mockSchoolId });
      prisma.term.findUnique.mockResolvedValue({ id: mockTermId, sessionId: mockSessionId, schoolId: mockSchoolId });
      prisma.class.findUnique.mockResolvedValue({ id: mockClassId, schoolId: mockSchoolId, isActive: true });
      prisma.enrollment.findUnique.mockResolvedValue(null);
      prisma.enrollment.create.mockResolvedValue({
        id: 'enr-1',
        schoolId: mockSchoolId,
        studentId: mockStudentId,
        sessionId: mockSessionId,
        termId: mockTermId,
        classId: mockClassId,
        status: EnrollmentStatus.ACTIVE,
      });

      const enr = await service.enrollStudent(
        mockSchoolId,
        mockStudentId,
        {
          academicYearId: mockSessionId,
          termId: mockTermId,
          classId: mockClassId,
        },
        mockAdminId,
      );

      expect(enr.id).toBe('enr-1');
      expect(prisma.enrollment.create).toHaveBeenCalled();
    });

    it('rejects duplicate enrollment for same student in same session and term', async () => {
      prisma.student.findUnique.mockResolvedValue(mockStudent);
      prisma.academicSession.findUnique.mockResolvedValue({ id: mockSessionId, schoolId: mockSchoolId });
      prisma.term.findUnique.mockResolvedValue({ id: mockTermId, sessionId: mockSessionId, schoolId: mockSchoolId });
      prisma.class.findUnique.mockResolvedValue({ id: mockClassId, schoolId: mockSchoolId, isActive: true });
      prisma.enrollment.findUnique.mockResolvedValue({ id: 'existing-enr' });

      await expect(
        service.enrollStudent(
          mockSchoolId,
          mockStudentId,
          {
            academicYearId: mockSessionId,
            termId: mockTermId,
            classId: mockClassId,
          },
          mockAdminId,
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('rejects enrollment if section has reached full capacity', async () => {
      const mockSectionId = 'sec-full-1';
      prisma.student.findUnique.mockResolvedValue(mockStudent);
      prisma.academicSession.findUnique.mockResolvedValue({ id: mockSessionId, schoolId: mockSchoolId });
      prisma.term.findUnique.mockResolvedValue({ id: mockTermId, sessionId: mockSessionId, schoolId: mockSchoolId });
      prisma.class.findUnique.mockResolvedValue({ id: mockClassId, schoolId: mockSchoolId, isActive: true });
      prisma.classSection.findUnique.mockResolvedValue({
        id: mockSectionId,
        schoolId: mockSchoolId,
        classId: mockClassId,
        name: 'Gold',
        capacity: 30,
      });
      prisma.enrollment.count.mockResolvedValue(30); // 30 enrolled out of 30

      await expect(
        service.enrollStudent(
          mockSchoolId,
          mockStudentId,
          {
            academicYearId: mockSessionId,
            termId: mockTermId,
            classId: mockClassId,
            sectionId: mockSectionId,
          },
          mockAdminId,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Parent Relationships & Verification', () => {
    it('creates parent link with PENDING verification status', async () => {
      prisma.student.findUnique.mockResolvedValue(mockStudent);
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: 'mem-parent-1',
        role: SchoolRole.PARENT,
        schoolId: mockSchoolId,
      });
      prisma.parentProfile.findUnique.mockResolvedValue({
        id: 'parent-prof-1',
        membershipId: 'mem-parent-1',
        schoolId: mockSchoolId,
      });
      prisma.parentStudentLink.findUnique.mockResolvedValue(null);
      prisma.parentStudentLink.create.mockResolvedValue({
        id: 'link-1',
        schoolId: mockSchoolId,
        parentProfileId: 'parent-prof-1',
        studentId: mockStudentId,
        relationshipType: RelationshipType.MOTHER,
        verificationStatus: VerificationStatus.PENDING,
      });

      const link = await service.createParentLink(
        mockSchoolId,
        mockStudentId,
        {
          parentMembershipId: 'mem-parent-1',
          relationshipType: RelationshipType.MOTHER,
        },
        mockAdminId,
      );

      expect(link.verificationStatus).toBe(VerificationStatus.PENDING);
    });

    it('approves parent link and sets VERIFIED with verifier ID', async () => {
      prisma.parentStudentLink.findUnique.mockResolvedValue({
        id: 'link-1',
        schoolId: mockSchoolId,
        verificationStatus: VerificationStatus.PENDING,
      });
      prisma.parentStudentLink.update.mockResolvedValue({
        id: 'link-1',
        verificationStatus: VerificationStatus.VERIFIED,
        verifiedByUserId: mockAdminId,
        verifiedAt: new Date(),
      });

      const verified = await service.verifyParentLink(
        mockSchoolId,
        'link-1',
        mockAdminId,
      );

      expect(verified.verificationStatus).toBe(VerificationStatus.VERIFIED);
      expect(auditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'PARENT_LINK_VERIFY' }),
      );
    });

    it('getVerifiedStudentsForParent returns only VERIFIED relationships', async () => {
      const parentUserId = 'user-parent-1';
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: 'mem-1',
        userId: parentUserId,
        schoolId: mockSchoolId,
        role: SchoolRole.PARENT,
      });
      prisma.parentProfile.findUnique.mockResolvedValue({
        id: 'prof-1',
        membershipId: 'mem-1',
        schoolId: mockSchoolId,
      });
      prisma.parentStudentLink.findMany.mockResolvedValue([
        {
          id: 'link-verified',
          relationshipType: RelationshipType.FATHER,
          isPrimary: true,
          student: mockStudent,
        },
      ]);

      const result = await service.getVerifiedStudentsForParent(
        mockSchoolId,
        parentUserId,
      );

      expect(result.length).toBe(1);
      expect(result[0].student.id).toBe(mockStudentId);
      expect(prisma.parentStudentLink.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            verificationStatus: VerificationStatus.VERIFIED,
          }),
        }),
      );
    });
  });
});
