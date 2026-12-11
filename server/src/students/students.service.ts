import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import {
  StudentStatus,
  EnrollmentStatus,
  VerificationStatus,
  SchoolRole,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogService } from '../audit/audit-log.service';
import { CreateStudentDto } from './dto/create-student.dto';
import { UpdateStudentDto } from './dto/update-student.dto';
import { UpdateStudentStatusDto } from './dto/update-student-status.dto';
import { CreateEnrollmentDto } from './dto/create-enrollment.dto';
import { TransferEnrollmentDto } from './dto/transfer-enrollment.dto';
import { CreateParentLinkDto } from './dto/create-parent-link.dto';

export interface StudentQueryOptions {
  page?: number;
  limit?: number;
  search?: string;
  status?: StudentStatus;
  classId?: string;
}

@Injectable()
export class StudentsService {
  private readonly logger = new Logger(StudentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  // ==========================================================================
  // STUDENT PROFILES
  // ==========================================================================

  /**
   * Admits and creates a new student profile, optionally with initial enrollment.
   */
  async createStudent(
    schoolId: string,
    dto: CreateStudentDto,
    adminUserId: string,
  ) {
    const admissionNumber = dto.admissionNumber.trim().toUpperCase();

    // Check admission number uniqueness within tenant
    const existing = await this.prisma.student.findUnique({
      where: {
        schoolId_admissionNumber: {
          schoolId,
          admissionNumber,
        },
      },
    });

    if (existing) {
      throw new ConflictException(
        `Student with admission number "${admissionNumber}" already exists in this school`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      // 1. Create student profile
      const student = await tx.student.create({
        data: {
          schoolId,
          admissionNumber,
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          middleName: dto.middleName?.trim(),
          dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : null,
          gender: dto.gender,
          photoUrl: dto.photoUrl,
          address: dto.address?.trim(),
          enrollmentDate: dto.enrollmentDate ? new Date(dto.enrollmentDate) : new Date(),
          status: StudentStatus.ACTIVE,
        },
      });

      // 2. If initial enrollment parameters supplied, enroll student
      if (dto.academicYearId && dto.termId && dto.classId) {
        // Validate academic session
        const session = await tx.academicSession.findUnique({
          where: { id_schoolId: { id: dto.academicYearId, schoolId } },
        });
        if (!session) {
          throw new BadRequestException('Invalid academic year for this school');
        }

        // Validate term
        const term = await tx.term.findUnique({
          where: { id_schoolId: { id: dto.termId, schoolId } },
        });
        if (!term || term.sessionId !== dto.academicYearId) {
          throw new BadRequestException('Invalid term for selected academic year');
        }

        // Validate class
        const schoolClass = await tx.class.findUnique({
          where: { id_schoolId: { id: dto.classId, schoolId } },
        });
        if (!schoolClass) {
          throw new BadRequestException('Invalid class for this school');
        }

        // Validate section if provided
        if (dto.sectionId) {
          const section = await tx.classSection.findUnique({
            where: { id_schoolId: { id: dto.sectionId, schoolId } },
          });
          if (!section || section.classId !== dto.classId) {
            throw new BadRequestException('Selected section does not belong to this class');
          }
          if (section.capacity) {
            const count = await tx.enrollment.count({
              where: {
                sectionId: dto.sectionId,
                sessionId: dto.academicYearId,
                termId: dto.termId,
                status: EnrollmentStatus.ACTIVE,
              },
            });
            if (count >= section.capacity) {
              throw new BadRequestException(
                `Section "${section.name}" is at full capacity (${count}/${section.capacity})`,
              );
            }
          }
        }

        await tx.enrollment.create({
          data: {
            schoolId,
            studentId: student.id,
            sessionId: dto.academicYearId,
            termId: dto.termId,
            classId: dto.classId,
            sectionId: dto.sectionId,
            status: EnrollmentStatus.ACTIVE,
            admissionDate: dto.enrollmentDate ? new Date(dto.enrollmentDate) : new Date(),
          },
        });
      }

      await this.auditLogService.log({
        schoolId,
        actorUserId: adminUserId,
        action: 'STUDENT_CREATE',
        entityType: 'Student',
        entityId: student.id,
        metadata: {
          admissionNumber: student.admissionNumber,
          name: `${student.firstName} ${student.lastName}`,
        },
      });

      return student;
    });
  }

  /**
   * Retrieves paginated students matching search and filter criteria.
   */
  async getStudents(schoolId: string, options: StudentQueryOptions = {}) {
    const page = Math.max(1, Number(options.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(options.limit) || 20));
    const skip = (page - 1) * limit;

    const where: any = {
      schoolId,
      deletedAt: null,
    };

    if (options.status) {
      where.status = options.status;
    }

    if (options.search) {
      const q = options.search.trim();
      where.OR = [
        { admissionNumber: { contains: q, mode: 'insensitive' } },
        { firstName: { contains: q, mode: 'insensitive' } },
        { lastName: { contains: q, mode: 'insensitive' } },
        { middleName: { contains: q, mode: 'insensitive' } },
      ];
    }

    if (options.classId) {
      where.enrollments = {
        some: {
          classId: options.classId,
          status: EnrollmentStatus.ACTIVE,
        },
      };
    }

    const [total, students] = await Promise.all([
      this.prisma.student.count({ where }),
      this.prisma.student.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
        include: {
          enrollments: {
            where: { status: EnrollmentStatus.ACTIVE },
            orderBy: { createdAt: 'desc' },
            take: 1,
            include: {
              class: true,
              section: true,
              session: true,
              term: true,
            },
          },
        },
      }),
    ]);

    return {
      data: students,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Retrieves single student profile with enrollment history and parent links.
   */
  async getStudentById(schoolId: string, id: string) {
    const student = await this.prisma.student.findUnique({
      where: { id_schoolId: { id, schoolId } },
      include: {
        enrollments: {
          orderBy: { createdAt: 'desc' },
          include: {
            class: true,
            section: true,
            session: true,
            term: true,
          },
        },
        parentLinks: {
          where: { verificationStatus: VerificationStatus.VERIFIED },
          include: {
            parentProfile: {
              include: {
                membership: {
                  include: {
                    user: {
                      select: {
                        id: true,
                        fullName: true,
                        email: true,
                        phone: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!student || student.deletedAt) {
      throw new NotFoundException('Student profile not found');
    }

    return student;
  }

  /**
   * Updates student information.
   */
  async updateStudent(
    schoolId: string,
    id: string,
    dto: UpdateStudentDto,
    adminUserId: string,
  ) {
    await this.getStudentById(schoolId, id);

    const updated = await this.prisma.student.update({
      where: { id_schoolId: { id, schoolId } },
      data: {
        firstName: dto.firstName !== undefined ? dto.firstName.trim() : undefined,
        lastName: dto.lastName !== undefined ? dto.lastName.trim() : undefined,
        middleName: dto.middleName !== undefined ? dto.middleName?.trim() : undefined,
        dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined,
        gender: dto.gender,
        photoUrl: dto.photoUrl,
        address: dto.address !== undefined ? dto.address?.trim() : undefined,
      },
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId: adminUserId,
      action: 'STUDENT_UPDATE',
      entityType: 'Student',
      entityId: id,
      metadata: { changes: dto },
    });

    return updated;
  }

  /**
   * Updates student operational status (e.g. ACTIVE, SUSPENDED, WITHDRAWN, GRADUATED).
   */
  async updateStudentStatus(
    schoolId: string,
    id: string,
    dto: UpdateStudentStatusDto,
    adminUserId: string,
  ) {
    const student = await this.getStudentById(schoolId, id);

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.student.update({
        where: { id_schoolId: { id, schoolId } },
        data: { status: dto.status },
      });

      // If status changed to non-active (e.g. WITHDRAWN or GRADUATED), update active enrollments
      if (dto.status === StudentStatus.WITHDRAWN || dto.status === StudentStatus.GRADUATED) {
        await tx.enrollment.updateMany({
          where: { studentId: id, schoolId, status: EnrollmentStatus.ACTIVE },
          data: {
            status:
              dto.status === StudentStatus.WITHDRAWN
                ? EnrollmentStatus.WITHDRAWN
                : EnrollmentStatus.PROMOTED,
          },
        });
      }

      await this.auditLogService.log({
        schoolId,
        actorUserId: adminUserId,
        action: 'STUDENT_STATUS_UPDATE',
        entityType: 'Student',
        entityId: id,
        metadata: {
          previousStatus: student.status,
          newStatus: dto.status,
          reason: dto.reason,
        },
      });

      return result;
    });

    return updated;
  }

  // ==========================================================================
  // ENROLLMENTS
  // ==========================================================================

  /**
   * Enrolls a student into an academic session, term, class, and section.
   */
  async enrollStudent(
    schoolId: string,
    studentId: string,
    dto: CreateEnrollmentDto,
    adminUserId: string,
  ) {
    const student = await this.getStudentById(schoolId, studentId);

    if (student.status !== StudentStatus.ACTIVE) {
      throw new BadRequestException(
        `Cannot enroll student with status "${student.status}". Student must be ACTIVE.`,
      );
    }

    // Validate academic session
    const session = await this.prisma.academicSession.findUnique({
      where: { id_schoolId: { id: dto.academicYearId, schoolId } },
    });
    if (!session) {
      throw new BadRequestException('Academic year not found in this school');
    }

    // Validate term
    const term = await this.prisma.term.findUnique({
      where: { id_schoolId: { id: dto.termId, schoolId } },
    });
    if (!term || term.sessionId !== dto.academicYearId) {
      throw new BadRequestException('Term does not belong to selected academic year');
    }

    // Validate class
    const schoolClass = await this.prisma.class.findUnique({
      where: { id_schoolId: { id: dto.classId, schoolId } },
    });
    if (!schoolClass || !schoolClass.isActive) {
      throw new BadRequestException('Class not found or is archived');
    }

    // Validate section
    if (dto.sectionId) {
      const section = await this.prisma.classSection.findUnique({
        where: { id_schoolId: { id: dto.sectionId, schoolId } },
      });
      if (!section || section.classId !== dto.classId) {
        throw new BadRequestException('Section does not belong to selected class');
      }
      if (section.capacity) {
        const count = await this.prisma.enrollment.count({
          where: {
            sectionId: dto.sectionId,
            sessionId: dto.academicYearId,
            termId: dto.termId,
            status: EnrollmentStatus.ACTIVE,
          },
        });
        if (count >= section.capacity) {
          throw new BadRequestException(
            `Section "${section.name}" has reached capacity (${count}/${section.capacity})`,
          );
        }
      }
    }

    // Check duplicate enrollment for the same student in this session and term
    const existingEnrollment = await this.prisma.enrollment.findUnique({
      where: {
        studentId_sessionId_termId: {
          studentId,
          sessionId: dto.academicYearId,
          termId: dto.termId,
        },
      },
    });

    if (existingEnrollment) {
      throw new ConflictException(
        'Student is already enrolled in this academic session and term',
      );
    }

    const enrollment = await this.prisma.enrollment.create({
      data: {
        schoolId,
        studentId,
        sessionId: dto.academicYearId,
        termId: dto.termId,
        classId: dto.classId,
        sectionId: dto.sectionId,
        status: EnrollmentStatus.ACTIVE,
        admissionDate: dto.admissionDate ? new Date(dto.admissionDate) : new Date(),
        previousSchool: dto.previousSchool?.trim(),
        notes: dto.notes?.trim(),
      },
      include: {
        class: true,
        section: true,
        session: true,
        term: true,
      },
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId: adminUserId,
      action: 'STUDENT_ENROLL',
      entityType: 'Enrollment',
      entityId: enrollment.id,
      metadata: {
        studentId,
        classId: dto.classId,
        sectionId: dto.sectionId,
        sessionId: dto.academicYearId,
        termId: dto.termId,
      },
    });

    return enrollment;
  }

  /**
   * Retrieves enrollments for a school tenant, with filtering.
   */
  async getEnrollments(
    schoolId: string,
    filters: { sessionId?: string; termId?: string; classId?: string; sectionId?: string } = {},
  ) {
    return this.prisma.enrollment.findMany({
      where: {
        schoolId,
        ...(filters.sessionId ? { sessionId: filters.sessionId } : {}),
        ...(filters.termId ? { termId: filters.termId } : {}),
        ...(filters.classId ? { classId: filters.classId } : {}),
        ...(filters.sectionId ? { sectionId: filters.sectionId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      include: {
        student: true,
        class: true,
        section: true,
        session: true,
        term: true,
      },
    });
  }

  /**
   * Transfers a student's active enrollment to a different class or section.
   */
  async transferEnrollment(
    schoolId: string,
    enrollmentId: string,
    dto: TransferEnrollmentDto,
    adminUserId: string,
  ) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id_schoolId: { id: enrollmentId, schoolId } },
      include: { student: true },
    });

    if (!enrollment) {
      throw new NotFoundException('Enrollment not found');
    }

    if (enrollment.status !== EnrollmentStatus.ACTIVE) {
      throw new BadRequestException('Only active enrollments can be transferred');
    }

    // Validate target class
    const targetClass = await this.prisma.class.findUnique({
      where: { id_schoolId: { id: dto.targetClassId, schoolId } },
    });
    if (!targetClass || !targetClass.isActive) {
      throw new BadRequestException('Target class not found or is inactive');
    }

    // Validate target section if provided
    if (dto.targetSectionId) {
      const targetSection = await this.prisma.classSection.findUnique({
        where: { id_schoolId: { id: dto.targetSectionId, schoolId } },
      });
      if (!targetSection || targetSection.classId !== dto.targetClassId) {
        throw new BadRequestException('Target section does not belong to target class');
      }
      if (targetSection.capacity) {
        const count = await this.prisma.enrollment.count({
          where: {
            sectionId: dto.targetSectionId,
            sessionId: enrollment.sessionId,
            termId: enrollment.termId,
            status: EnrollmentStatus.ACTIVE,
          },
        });
        if (count >= targetSection.capacity) {
          throw new BadRequestException(
            `Target section "${targetSection.name}" has reached capacity (${count}/${targetSection.capacity})`,
          );
        }
      }
    }

    const updated = await this.prisma.enrollment.update({
      where: { id_schoolId: { id: enrollmentId, schoolId } },
      data: {
        classId: dto.targetClassId,
        sectionId: dto.targetSectionId ?? null,
      },
      include: {
        class: true,
        section: true,
      },
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId: adminUserId,
      action: 'STUDENT_TRANSFER',
      entityType: 'Enrollment',
      entityId: enrollmentId,
      metadata: {
        previousClassId: enrollment.classId,
        newClassId: dto.targetClassId,
        newSectionId: dto.targetSectionId,
        reason: dto.reason,
      },
    });

    return updated;
  }

  // ==========================================================================
  // PARENT-STUDENT RELATIONSHIPS & VERIFICATION
  // ==========================================================================

  /**
   * Submits a parent-student relationship request.
   */
  async createParentLink(
    schoolId: string,
    studentId: string,
    dto: CreateParentLinkDto,
    actorUserId: string,
  ) {
    // 1. Verify student exists in this school
    await this.getStudentById(schoolId, studentId);

    // 2. Resolve parent membership within school
    let membership = null;
    if (dto.parentMembershipId) {
      membership = await this.prisma.schoolMembership.findUnique({
        where: { id_schoolId: { id: dto.parentMembershipId, schoolId } },
      });
    } else if (dto.parentEmail) {
      const user = await this.prisma.user.findUnique({
        where: { email: dto.parentEmail.toLowerCase().trim() },
      });
      if (user) {
        membership = await this.prisma.schoolMembership.findUnique({
          where: { userId_schoolId: { userId: user.id, schoolId } },
        });
      }
    }

    if (!membership || membership.role !== SchoolRole.PARENT) {
      throw new BadRequestException(
        'A valid parent account with school membership is required for this relationship link',
      );
    }

    // 3. Find or create parent profile for this membership
    let parentProfile = await this.prisma.parentProfile.findUnique({
      where: { membershipId_schoolId: { membershipId: membership.id, schoolId } },
    });

    if (!parentProfile) {
      parentProfile = await this.prisma.parentProfile.create({
        data: {
          schoolId,
          membershipId: membership.id,
        },
      });
    }

    // 4. Check duplicate link
    const existingLink = await this.prisma.parentStudentLink.findUnique({
      where: {
        parentProfileId_studentId: {
          parentProfileId: parentProfile.id,
          studentId,
        },
      },
    });

    if (existingLink) {
      throw new ConflictException('Relationship link for this student already exists');
    }

    const link = await this.prisma.parentStudentLink.create({
      data: {
        schoolId,
        parentProfileId: parentProfile.id,
        studentId,
        relationshipType: dto.relationshipType,
        isPrimary: dto.isPrimary ?? false,
        billingResponsible: dto.billingResponsible ?? false,
        emergencyPickup: dto.emergencyPickup ?? false,
        verificationStatus: VerificationStatus.PENDING,
      },
      include: {
        student: true,
      },
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId,
      action: 'PARENT_LINK_REQUEST',
      entityType: 'ParentStudentLink',
      entityId: link.id,
      metadata: { studentId, parentProfileId: parentProfile.id },
    });

    return link;
  }

  /**
   * Retrieves pending parent link requests for school administrator verification.
   */
  async getPendingParentLinks(schoolId: string) {
    return this.prisma.parentStudentLink.findMany({
      where: {
        schoolId,
        verificationStatus: VerificationStatus.PENDING,
      },
      orderBy: { createdAt: 'desc' },
      include: {
        student: true,
        parentProfile: {
          include: {
            membership: {
              include: {
                user: {
                  select: {
                    id: true,
                    fullName: true,
                    email: true,
                    phone: true,
                  },
                },
              },
            },
          },
        },
      },
    });
  }

  /**
   * Approves and verifies a parent-student relationship.
   */
  async verifyParentLink(schoolId: string, linkId: string, adminUserId: string) {
    const link = await this.prisma.parentStudentLink.findUnique({
      where: { id: linkId },
    });

    if (!link || link.schoolId !== schoolId) {
      throw new NotFoundException('Parent relationship request not found');
    }

    const verified = await this.prisma.parentStudentLink.update({
      where: { id: linkId },
      data: {
        verificationStatus: VerificationStatus.VERIFIED,
        verifiedAt: new Date(),
        verifiedByUserId: adminUserId,
        rejectionReason: null,
      },
      include: {
        student: true,
      },
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId: adminUserId,
      action: 'PARENT_LINK_VERIFY',
      entityType: 'ParentStudentLink',
      entityId: linkId,
    });

    return verified;
  }

  /**
   * Rejects a parent-student relationship request.
   */
  async rejectParentLink(
    schoolId: string,
    linkId: string,
    reason: string,
    adminUserId: string,
  ) {
    const link = await this.prisma.parentStudentLink.findUnique({
      where: { id: linkId },
    });

    if (!link || link.schoolId !== schoolId) {
      throw new NotFoundException('Parent relationship request not found');
    }

    const rejected = await this.prisma.parentStudentLink.update({
      where: { id: linkId },
      data: {
        verificationStatus: VerificationStatus.REJECTED,
        rejectionReason: reason.trim(),
        verifiedByUserId: adminUserId,
        verifiedAt: new Date(),
      },
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId: adminUserId,
      action: 'PARENT_LINK_REJECT',
      entityType: 'ParentStudentLink',
      entityId: linkId,
      metadata: { reason },
    });

    return rejected;
  }

  /**
   * Retrieves verified students linked to the authenticated parent user.
   */
  async getVerifiedStudentsForParent(schoolId: string, parentUserId: string) {
    const membership = await this.prisma.schoolMembership.findUnique({
      where: { userId_schoolId: { userId: parentUserId, schoolId } },
    });

    if (!membership || membership.role !== SchoolRole.PARENT) {
      throw new ForbiddenException('Not an authorized parent in this school');
    }

    const parentProfile = await this.prisma.parentProfile.findUnique({
      where: { membershipId_schoolId: { membershipId: membership.id, schoolId } },
    });

    if (!parentProfile) {
      return [];
    }

    const links = await this.prisma.parentStudentLink.findMany({
      where: {
        schoolId,
        parentProfileId: parentProfile.id,
        verificationStatus: VerificationStatus.VERIFIED,
      },
      include: {
        student: {
          include: {
            enrollments: {
              where: { status: EnrollmentStatus.ACTIVE },
              orderBy: { createdAt: 'desc' },
              take: 1,
              include: {
                class: true,
                section: true,
                session: true,
                term: true,
              },
            },
          },
        },
      },
    });

    return links.map((l) => ({
      linkId: l.id,
      relationshipType: l.relationshipType,
      isPrimary: l.isPrimary,
      student: l.student,
    }));
  }

  /**
   * Retrieves the authenticated student's own verified profile.
   */
  async getStudentOwnProfile(schoolId: string, studentUserId: string) {
    const student = await this.prisma.student.findFirst({
      where: {
        schoolId,
        userId: studentUserId,
        status: StudentStatus.ACTIVE,
        deletedAt: null,
      },
      include: {
        enrollments: {
          orderBy: { createdAt: 'desc' },
          include: {
            class: true,
            section: true,
            session: true,
            term: true,
          },
        },
      },
    });

    if (!student) {
      throw new NotFoundException('No active student profile linked to this account');
    }

    return student;
  }
}
