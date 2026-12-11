import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import {
  SchoolRole,
  MembershipStatus,
  EnrollmentStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogService } from '../audit/audit-log.service';
import { PasswordService } from '../users/password.service';
import { CreateTeacherDto } from './dto/create-teacher.dto';
import { AssignTeacherDto } from './dto/assign-teacher.dto';
import { AssignClassMasterDto } from './dto/assign-class-master.dto';

@Injectable()
export class TeachersService {
  private readonly logger = new Logger(TeachersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
    private readonly passwordService: PasswordService,
  ) {}

  /**
   * Retrieves all teachers for a school with user profiles and active allocations.
   */
  async getTeachers(schoolId: string) {
    return this.prisma.schoolMembership.findMany({
      where: {
        schoolId,
        role: SchoolRole.TEACHER,
      },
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
        teacherAssignments: {
          include: {
            class: { select: { id: true, name: true, arm: true } },
            subject: { select: { id: true, name: true, code: true } },
            session: { select: { id: true, name: true, isCurrent: true } },
          },
        },
        classMasterRoles: {
          include: {
            class: { select: { id: true, name: true, arm: true } },
            session: { select: { id: true, name: true, isCurrent: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Retrieves a single teacher membership by ID within the school tenant.
   */
  async getTeacherById(schoolId: string, membershipId: string) {
    const teacher = await this.prisma.schoolMembership.findUnique({
      where: {
        id_schoolId: {
          id: membershipId,
          schoolId,
        },
      },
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
        teacherAssignments: {
          include: {
            class: { select: { id: true, name: true, arm: true } },
            subject: { select: { id: true, name: true, code: true } },
            session: { select: { id: true, name: true, isCurrent: true } },
          },
        },
        classMasterRoles: {
          include: {
            class: { select: { id: true, name: true, arm: true } },
            session: { select: { id: true, name: true, isCurrent: true } },
          },
        },
      },
    });

    if (!teacher || teacher.role !== SchoolRole.TEACHER) {
      throw new NotFoundException('Teacher not found in this school');
    }

    return teacher;
  }

  /**
   * Onboards or creates a teacher account with TEACHER membership.
   */
  async createTeacher(schoolId: string, adminUserId: string, dto: CreateTeacherDto) {
    const normalizedEmail = dto.email.toLowerCase().trim();
    const rawPassword = dto.password || 'TemporaryTeacherPassword123!';
    const passwordHash = await this.passwordService.hashPassword(rawPassword);

    return this.prisma.$transaction(async (tx) => {
      let user = await tx.user.findUnique({
        where: { email: normalizedEmail },
      });

      if (user) {
        // Check if membership already exists in this school
        const existingMembership = await tx.schoolMembership.findUnique({
          where: {
            userId_schoolId: {
              userId: user.id,
              schoolId,
            },
          },
        });

        if (existingMembership) {
          if (existingMembership.status === MembershipStatus.ACTIVE) {
            throw new ConflictException(
              `User "${normalizedEmail}" already has an active membership in this school (${existingMembership.role})`,
            );
          }
          // Reactivate as TEACHER if previously inactive or invited
          const updatedMembership = await tx.schoolMembership.update({
            where: { id: existingMembership.id },
            data: {
              role: SchoolRole.TEACHER,
              status: MembershipStatus.ACTIVE,
            },
            include: {
              user: {
                select: {
                  id: true,
                  email: true,
                  fullName: true,
                  phone: true,
                },
              },
            },
          });
          return updatedMembership;
        }
      } else {
        // Create new user
        user = await tx.user.create({
          data: {
            email: normalizedEmail,
            fullName: dto.fullName.trim(),
            phone: dto.phone?.trim() || null,
            passwordHash,
            isActive: true,
            isEmailVerified: true,
          },
        });
      }

      // Create TEACHER membership
      const membership = await tx.schoolMembership.create({
        data: {
          schoolId,
          userId: user.id,
          role: SchoolRole.TEACHER,
          status: MembershipStatus.ACTIVE,
        },
        include: {
          user: {
            select: {
              id: true,
              email: true,
              fullName: true,
              phone: true,
            },
          },
        },
      });

      await this.auditLogService.log({
        schoolId,
        actorUserId: adminUserId,
        action: 'TEACHER_CREATE',
        entityType: 'SchoolMembership',
        entityId: membership.id,
        metadata: {
          teacherEmail: user.email,
          teacherName: user.fullName,
        },
      });

      return membership;
    });
  }

  /**
   * Assigns a teacher to a specific class and subject for an academic session.
   */
  async assignTeacher(schoolId: string, adminUserId: string, dto: AssignTeacherDto) {
    // 1. Verify teacher membership
    const teacher = await this.prisma.schoolMembership.findUnique({
      where: {
        id_schoolId: {
          id: dto.teacherMembershipId,
          schoolId,
        },
      },
    });

    if (!teacher || teacher.role !== SchoolRole.TEACHER || teacher.status !== MembershipStatus.ACTIVE) {
      throw new BadRequestException('Selected member is not an active teacher in this school');
    }

    // 2. Verify class
    const schoolClass = await this.prisma.class.findUnique({
      where: { id_schoolId: { id: dto.classId, schoolId } },
    });
    if (!schoolClass) {
      throw new BadRequestException('Invalid class for this school');
    }

    // 3. Verify subject
    const subject = await this.prisma.subject.findUnique({
      where: { id_schoolId: { id: dto.subjectId, schoolId } },
    });
    if (!subject) {
      throw new BadRequestException('Invalid subject for this school');
    }

    // 4. Verify session
    const session = await this.prisma.academicSession.findUnique({
      where: { id_schoolId: { id: dto.sessionId, schoolId } },
    });
    if (!session) {
      throw new BadRequestException('Invalid academic session for this school');
    }

    // 5. Check unique constraint [classId, subjectId, sessionId]
    const existing = await this.prisma.teacherAssignment.findUnique({
      where: {
        classId_subjectId_sessionId: {
          classId: dto.classId,
          subjectId: dto.subjectId,
          sessionId: dto.sessionId,
        },
      },
      include: {
        teacher: { include: { user: { select: { fullName: true } } } },
      },
    });

    if (existing) {
      if (existing.teacherMembershipId === dto.teacherMembershipId) {
        return existing;
      }
      throw new ConflictException(
        `This class subject is already assigned to ${existing.teacher.user.fullName} for this academic session`,
      );
    }

    const assignment = await this.prisma.teacherAssignment.create({
      data: {
        schoolId,
        teacherMembershipId: dto.teacherMembershipId,
        classId: dto.classId,
        subjectId: dto.subjectId,
        sessionId: dto.sessionId,
      },
      include: {
        teacher: { include: { user: { select: { id: true, fullName: true, email: true } } } },
        class: { select: { id: true, name: true, arm: true } },
        subject: { select: { id: true, name: true, code: true } },
        session: { select: { id: true, name: true } },
      },
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId: adminUserId,
      action: 'TEACHER_ASSIGN',
      entityType: 'TeacherAssignment',
      entityId: assignment.id,
      metadata: {
        teacherMembershipId: dto.teacherMembershipId,
        classId: dto.classId,
        subjectId: dto.subjectId,
        sessionId: dto.sessionId,
      },
    });

    return assignment;
  }

  /**
   * Retrieves all teacher assignments for the school with optional filtering.
   */
  async getAssignments(
    schoolId: string,
    filters?: {
      teacherMembershipId?: string;
      classId?: string;
      subjectId?: string;
      sessionId?: string;
    },
  ) {
    return this.prisma.teacherAssignment.findMany({
      where: {
        schoolId,
        ...(filters?.teacherMembershipId && { teacherMembershipId: filters.teacherMembershipId }),
        ...(filters?.classId && { classId: filters.classId }),
        ...(filters?.subjectId && { subjectId: filters.subjectId }),
        ...(filters?.sessionId && { sessionId: filters.sessionId }),
      },
      include: {
        teacher: {
          include: {
            user: { select: { id: true, fullName: true, email: true, phone: true } },
          },
        },
        class: { select: { id: true, name: true, arm: true } },
        subject: { select: { id: true, name: true, code: true } },
        session: { select: { id: true, name: true, isCurrent: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Removes a teacher assignment.
   */
  async deleteAssignment(schoolId: string, adminUserId: string, assignmentId: string) {
    const assignment = await this.prisma.teacherAssignment.findFirst({
      where: { id: assignmentId, schoolId },
    });

    if (!assignment) {
      throw new NotFoundException('Assignment not found');
    }

    await this.prisma.teacherAssignment.delete({
      where: { id: assignment.id },
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId: adminUserId,
      action: 'TEACHER_UNASSIGN',
      entityType: 'TeacherAssignment',
      entityId: assignmentId,
      metadata: {
        classId: assignment.classId,
        subjectId: assignment.subjectId,
        teacherMembershipId: assignment.teacherMembershipId,
      },
    });

    return { message: 'Teacher assignment removed successfully' };
  }

  /**
   * Assigns a teacher as Class Master (Form Teacher) for a class and session.
   */
  async assignClassMaster(schoolId: string, adminUserId: string, dto: AssignClassMasterDto) {
    const teacher = await this.prisma.schoolMembership.findUnique({
      where: {
        id_schoolId: {
          id: dto.teacherMembershipId,
          schoolId,
        },
      },
    });

    if (!teacher || teacher.role !== SchoolRole.TEACHER || teacher.status !== MembershipStatus.ACTIVE) {
      throw new BadRequestException('Selected member is not an active teacher in this school');
    }

    const schoolClass = await this.prisma.class.findUnique({
      where: { id_schoolId: { id: dto.classId, schoolId } },
    });
    if (!schoolClass) {
      throw new BadRequestException('Invalid class for this school');
    }

    const session = await this.prisma.academicSession.findUnique({
      where: { id_schoolId: { id: dto.sessionId, schoolId } },
    });
    if (!session) {
      throw new BadRequestException('Invalid academic session for this school');
    }

    const existing = await this.prisma.classMasterAssignment.findUnique({
      where: {
        classId_sessionId: {
          classId: dto.classId,
          sessionId: dto.sessionId,
        },
      },
      include: {
        teacher: { include: { user: { select: { fullName: true } } } },
      },
    });

    if (existing) {
      if (existing.teacherMembershipId === dto.teacherMembershipId) {
        return existing;
      }
      throw new ConflictException(
        `Class "${schoolClass.name}" already has a Class Master (${existing.teacher.user.fullName}) for this session`,
      );
    }

    const assignment = await this.prisma.classMasterAssignment.create({
      data: {
        schoolId,
        teacherMembershipId: dto.teacherMembershipId,
        classId: dto.classId,
        sessionId: dto.sessionId,
      },
      include: {
        teacher: { include: { user: { select: { id: true, fullName: true, email: true } } } },
        class: { select: { id: true, name: true, arm: true } },
        session: { select: { id: true, name: true } },
      },
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId: adminUserId,
      action: 'CLASS_MASTER_ASSIGN',
      entityType: 'ClassMasterAssignment',
      entityId: assignment.id,
      metadata: {
        teacherMembershipId: dto.teacherMembershipId,
        classId: dto.classId,
        sessionId: dto.sessionId,
      },
    });

    return assignment;
  }

  /**
   * Retrieves all class master assignments for the school.
   */
  async getClassMasterAssignments(schoolId: string, sessionId?: string) {
    return this.prisma.classMasterAssignment.findMany({
      where: {
        schoolId,
        ...(sessionId && { sessionId }),
      },
      include: {
        teacher: {
          include: {
            user: { select: { id: true, fullName: true, email: true, phone: true } },
          },
        },
        class: { select: { id: true, name: true, arm: true } },
        session: { select: { id: true, name: true, isCurrent: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Removes a class master assignment.
   */
  async deleteClassMasterAssignment(schoolId: string, adminUserId: string, assignmentId: string) {
    const assignment = await this.prisma.classMasterAssignment.findFirst({
      where: { id: assignmentId, schoolId },
    });

    if (!assignment) {
      throw new NotFoundException('Class master assignment not found');
    }

    await this.prisma.classMasterAssignment.delete({
      where: { id: assignment.id },
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId: adminUserId,
      action: 'CLASS_MASTER_UNASSIGN',
      entityType: 'ClassMasterAssignment',
      entityId: assignmentId,
      metadata: {
        classId: assignment.classId,
        teacherMembershipId: assignment.teacherMembershipId,
      },
    });

    return { message: 'Class master assignment removed successfully' };
  }

  /**
   * Retrieves the authenticated teacher's own teaching and class master allocations.
   */
  async getMyAssignments(schoolId: string, userId: string) {
    const membership = await this.prisma.schoolMembership.findUnique({
      where: {
        userId_schoolId: {
          userId,
          schoolId,
        },
      },
    });

    if (!membership) {
      throw new ForbiddenException('You have no membership in this school');
    }

    // If caller is School Admin, return all assignments
    if (membership.role === SchoolRole.SCHOOL_ADMIN) {
      const [teaching, classMasters] = await Promise.all([
        this.prisma.teacherAssignment.findMany({
          where: { schoolId },
          include: {
            class: { select: { id: true, name: true, arm: true } },
            subject: { select: { id: true, name: true, code: true } },
            session: { select: { id: true, name: true, isCurrent: true } },
            teacher: { include: { user: { select: { fullName: true } } } },
          },
        }),
        this.prisma.classMasterAssignment.findMany({
          where: { schoolId },
          include: {
            class: { select: { id: true, name: true, arm: true } },
            session: { select: { id: true, name: true, isCurrent: true } },
            teacher: { include: { user: { select: { fullName: true } } } },
          },
        }),
      ]);

      return {
        role: membership.role,
        teachingAssignments: teaching,
        classMasterAssignments: classMasters,
      };
    }

    if (membership.role !== SchoolRole.TEACHER) {
      throw new ForbiddenException('Only teachers or administrators can access teacher assignments');
    }

    const [teaching, classMasters] = await Promise.all([
      this.prisma.teacherAssignment.findMany({
        where: {
          schoolId,
          teacherMembershipId: membership.id,
        },
        include: {
          class: { select: { id: true, name: true, arm: true } },
          subject: { select: { id: true, name: true, code: true } },
          session: { select: { id: true, name: true, isCurrent: true } },
        },
      }),
      this.prisma.classMasterAssignment.findMany({
        where: {
          schoolId,
          teacherMembershipId: membership.id,
        },
        include: {
          class: { select: { id: true, name: true, arm: true } },
          session: { select: { id: true, name: true, isCurrent: true } },
        },
      }),
    ]);

    return {
      role: membership.role,
      teacherMembershipId: membership.id,
      teachingAssignments: teaching,
      classMasterAssignments: classMasters,
    };
  }

  /**
   * Retrieves active students in a class, strictly validating teacher authorization.
   */
  async getMyClassStudents(schoolId: string, userId: string, classId: string) {
    const membership = await this.prisma.schoolMembership.findUnique({
      where: {
        userId_schoolId: {
          userId,
          schoolId,
        },
      },
    });

    if (!membership) {
      throw new ForbiddenException('You have no membership in this school');
    }

    if (membership.role !== SchoolRole.SCHOOL_ADMIN) {
      if (membership.role !== SchoolRole.TEACHER) {
        throw new ForbiddenException('Access denied');
      }

      // Check if teacher is assigned to this class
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
        throw new ForbiddenException('You are not authorized to access students of an unassigned class');
      }
    }

    // Query active enrollments for this class
    return this.prisma.enrollment.findMany({
      where: {
        schoolId,
        classId,
        status: EnrollmentStatus.ACTIVE,
      },
      include: {
        student: {
          select: {
            id: true,
            admissionNumber: true,
            firstName: true,
            lastName: true,
            middleName: true,
            gender: true,
            status: true,
            photoUrl: true,
          },
        },
        section: { select: { id: true, name: true } },
        session: { select: { id: true, name: true, isCurrent: true } },
        term: { select: { id: true, name: true, isCurrent: true } },
      },
      orderBy: [
        { student: { lastName: 'asc' } },
        { student: { firstName: 'asc' } },
      ],
    });
  }
}
