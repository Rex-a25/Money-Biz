import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { SchoolRole, MembershipStatus, EnrollmentStatus } from '@prisma/client';
import { TeachersService } from './teachers.service';

describe('TeachersService', () => {
  let service: TeachersService;
  let prisma: any;
  let auditLogService: any;
  let passwordService: any;

  const mockSchoolId = '11111111-1111-1111-1111-111111111111';
  const mockAdminId = '22222222-2222-2222-2222-222222222222';
  const mockTeacherMembershipId = '33333333-3333-3333-3333-333333333333';
  const mockTeacherUserId = '44444444-4444-4444-4444-444444444444';
  const mockClassId = '55555555-5555-5555-5555-555555555555';
  const mockSubjectId = '66666666-6666-6666-6666-666666666666';
  const mockSessionId = '77777777-7777-7777-7777-777777777777';

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: jest.fn<any>(),
        create: jest.fn<any>(),
      },
      schoolMembership: {
        findUnique: jest.fn<any>(),
        findFirst: jest.fn<any>(),
        findMany: jest.fn<any>(),
        create: jest.fn<any>(),
        update: jest.fn<any>(),
      },
      class: {
        findUnique: jest.fn<any>(),
      },
      subject: {
        findUnique: jest.fn<any>(),
      },
      academicSession: {
        findUnique: jest.fn<any>(),
      },
      teacherAssignment: {
        findUnique: jest.fn<any>(),
        findFirst: jest.fn<any>(),
        findMany: jest.fn<any>(),
        create: jest.fn<any>(),
        delete: jest.fn<any>(),
      },
      classMasterAssignment: {
        findUnique: jest.fn<any>(),
        findFirst: jest.fn<any>(),
        findMany: jest.fn<any>(),
        create: jest.fn<any>(),
        delete: jest.fn<any>(),
      },
      enrollment: {
        findMany: jest.fn<any>(),
      },
      $transaction: jest.fn<any>((callback: any) => callback(prisma)),
    };

    auditLogService = {
      log: jest.fn<any>().mockResolvedValue(undefined as never),
    };

    passwordService = {
      hashPassword: jest.fn<any>().mockResolvedValue('hashed_pw' as never),
      validatePassword: jest.fn<any>(),
    };

    service = new TeachersService(prisma, auditLogService, passwordService);
  });

  describe('createTeacher', () => {
    it('creates a new user and teacher membership successfully', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({
        id: mockTeacherUserId,
        email: 'teacher@school.com',
        fullName: 'Grace Hopper',
        phone: '08012345678',
      });
      prisma.schoolMembership.create.mockResolvedValue({
        id: mockTeacherMembershipId,
        schoolId: mockSchoolId,
        userId: mockTeacherUserId,
        role: SchoolRole.TEACHER,
        status: MembershipStatus.ACTIVE,
        user: { id: mockTeacherUserId, email: 'teacher@school.com', fullName: 'Grace Hopper' },
      });

      const result = await service.createTeacher(mockSchoolId, mockAdminId, {
        fullName: 'Grace Hopper',
        email: 'teacher@school.com',
        phone: '08012345678',
      });

      expect(result.role).toBe(SchoolRole.TEACHER);
      expect(auditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          schoolId: mockSchoolId,
          action: 'TEACHER_CREATE',
        }),
      );
    });

    it('rejects creation if user already holds an active membership in the school', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: mockTeacherUserId, email: 'teacher@school.com' });
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: mockTeacherMembershipId,
        role: SchoolRole.TEACHER,
        status: MembershipStatus.ACTIVE,
      });

      await expect(
        service.createTeacher(mockSchoolId, mockAdminId, {
          fullName: 'Grace Hopper',
          email: 'teacher@school.com',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('assignTeacher', () => {
    it('creates a teacher assignment when all relations exist and are unique', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: mockTeacherMembershipId,
        schoolId: mockSchoolId,
        role: SchoolRole.TEACHER,
        status: MembershipStatus.ACTIVE,
      });
      prisma.class.findUnique.mockResolvedValue({ id: mockClassId, schoolId: mockSchoolId });
      prisma.subject.findUnique.mockResolvedValue({ id: mockSubjectId, schoolId: mockSchoolId });
      prisma.academicSession.findUnique.mockResolvedValue({ id: mockSessionId, schoolId: mockSchoolId });
      prisma.teacherAssignment.findUnique.mockResolvedValue(null);

      prisma.teacherAssignment.create.mockResolvedValue({
        id: 'assign-1',
        schoolId: mockSchoolId,
        teacherMembershipId: mockTeacherMembershipId,
        classId: mockClassId,
        subjectId: mockSubjectId,
        sessionId: mockSessionId,
      });

      const res = await service.assignTeacher(mockSchoolId, mockAdminId, {
        teacherMembershipId: mockTeacherMembershipId,
        classId: mockClassId,
        subjectId: mockSubjectId,
        sessionId: mockSessionId,
      });

      expect(res.id).toBe('assign-1');
      expect(auditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'TEACHER_ASSIGN' }),
      );
    });

    it('rejects duplicate assignment for the same class, subject, and session', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: mockTeacherMembershipId,
        schoolId: mockSchoolId,
        role: SchoolRole.TEACHER,
        status: MembershipStatus.ACTIVE,
      });
      prisma.class.findUnique.mockResolvedValue({ id: mockClassId, schoolId: mockSchoolId });
      prisma.subject.findUnique.mockResolvedValue({ id: mockSubjectId, schoolId: mockSchoolId });
      prisma.academicSession.findUnique.mockResolvedValue({ id: mockSessionId, schoolId: mockSchoolId });
      prisma.teacherAssignment.findUnique.mockResolvedValue({
        id: 'assign-existing',
        teacherMembershipId: 'other-teacher',
        teacher: { user: { fullName: 'Another Teacher' } },
      });

      await expect(
        service.assignTeacher(mockSchoolId, mockAdminId, {
          teacherMembershipId: mockTeacherMembershipId,
          classId: mockClassId,
          subjectId: mockSubjectId,
          sessionId: mockSessionId,
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('assignClassMaster', () => {
    it('assigns class master role to an active teacher', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: mockTeacherMembershipId,
        schoolId: mockSchoolId,
        role: SchoolRole.TEACHER,
        status: MembershipStatus.ACTIVE,
      });
      prisma.class.findUnique.mockResolvedValue({ id: mockClassId, schoolId: mockSchoolId });
      prisma.academicSession.findUnique.mockResolvedValue({ id: mockSessionId, schoolId: mockSchoolId });
      prisma.classMasterAssignment.findUnique.mockResolvedValue(null);
      prisma.classMasterAssignment.create.mockResolvedValue({
        id: 'cm-1',
        teacherMembershipId: mockTeacherMembershipId,
        classId: mockClassId,
        sessionId: mockSessionId,
      });

      const res = await service.assignClassMaster(mockSchoolId, mockAdminId, {
        teacherMembershipId: mockTeacherMembershipId,
        classId: mockClassId,
        sessionId: mockSessionId,
      });

      expect(res.id).toBe('cm-1');
      expect(auditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'CLASS_MASTER_ASSIGN' }),
      );
    });
  });

  describe('getMyAssignments & getMyClassStudents', () => {
    it('returns assignments scoped to the authenticated teacher', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: mockTeacherMembershipId,
        schoolId: mockSchoolId,
        role: SchoolRole.TEACHER,
      });
      prisma.teacherAssignment.findMany.mockResolvedValue([
        { id: 'a1', class: { name: 'JSS 1' }, subject: { name: 'Math' } },
      ]);
      prisma.classMasterAssignment.findMany.mockResolvedValue([]);

      const res = await service.getMyAssignments(mockSchoolId, mockTeacherUserId);
      expect(res.teachingAssignments.length).toBe(1);
    });

    it('rejects access to class students if teacher is neither subject teacher nor class master', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: mockTeacherMembershipId,
        schoolId: mockSchoolId,
        role: SchoolRole.TEACHER,
      });
      prisma.teacherAssignment.findFirst.mockResolvedValue(null);
      prisma.classMasterAssignment.findFirst.mockResolvedValue(null);

      await expect(
        service.getMyClassStudents(mockSchoolId, mockTeacherUserId, mockClassId),
      ).rejects.toThrow(ForbiddenException);
    });

    it('returns enrolled students if teacher is assigned to the class', async () => {
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: mockTeacherMembershipId,
        schoolId: mockSchoolId,
        role: SchoolRole.TEACHER,
      });
      prisma.teacherAssignment.findFirst.mockResolvedValue({ id: 'a1' });
      prisma.classMasterAssignment.findFirst.mockResolvedValue(null);
      prisma.enrollment.findMany.mockResolvedValue([
        { id: 'en-1', student: { firstName: 'Ade', lastName: 'Bello' } },
      ]);

      const students = await service.getMyClassStudents(mockSchoolId, mockTeacherUserId, mockClassId);
      expect(students.length).toBe(1);
    });
  });
});
