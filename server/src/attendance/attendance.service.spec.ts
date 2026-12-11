import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { SchoolRole, AttendanceStatus, EnrollmentStatus, VerificationStatus } from '@prisma/client';
import { AttendanceService } from './attendance.service';

describe('AttendanceService', () => {
  let service: AttendanceService;
  let prisma: any;
  let auditLogService: any;

  const mockSchoolId = '11111111-1111-1111-1111-111111111111';
  const mockTeacherUserId = '22222222-2222-2222-2222-222222222222';
  const mockTeacherMembershipId = '33333333-3333-3333-3333-333333333333';
  const mockClassId = '44444444-4444-4444-4444-444444444444';
  const mockEnrollmentId = '55555555-5555-5555-5555-555555555555';
  const mockStudentId = '66666666-6666-6666-6666-666666666666';

  beforeEach(() => {
    prisma = {
      schoolMembership: {
        findUnique: jest.fn<any>(),
      },
      teacherAssignment: {
        findFirst: jest.fn<any>(),
      },
      classMasterAssignment: {
        findFirst: jest.fn<any>(),
      },
      class: {
        findUnique: jest.fn<any>(),
      },
      student: {
        findUnique: jest.fn<any>(),
      },
      enrollment: {
        findMany: jest.fn<any>(),
      },
      attendanceRecord: {
        upsert: jest.fn<any>(),
        findMany: jest.fn<any>(),
      },
      $transaction: jest.fn<any>((promises: any[]) => Promise.all(promises)),
    };

    auditLogService = {
      log: jest.fn<any>().mockResolvedValue(undefined as never),
    };

    service = new AttendanceService(prisma, auditLogService);
  });

  describe('recordBatchAttendance', () => {
    it('successfully records attendance when teacher is assigned to the class', async () => {
      // 1. Teacher membership check
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: mockTeacherMembershipId,
        schoolId: mockSchoolId,
        role: SchoolRole.TEACHER,
      });
      prisma.teacherAssignment.findFirst.mockResolvedValue({ id: 'assign-1' });
      prisma.classMasterAssignment.findFirst.mockResolvedValue(null);

      // 2. Class check
      prisma.class.findUnique.mockResolvedValue({ id: mockClassId, schoolId: mockSchoolId });

      // 3. Enrollment check
      prisma.enrollment.findMany.mockResolvedValue([{ id: mockEnrollmentId }]);

      // 4. Upsert result
      prisma.attendanceRecord.upsert.mockResolvedValue({
        id: 'att-1',
        enrollmentId: mockEnrollmentId,
        status: AttendanceStatus.PRESENT,
      });

      const res = await service.recordBatchAttendance(mockSchoolId, mockTeacherUserId, {
        classId: mockClassId,
        date: '2026-11-07',
        records: [
          { enrollmentId: mockEnrollmentId, status: AttendanceStatus.PRESENT, remarks: 'On time' },
        ],
      });

      expect(res.savedCount).toBe(1);
      expect(auditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'ATTENDANCE_RECORD' }),
      );
    });

    it('rejects attendance recording if teacher is unassigned to the class', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: mockTeacherMembershipId,
        schoolId: mockSchoolId,
        role: SchoolRole.TEACHER,
      });
      prisma.teacherAssignment.findFirst.mockResolvedValue(null);
      prisma.classMasterAssignment.findFirst.mockResolvedValue(null);

      await expect(
        service.recordBatchAttendance(mockSchoolId, mockTeacherUserId, {
          classId: mockClassId,
          date: '2026-11-07',
          records: [{ enrollmentId: mockEnrollmentId, status: AttendanceStatus.PRESENT }],
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('rejects attendance recording if an enrollment does not belong to the class', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: mockTeacherMembershipId,
        schoolId: mockSchoolId,
        role: SchoolRole.TEACHER,
      });
      prisma.teacherAssignment.findFirst.mockResolvedValue({ id: 'assign-1' });
      prisma.classMasterAssignment.findFirst.mockResolvedValue(null);
      prisma.class.findUnique.mockResolvedValue({ id: mockClassId, schoolId: mockSchoolId });

      // Return empty because enrollmentId does not belong to class
      prisma.enrollment.findMany.mockResolvedValue([]);

      await expect(
        service.recordBatchAttendance(mockSchoolId, mockTeacherUserId, {
          classId: mockClassId,
          date: '2026-11-07',
          records: [{ enrollmentId: 'invalid-enrollment-id', status: AttendanceStatus.PRESENT }],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects attendance recording if class belongs to another school (cross-school isolation)', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: mockTeacherMembershipId,
        schoolId: mockSchoolId,
        role: SchoolRole.TEACHER,
      });
      prisma.teacherAssignment.findFirst.mockResolvedValue({ id: 'assign-1' });
      prisma.classMasterAssignment.findFirst.mockResolvedValue(null);
      // Class lookup scoped by schoolId returns null for a foreign class
      prisma.class.findUnique.mockResolvedValue(null);

      await expect(
        service.recordBatchAttendance(mockSchoolId, mockTeacherUserId, {
          classId: 'foreign-school-class-id',
          date: '2026-11-07',
          records: [{ enrollmentId: mockEnrollmentId, status: AttendanceStatus.PRESENT }],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects attendance recording if caller has no membership in target school', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValue(null);

      await expect(
        service.recordBatchAttendance(mockSchoolId, mockTeacherUserId, {
          classId: mockClassId,
          date: '2026-11-07',
          records: [{ enrollmentId: mockEnrollmentId, status: AttendanceStatus.PRESENT }],
        }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('getStudentAttendance', () => {
    it('calculates student attendance percentage correctly', async () => {
      // Mock admin caller
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: 'admin-mem',
        schoolId: mockSchoolId,
        role: SchoolRole.SCHOOL_ADMIN,
      });

      prisma.student.findUnique.mockResolvedValue({
        id: mockStudentId,
        firstName: 'John',
        lastName: 'Doe',
      });

      prisma.attendanceRecord.findMany.mockResolvedValue([
        { status: AttendanceStatus.PRESENT, date: new Date('2026-11-01') },
        { status: AttendanceStatus.PRESENT, date: new Date('2026-11-02') },
        { status: AttendanceStatus.LATE, date: new Date('2026-11-03') },
        { status: AttendanceStatus.ABSENT, date: new Date('2026-11-04') },
      ]);

      const res = await service.getStudentAttendance(mockSchoolId, 'admin-user', mockStudentId);

      expect(res.summary.totalDays).toBe(4);
      expect(res.summary.present).toBe(2);
      expect(res.summary.late).toBe(1);
      expect(res.summary.absent).toBe(1);
      // (2 + 1) / 4 = 75%
      expect(res.summary.attendancePercentage).toBe(75);
    });

    it('rejects access if student attempts to view another student records', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: 'student-mem',
        schoolId: mockSchoolId,
        role: SchoolRole.STUDENT,
      });

      prisma.student.findUnique.mockResolvedValue({
        id: mockStudentId,
        userId: 'other-user-id',
      });

      await expect(
        service.getStudentAttendance(mockSchoolId, 'student-user-id', mockStudentId),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('getClassAttendanceSummary', () => {
    it('computes class summary report across enrollments', async () => {
      prisma.enrollment.findMany.mockResolvedValue([
        {
          id: 'en-1',
          student: { id: 's1', firstName: 'Ada', lastName: 'Lovelace' },
          section: { id: 'sec-1', name: 'Gold' },
        },
      ]);

      prisma.attendanceRecord.findMany.mockResolvedValue([
        { enrollmentId: 'en-1', status: AttendanceStatus.PRESENT, date: new Date('2026-11-01') },
        { enrollmentId: 'en-1', status: AttendanceStatus.PRESENT, date: new Date('2026-11-02') },
      ]);

      const report = await service.getClassAttendanceSummary(mockSchoolId, mockClassId);

      expect(report.totalStudents).toBe(1);
      expect(report.classAverageAttendance).toBe(100);
      expect(report.students[0].present).toBe(2);
    });
  });
});
