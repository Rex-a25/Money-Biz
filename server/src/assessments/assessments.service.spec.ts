import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { SchoolRole, ReportCardStatus, EnrollmentStatus, AttendanceStatus, VerificationStatus } from '@prisma/client';
import { AssessmentsService } from './assessments.service';

describe('AssessmentsService', () => {
  let service: AssessmentsService;
  let prisma: any;
  let auditLogService: any;

  const mockSchoolId = '11111111-1111-1111-1111-111111111111';
  const mockAdminUserId = '22222222-2222-2222-2222-222222222222';
  const mockTeacherUserId = '33333333-3333-3333-3333-333333333333';
  const mockTeacherMembershipId = '44444444-4444-4444-4444-444444444444';
  const mockClassId = '55555555-5555-5555-5555-555555555555';
  const mockSubjectId = '66666666-6666-6666-6666-666666666666';
  const mockComponentId = '77777777-7777-7777-7777-777777777777';
  const mockEnrollmentId = '88888888-8888-8888-8888-888888888888';
  const mockStudentId = '99999999-9999-9999-9999-999999999999';
  const mockSessionId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const mockTermId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

  beforeEach(() => {
    prisma = {
      assessmentScheme: {
        updateMany: jest.fn<any>(),
        create: jest.fn<any>(),
        findMany: jest.fn<any>(),
      },
      classSubject: {
        upsert: jest.fn<any>(),
      },
      gradeScale: {
        updateMany: jest.fn<any>(),
        create: jest.fn<any>(),
        findMany: jest.fn<any>(),
        findFirst: jest.fn<any>(),
      },
      schoolMembership: {
        findUnique: jest.fn<any>(),
      },
      teacherAssignment: {
        findFirst: jest.fn<any>(),
      },
      classMasterAssignment: {
        findFirst: jest.fn<any>(),
      },
      assessmentComponent: {
        findUnique: jest.fn<any>(),
      },
      enrollment: {
        findMany: jest.fn<any>(),
      },
      assessmentGrade: {
        upsert: jest.fn<any>(),
        findMany: jest.fn<any>(),
      },
      subjectResult: {
        upsert: jest.fn<any>(),
        updateMany: jest.fn<any>(),
      },
      reportCard: {
        upsert: jest.fn<any>(),
        findFirst: jest.fn<any>(),
        findMany: jest.fn<any>(),
        update: jest.fn<any>(),
        updateMany: jest.fn<any>(),
      },
      student: {
        findUnique: jest.fn<any>(),
      },
      $transaction: jest.fn<any>((input: any) => {
        if (typeof input === 'function') {
          return input(prisma);
        }
        return Promise.all(input);
      }),
    };

    auditLogService = {
      log: jest.fn<any>().mockResolvedValue(undefined as never),
    };

    service = new AssessmentsService(prisma, auditLogService);
  });

  describe('recordBatchGrades', () => {
    it('successfully records assessment grades within maxScore', async () => {
      // 1. Teacher membership & assignment
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: mockTeacherMembershipId,
        schoolId: mockSchoolId,
        role: SchoolRole.TEACHER,
      });
      prisma.teacherAssignment.findFirst.mockResolvedValue({ id: 'assign-1' });

      // 2. Component with maxScore 20
      prisma.assessmentComponent.findUnique.mockResolvedValue({
        id: mockComponentId,
        schoolId: mockSchoolId,
        name: 'Continuous Assessment 1',
        maxScore: 20,
      });

      // 3. Valid enrollment in class
      prisma.enrollment.findMany.mockResolvedValue([{ id: mockEnrollmentId }]);

      // 4. Grade upsert
      prisma.assessmentGrade.upsert.mockResolvedValue({
        id: 'grade-1',
        enrollmentId: mockEnrollmentId,
        subjectId: mockSubjectId,
        componentId: mockComponentId,
        score: 18,
      });

      const res = await service.recordBatchGrades(mockSchoolId, mockTeacherUserId, {
        classId: mockClassId,
        subjectId: mockSubjectId,
        componentId: mockComponentId,
        grades: [{ enrollmentId: mockEnrollmentId, score: 18, teacherRemarks: 'Great' }],
      });

      expect(res.savedCount).toBe(1);
      expect(auditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'GRADES_RECORD' }),
      );
    });

    it('rejects grade entry if score exceeds component maxScore', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: mockTeacherMembershipId,
        schoolId: mockSchoolId,
        role: SchoolRole.TEACHER,
      });
      prisma.teacherAssignment.findFirst.mockResolvedValue({ id: 'assign-1' });

      prisma.assessmentComponent.findUnique.mockResolvedValue({
        id: mockComponentId,
        schoolId: mockSchoolId,
        name: 'CA 1',
        maxScore: 20,
      });

      await expect(
        service.recordBatchGrades(mockSchoolId, mockTeacherUserId, {
          classId: mockClassId,
          subjectId: mockSubjectId,
          componentId: mockComponentId,
          grades: [{ enrollmentId: mockEnrollmentId, score: 25 }],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects grade entry if teacher is not assigned to the subject and class', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: mockTeacherMembershipId,
        schoolId: mockSchoolId,
        role: SchoolRole.TEACHER,
      });
      prisma.teacherAssignment.findFirst.mockResolvedValue(null);

      await expect(
        service.recordBatchGrades(mockSchoolId, mockTeacherUserId, {
          classId: mockClassId,
          subjectId: mockSubjectId,
          componentId: mockComponentId,
          grades: [{ enrollmentId: mockEnrollmentId, score: 15 }],
        }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('calculateSubjectResults', () => {
    it('aggregates component scores and maps to matching grade band', async () => {
      prisma.enrollment.findMany.mockResolvedValue([
        { id: mockEnrollmentId, classId: mockClassId },
      ]);

      prisma.gradeScale.findFirst.mockResolvedValue({
        id: 'scale-1',
        bands: [
          { gradeLetter: 'A1', minScore: 75, maxScore: 100, remarks: 'Excellent' },
          { gradeLetter: 'B2', minScore: 65, maxScore: 74.99, remarks: 'Very Good' },
          { gradeLetter: 'F9', minScore: 0, maxScore: 39.99, remarks: 'Fail' },
        ],
      });

      prisma.assessmentGrade.findMany.mockResolvedValue([
        { enrollmentId: mockEnrollmentId, score: 18 },
        { enrollmentId: mockEnrollmentId, score: 19 },
        { enrollmentId: mockEnrollmentId, score: 50 },
      ]);

      prisma.subjectResult.upsert.mockResolvedValue({
        id: 'res-1',
        enrollmentId: mockEnrollmentId,
        subjectId: mockSubjectId,
        totalScore: 87,
        gradeLetter: 'A1',
      });

      const res = await service.calculateSubjectResults(mockSchoolId, mockAdminUserId, {
        classId: mockClassId,
        subjectId: mockSubjectId,
        sessionId: mockSessionId,
      });

      expect(res.resultsCount).toBe(1);
      expect(auditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'RESULTS_CALCULATE' }),
      );
    });
  });

  describe('generateReportCards & publishReportCards', () => {
    it('generates report card with total score, average, and attendance in DRAFT status', async () => {
      prisma.enrollment.findMany.mockResolvedValue([
        {
          id: mockEnrollmentId,
          student: {
            id: mockStudentId,
            firstName: 'David',
            lastName: 'Adeleke',
            admissionNumber: 'ADM-001',
          },
          subjectResults: [{ totalScore: 80 }, { totalScore: 90 }],
          attendanceRecords: [
            { status: AttendanceStatus.PRESENT },
            { status: AttendanceStatus.PRESENT },
          ],
          reportCard: null,
        },
      ]);

      prisma.reportCard.upsert.mockResolvedValue({
        id: 'rc-1',
        enrollmentId: mockEnrollmentId,
        status: ReportCardStatus.DRAFT,
      });
      prisma.subjectResult.updateMany.mockResolvedValue({ count: 2 });

      const res = await service.generateReportCards(mockSchoolId, mockAdminUserId, {
        classId: mockClassId,
        sessionId: mockSessionId,
        termId: mockTermId,
      });

      expect(res.count).toBe(1);
      expect(res.generatedCount).toBe(1);
      expect(res.skippedCount).toBe(0);
      expect(auditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'REPORT_CARDS_GENERATE' }),
      );
    });

    it('skips PUBLISHED report cards during compilation and reports them', async () => {
      prisma.enrollment.findMany.mockResolvedValue([
        {
          id: mockEnrollmentId,
          student: {
            id: mockStudentId,
            firstName: 'David',
            lastName: 'Adeleke',
            admissionNumber: 'ADM-001',
          },
          subjectResults: [{ totalScore: 86 }],
          attendanceRecords: [{ status: AttendanceStatus.PRESENT }],
          reportCard: {
            id: 'rc-published-1',
            status: ReportCardStatus.PUBLISHED,
            totalScore: 89.5,
          },
        },
      ]);

      const res = await service.generateReportCards(mockSchoolId, mockAdminUserId, {
        classId: mockClassId,
        sessionId: mockSessionId,
        termId: mockTermId,
      });

      expect(res.count).toBe(0);
      expect(res.generatedCount).toBe(0);
      expect(res.skippedCount).toBe(1);
      expect(res.skippedCards).toHaveLength(1);
      expect(res.skippedCards[0].reportCardId).toBe('rc-published-1');
      expect(res.skippedCards[0].admissionNumber).toBe('ADM-001');
      expect(prisma.reportCard.upsert).not.toHaveBeenCalled();
    });

    it('updates DRAFT report cards correctly while preserving remarks', async () => {
      prisma.enrollment.findMany.mockResolvedValue([
        {
          id: mockEnrollmentId,
          student: {
            id: mockStudentId,
            firstName: 'David',
            lastName: 'Adeleke',
            admissionNumber: 'ADM-001',
          },
          subjectResults: [{ totalScore: 86 }],
          attendanceRecords: [{ status: AttendanceStatus.PRESENT }],
          reportCard: {
            id: 'rc-draft-1',
            status: ReportCardStatus.DRAFT,
            teacherRemarks: 'Original custom teacher remark',
            principalRemarks: 'Original custom principal remark',
          },
        },
      ]);

      prisma.reportCard.upsert.mockResolvedValue({
        id: 'rc-draft-1',
        enrollmentId: mockEnrollmentId,
        totalScore: 86,
        averageScore: 86,
        status: ReportCardStatus.DRAFT,
      });
      prisma.subjectResult.updateMany.mockResolvedValue({ count: 1 });

      const res = await service.generateReportCards(mockSchoolId, mockAdminUserId, {
        classId: mockClassId,
        sessionId: mockSessionId,
        termId: mockTermId,
      });

      expect(res.generatedCount).toBe(1);
      expect(prisma.reportCard.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: {
            totalScore: 86,
            averageScore: 86,
            attendancePercentage: 100,
          },
        }),
      );
    });

    it('handles zero or incomplete subject results safely', async () => {
      prisma.enrollment.findMany.mockResolvedValue([
        {
          id: mockEnrollmentId,
          student: {
            id: mockStudentId,
            firstName: 'New',
            lastName: 'Student',
            admissionNumber: 'ADM-999',
          },
          subjectResults: [],
          attendanceRecords: [],
          reportCard: null,
        },
      ]);

      prisma.reportCard.upsert.mockResolvedValue({
        id: 'rc-empty-1',
        totalScore: 0,
        averageScore: 0,
        attendancePercentage: 100,
        status: ReportCardStatus.DRAFT,
      });
      prisma.subjectResult.updateMany.mockResolvedValue({ count: 0 });

      const res = await service.generateReportCards(mockSchoolId, mockAdminUserId, {
        classId: mockClassId,
        sessionId: mockSessionId,
        termId: mockTermId,
      });

      expect(res.generatedCount).toBe(1);
      expect(prisma.reportCard.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({
            totalScore: 0,
            averageScore: 0,
            attendancePercentage: 100,
          }),
        }),
      );
    });

    it('ensures compilation transaction failure rolls back all changes', async () => {
      prisma.enrollment.findMany.mockResolvedValue([
        {
          id: mockEnrollmentId,
          student: {
            id: mockStudentId,
            firstName: 'David',
            lastName: 'Adeleke',
            admissionNumber: 'ADM-001',
          },
          subjectResults: [{ totalScore: 80 }],
          attendanceRecords: [],
          reportCard: null,
        },
      ]);

      prisma.$transaction.mockImplementationOnce(async () => {
        throw new Error('Database transaction abort');
      });

      await expect(
        service.generateReportCards(mockSchoolId, mockAdminUserId, {
          classId: mockClassId,
          sessionId: mockSessionId,
          termId: mockTermId,
        }),
      ).rejects.toThrow('Database transaction abort');
    });

    it('publishes report cards and sets results to published', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: 'admin-mem',
        role: SchoolRole.SCHOOL_ADMIN,
      });

      prisma.reportCard.findMany.mockResolvedValue([
        { id: 'rc-1', enrollmentId: mockEnrollmentId },
      ]);

      prisma.reportCard.updateMany.mockResolvedValue({ count: 1 });
      prisma.subjectResult.updateMany.mockResolvedValue({ count: 2 });

      const res = await service.publishReportCards(mockSchoolId, mockAdminUserId, {
        classId: mockClassId,
      });

      expect(res.publishedCount).toBe(1);
      expect(auditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'REPORT_CARDS_PUBLISH' }),
      );
    });
  });

  describe('recallReportCard', () => {
    it('rejects recall when user is not SCHOOL_ADMIN', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: mockTeacherMembershipId,
        role: SchoolRole.TEACHER,
      });

      await expect(
        service.recallReportCard(mockSchoolId, mockTeacherUserId, 'rc-1', {
          reason: 'Need to correct grade',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('rejects cross-tenant or nonexistent report card with NotFoundException', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: 'admin-mem',
        role: SchoolRole.SCHOOL_ADMIN,
      });
      prisma.reportCard.findFirst.mockResolvedValue(null);

      await expect(
        service.recallReportCard(mockSchoolId, mockAdminUserId, 'rc-other-school', {
          reason: 'Administrative recall',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('rejects recall if report card is already in DRAFT status', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: 'admin-mem',
        role: SchoolRole.SCHOOL_ADMIN,
      });
      prisma.reportCard.findFirst.mockResolvedValue({
        id: 'rc-draft',
        schoolId: mockSchoolId,
        status: ReportCardStatus.DRAFT,
        enrollment: {
          studentId: mockStudentId,
          student: { firstName: 'David', lastName: 'Adeleke', admissionNumber: 'ADM-001' },
        },
      });

      await expect(
        service.recallReportCard(mockSchoolId, mockAdminUserId, 'rc-draft', {
          reason: 'Already in draft',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('successfully recalls a PUBLISHED report card, resets status to DRAFT, and creates audit log', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: 'admin-mem',
        role: SchoolRole.SCHOOL_ADMIN,
      });
      prisma.reportCard.findFirst.mockResolvedValue({
        id: 'rc-published-1',
        schoolId: mockSchoolId,
        status: ReportCardStatus.PUBLISHED,
        publishedAt: new Date('2026-11-07T12:00:00Z'),
        publishedByMembershipId: 'admin-mem',
        enrollmentId: mockEnrollmentId,
        enrollment: {
          studentId: mockStudentId,
          student: { id: mockStudentId, firstName: 'David', lastName: 'Adeleke', admissionNumber: 'ADM-001' },
        },
      });

      prisma.reportCard.update.mockResolvedValue({
        id: 'rc-published-1',
        status: ReportCardStatus.DRAFT,
        publishedAt: null,
        publishedByMembershipId: null,
        enrollment: {
          student: { firstName: 'David', lastName: 'Adeleke', admissionNumber: 'ADM-001' },
        },
      });
      prisma.subjectResult.updateMany.mockResolvedValue({ count: 1 });

      const res = await service.recallReportCard(mockSchoolId, mockAdminUserId, 'rc-published-1', {
        reason: 'Recalculating updated Mathematics scores before republication',
      });

      expect(res.reportCard.status).toBe(ReportCardStatus.DRAFT);
      expect(prisma.reportCard.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'rc-published-1' },
          data: expect.objectContaining({
            status: ReportCardStatus.DRAFT,
            publishedAt: null,
            publishedByMembershipId: null,
          }),
        }),
      );
      expect(prisma.subjectResult.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { schoolId: mockSchoolId, enrollmentId: mockEnrollmentId },
          data: { isPublished: false },
        }),
      );
      expect(auditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'REPORT_CARD_RECALL',
          entityType: 'ReportCard',
          entityId: 'rc-published-1',
          metadata: expect.objectContaining({
            reason: 'Recalculating updated Mathematics scores before republication',
            previousStatus: ReportCardStatus.PUBLISHED,
          }),
        }),
      );
    });

    it('allows a recalled report card to be recompiled', async () => {
      // 1. Report card is now in DRAFT status after recall
      prisma.enrollment.findMany.mockResolvedValue([
        {
          id: mockEnrollmentId,
          student: {
            id: mockStudentId,
            firstName: 'David',
            lastName: 'Adeleke',
            admissionNumber: 'ADM-001',
          },
          subjectResults: [{ totalScore: 86 }],
          attendanceRecords: [{ status: AttendanceStatus.PRESENT }],
          reportCard: {
            id: 'rc-recalled',
            status: ReportCardStatus.DRAFT,
          },
        },
      ]);

      prisma.reportCard.upsert.mockResolvedValue({
        id: 'rc-recalled',
        enrollmentId: mockEnrollmentId,
        totalScore: 86,
        averageScore: 86,
        status: ReportCardStatus.DRAFT,
      });
      prisma.subjectResult.updateMany.mockResolvedValue({ count: 1 });

      const res = await service.generateReportCards(mockSchoolId, mockAdminUserId, {
        classId: mockClassId,
        sessionId: mockSessionId,
        termId: mockTermId,
      });

      expect(res.generatedCount).toBe(1);
      expect(res.skippedCount).toBe(0);
      expect(prisma.reportCard.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: {
            totalScore: 86,
            averageScore: 86,
            attendancePercentage: 100,
          },
        }),
      );
    });
  });

  describe('getStudentReportCard (Access Control)', () => {
    it('rejects student access if report card is still in DRAFT status', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: 'student-mem',
        role: SchoolRole.STUDENT,
      });
      prisma.student.findUnique.mockResolvedValue({
        id: mockStudentId,
        userId: 'student-user-id',
      });
      prisma.reportCard.findFirst.mockResolvedValue({
        id: 'rc-1',
        status: ReportCardStatus.DRAFT,
        enrollment: { classId: mockClassId },
      });

      await expect(
        service.getStudentReportCard(mockSchoolId, 'student-user-id', mockStudentId),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows student access when report card is PUBLISHED', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: 'student-mem',
        role: SchoolRole.STUDENT,
      });
      prisma.student.findUnique.mockResolvedValue({
        id: mockStudentId,
        userId: 'student-user-id',
      });
      prisma.reportCard.findFirst.mockResolvedValue({
        id: 'rc-1',
        status: ReportCardStatus.PUBLISHED,
        enrollment: { classId: mockClassId },
        subjectResults: [],
      });
      prisma.gradeScale.findFirst.mockResolvedValue({ id: 'gs-1', bands: [] });

      const res = await service.getStudentReportCard(
        mockSchoolId,
        'student-user-id',
        mockStudentId,
      );

      expect(res.reportCard.status).toBe(ReportCardStatus.PUBLISHED);
    });
  });
});
