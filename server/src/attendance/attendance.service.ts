import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import {
  SchoolRole,
  AttendanceStatus,
  EnrollmentStatus,
  VerificationStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogService } from '../audit/audit-log.service';
import { RecordAttendanceBatchDto } from './dto/record-attendance.dto';

@Injectable()
export class AttendanceService {
  private readonly logger = new Logger(AttendanceService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  /**
   * Asserts whether caller is authorized to mark attendance for a class.
   * Returns the caller's schoolMembership ID.
   */
  private async assertCanMarkAttendance(
    schoolId: string,
    userId: string,
    classId: string,
  ): Promise<string> {
    const membership = await this.prisma.schoolMembership.findUnique({
      where: {
        userId_schoolId: {
          userId,
          schoolId,
        },
      },
    });

    if (!membership) {
      throw new ForbiddenException('User holds no membership in this school');
    }

    if (membership.role === SchoolRole.SCHOOL_ADMIN) {
      return membership.id;
    }

    if (membership.role === SchoolRole.TEACHER) {
      const [isAssignedSubject, isClassMaster] = await Promise.all([
        this.prisma.teacherAssignment.findFirst({
          where: {
            schoolId,
            classId,
            teacherMembershipId: membership.id,
          },
        }),
        this.prisma.classMasterAssignment.findFirst({
          where: {
            schoolId,
            classId,
            teacherMembershipId: membership.id,
          },
        }),
      ]);

      if (!isAssignedSubject && !isClassMaster) {
        throw new ForbiddenException(
          'Teachers may only record attendance for classes they are assigned to teach or oversee as Class Master',
        );
      }

      return membership.id;
    }

    throw new ForbiddenException('Only teachers and school administrators can record class attendance');
  }

  /**
   * Asserts whether caller can view attendance for a specific student.
   */
  private async assertCanViewStudentAttendance(
    schoolId: string,
    userId: string,
    studentId: string,
  ): Promise<void> {
    const membership = await this.prisma.schoolMembership.findUnique({
      where: {
        userId_schoolId: {
          userId,
          schoolId,
        },
      },
      include: {
        parentProfile: {
          include: {
            studentLinks: {
              where: {
                studentId,
                verificationStatus: VerificationStatus.VERIFIED,
              },
            },
          },
        },
      },
    });

    if (!membership) {
      throw new ForbiddenException('User holds no membership in this school');
    }

    if (membership.role === SchoolRole.SCHOOL_ADMIN) {
      return;
    }

    if (membership.role === SchoolRole.STUDENT) {
      const student = await this.prisma.student.findUnique({
        where: { id_schoolId: { id: studentId, schoolId } },
      });
      if (student?.userId !== userId) {
        throw new ForbiddenException('Students can only access their own attendance records');
      }
      return;
    }

    if (membership.role === SchoolRole.PARENT) {
      const verifiedLinks = membership.parentProfile?.studentLinks || [];
      if (verifiedLinks.length === 0) {
        throw new ForbiddenException('Parents can only view attendance for their verified linked children');
      }
      return;
    }

    if (membership.role === SchoolRole.TEACHER) {
      // Check if student has active enrollment in a class taught by this teacher
      const activeEnrollments = await this.prisma.enrollment.findMany({
        where: {
          schoolId,
          studentId,
          status: EnrollmentStatus.ACTIVE,
        },
        select: { classId: true },
      });

      const classIds = activeEnrollments.map((e) => e.classId);
      const isAssigned = await this.prisma.teacherAssignment.findFirst({
        where: {
          schoolId,
          teacherMembershipId: membership.id,
          classId: { in: classIds },
        },
      });

      const isClassMaster = await this.prisma.classMasterAssignment.findFirst({
        where: {
          schoolId,
          teacherMembershipId: membership.id,
          classId: { in: classIds },
        },
      });

      if (isAssigned || isClassMaster) {
        return;
      }

      throw new ForbiddenException('Teachers can only view attendance for students in their assigned classes');
    }

    throw new ForbiddenException('Access denied');
  }

  /**
   * Records or updates attendance in batch for a class on a specific date.
   */
  async recordBatchAttendance(
    schoolId: string,
    userId: string,
    dto: RecordAttendanceBatchDto,
  ) {
    const markedByMembershipId = await this.assertCanMarkAttendance(schoolId, userId, dto.classId);

    // Validate class exists
    const schoolClass = await this.prisma.class.findUnique({
      where: { id_schoolId: { id: dto.classId, schoolId } },
    });
    if (!schoolClass) {
      throw new BadRequestException('Invalid class for this school');
    }

    const attendanceDate = new Date(dto.date);
    if (isNaN(attendanceDate.getTime())) {
      throw new BadRequestException('Invalid attendance date');
    }

    // Verify all enrollments belong to the school and class
    const enrollmentIds = dto.records.map((r) => r.enrollmentId);
    const validEnrollments = await this.prisma.enrollment.findMany({
      where: {
        id: { in: enrollmentIds },
        schoolId,
        classId: dto.classId,
      },
      select: { id: true },
    });

    const validIdSet = new Set(validEnrollments.map((e) => e.id));
    for (const item of dto.records) {
      if (!validIdSet.has(item.enrollmentId)) {
        throw new BadRequestException(
          `Enrollment ID "${item.enrollmentId}" does not belong to the selected class in this school`,
        );
      }
    }

    // Execute atomic batch upsert
    const results = await this.prisma.$transaction(
      dto.records.map((item) =>
        this.prisma.attendanceRecord.upsert({
          where: {
            enrollmentId_date: {
              enrollmentId: item.enrollmentId,
              date: attendanceDate,
            },
          },
          create: {
            schoolId,
            enrollmentId: item.enrollmentId,
            date: attendanceDate,
            status: item.status,
            remarks: item.remarks?.trim() || null,
            markedByMembershipId,
          },
          update: {
            status: item.status,
            remarks: item.remarks?.trim() || null,
            markedByMembershipId,
          },
        }),
      ),
    );

    await this.auditLogService.log({
      schoolId,
      actorUserId: userId,
      action: 'ATTENDANCE_RECORD',
      entityType: 'AttendanceRecord',
      entityId: dto.classId,
      metadata: {
        classId: dto.classId,
        date: dto.date,
        recordsSaved: results.length,
      },
    });

    return {
      message: `Successfully recorded attendance for ${results.length} students on ${dto.date}`,
      savedCount: results.length,
      records: results,
    };
  }

  /**
   * Retrieves attendance records for a class on a specific date.
   */
  async getClassAttendanceByDate(
    schoolId: string,
    classId: string,
    dateString: string,
    sectionId?: string,
  ) {
    const attendanceDate = new Date(dateString);
    if (isNaN(attendanceDate.getTime())) {
      throw new BadRequestException('Invalid date format');
    }

    return this.prisma.attendanceRecord.findMany({
      where: {
        schoolId,
        date: attendanceDate,
        enrollment: {
          classId,
          ...(sectionId && { sectionId }),
        },
      },
      include: {
        enrollment: {
          include: {
            student: {
              select: {
                id: true,
                admissionNumber: true,
                firstName: true,
                lastName: true,
                middleName: true,
                gender: true,
                photoUrl: true,
              },
            },
            section: { select: { id: true, name: true } },
          },
        },
        markedBy: {
          include: {
            user: { select: { fullName: true } },
          },
        },
      },
      orderBy: [
        { enrollment: { student: { lastName: 'asc' } } },
        { enrollment: { student: { firstName: 'asc' } } },
      ],
    });
  }

  /**
   * Retrieves personal attendance records and statistics for a specific student.
   */
  async getStudentAttendance(
    schoolId: string,
    userId: string,
    studentId: string,
    options?: { sessionId?: string; termId?: string },
  ) {
    await this.assertCanViewStudentAttendance(schoolId, userId, studentId);

    const student = await this.prisma.student.findUnique({
      where: { id_schoolId: { id: studentId, schoolId } },
      select: {
        id: true,
        admissionNumber: true,
        firstName: true,
        lastName: true,
        middleName: true,
      },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    const records = await this.prisma.attendanceRecord.findMany({
      where: {
        schoolId,
        enrollment: {
          studentId,
          ...(options?.sessionId && { sessionId: options.sessionId }),
          ...(options?.termId && { termId: options.termId }),
        },
      },
      orderBy: { date: 'desc' },
      take: 60, // Last 60 recorded sessions
    });

    const totalDays = records.length;
    const present = records.filter((r) => r.status === AttendanceStatus.PRESENT).length;
    const late = records.filter((r) => r.status === AttendanceStatus.LATE).length;
    const absent = records.filter((r) => r.status === AttendanceStatus.ABSENT).length;
    const excused = records.filter((r) => r.status === AttendanceStatus.EXCUSED).length;

    const rate = totalDays > 0 ? Number((((present + late) / totalDays) * 100).toFixed(1)) : 100;

    return {
      student,
      summary: {
        totalDays,
        present,
        late,
        absent,
        excused,
        attendancePercentage: rate,
      },
      recentRecords: records,
    };
  }

  /**
   * Generates a class-wide attendance summary report.
   */
  async getClassAttendanceSummary(
    schoolId: string,
    classId: string,
    options?: { sessionId?: string; termId?: string },
  ) {
    // Fetch active enrollments for this class
    const enrollments = await this.prisma.enrollment.findMany({
      where: {
        schoolId,
        classId,
        status: EnrollmentStatus.ACTIVE,
        ...(options?.sessionId && { sessionId: options.sessionId }),
        ...(options?.termId && { termId: options.termId }),
      },
      include: {
        student: {
          select: {
            id: true,
            admissionNumber: true,
            firstName: true,
            lastName: true,
            middleName: true,
          },
        },
        section: { select: { id: true, name: true } },
      },
      orderBy: [
        { student: { lastName: 'asc' } },
        { student: { firstName: 'asc' } },
      ],
    });

    const enrollmentIds = enrollments.map((e) => e.id);

    // Fetch all attendance records for these enrollments
    const records = await this.prisma.attendanceRecord.findMany({
      where: {
        schoolId,
        enrollmentId: { in: enrollmentIds },
      },
      select: {
        enrollmentId: true,
        status: true,
        date: true,
      },
    });

    // Group records by enrollment
    const recordsByEnrollment = new Map<string, typeof records>();
    const uniqueDates = new Set<string>();

    for (const record of records) {
      uniqueDates.add(record.date.toISOString().split('T')[0]);
      const list = recordsByEnrollment.get(record.enrollmentId) || [];
      list.push(record);
      recordsByEnrollment.set(record.enrollmentId, list);
    }

    const studentSummaries = enrollments.map((enrollment) => {
      const studentRecords = recordsByEnrollment.get(enrollment.id) || [];
      const total = studentRecords.length;
      const present = studentRecords.filter((r) => r.status === AttendanceStatus.PRESENT).length;
      const late = studentRecords.filter((r) => r.status === AttendanceStatus.LATE).length;
      const absent = studentRecords.filter((r) => r.status === AttendanceStatus.ABSENT).length;
      const excused = studentRecords.filter((r) => r.status === AttendanceStatus.EXCUSED).length;
      const percentage = total > 0 ? Number((((present + late) / total) * 100).toFixed(1)) : 100;

      return {
        enrollmentId: enrollment.id,
        student: enrollment.student,
        section: enrollment.section,
        totalMarkedDays: total,
        present,
        late,
        absent,
        excused,
        attendancePercentage: percentage,
      };
    });

    const totalStudents = studentSummaries.length;
    const averageAttendance =
      totalStudents > 0
        ? Number(
            (
              studentSummaries.reduce((sum, s) => sum + s.attendancePercentage, 0) /
              totalStudents
            ).toFixed(1),
          )
        : 100;

    return {
      classId,
      totalStudents,
      distinctSessionDays: uniqueDates.size,
      classAverageAttendance: averageAttendance,
      students: studentSummaries,
    };
  }
}
