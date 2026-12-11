import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import {
  SchoolRole,
  ReportCardStatus,
  EnrollmentStatus,
  AttendanceStatus,
  VerificationStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogService } from '../audit/audit-log.service';
import { CreateAssessmentSchemeDto } from './dto/create-scheme.dto';
import { CreateGradeScaleDto } from './dto/create-grade-scale.dto';
import { RecordBatchGradesDto } from './dto/record-grades.dto';
import {
  CalculateResultsDto,
  GenerateReportCardsDto,
  PublishReportCardsDto,
  RecallReportCardDto,
  UpdateReportCardRemarksDto,
  LinkClassSubjectSchemeDto,
} from './dto/assessment-operations.dto';

@Injectable()
export class AssessmentsService {
  private readonly logger = new Logger(AssessmentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  // ==========================================================================
  // 1. ASSESSMENT SCHEMES & COMPONENTS
  // ==========================================================================

  async createAssessmentScheme(
    schoolId: string,
    adminUserId: string,
    dto: CreateAssessmentSchemeDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.assessmentScheme.updateMany({
          where: { schoolId, isDefault: true },
          data: { isDefault: false },
        });
      }

      const scheme = await tx.assessmentScheme.create({
        data: {
          schoolId,
          name: dto.name.trim(),
          description: dto.description?.trim() || null,
          isDefault: dto.isDefault ?? false,
          components: {
            create: dto.components.map((comp, idx) => ({
              schoolId,
              name: comp.name.trim(),
              maxScore: comp.maxScore,
              weightPercentage: comp.weightPercentage ?? comp.maxScore,
              displayOrder: comp.displayOrder ?? idx,
            })),
          },
        },
        include: {
          components: {
            orderBy: { displayOrder: 'asc' },
          },
        },
      });

      await this.auditLogService.log({
        schoolId,
        actorUserId: adminUserId,
        action: 'ASSESSMENT_SCHEME_CREATE',
        entityType: 'AssessmentScheme',
        entityId: scheme.id,
        metadata: { name: scheme.name, componentsCount: scheme.components.length },
      });

      return scheme;
    });
  }

  async getAssessmentSchemes(schoolId: string) {
    return this.prisma.assessmentScheme.findMany({
      where: { schoolId },
      include: {
        components: {
          orderBy: { displayOrder: 'asc' },
        },
      },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    });
  }

  async linkClassSubjectScheme(
    schoolId: string,
    adminUserId: string,
    dto: LinkClassSubjectSchemeDto,
  ) {
    const classSubject = await this.prisma.classSubject.upsert({
      where: {
        classId_subjectId_sessionId: {
          classId: dto.classId,
          subjectId: dto.subjectId,
          sessionId: dto.sessionId,
        },
      },
      create: {
        schoolId,
        classId: dto.classId,
        subjectId: dto.subjectId,
        sessionId: dto.sessionId,
        schemeId: dto.schemeId,
      },
      update: {
        schemeId: dto.schemeId,
      },
      include: {
        scheme: { include: { components: true } },
        class: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true, code: true } },
      },
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId: adminUserId,
      action: 'CLASS_SUBJECT_SCHEME_LINK',
      entityType: 'ClassSubject',
      entityId: classSubject.id,
      metadata: { classId: dto.classId, subjectId: dto.subjectId, schemeId: dto.schemeId },
    });

    return classSubject;
  }

  // ==========================================================================
  // 2. GRADE SCALES & BANDS
  // ==========================================================================

  async createGradeScale(
    schoolId: string,
    adminUserId: string,
    dto: CreateGradeScaleDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      if (dto.isDefault) {
        await tx.gradeScale.updateMany({
          where: { schoolId, isDefault: true },
          data: { isDefault: false },
        });
      }

      const scale = await tx.gradeScale.create({
        data: {
          schoolId,
          name: dto.name.trim(),
          description: dto.description?.trim() || null,
          isDefault: dto.isDefault ?? false,
          bands: {
            create: dto.bands.map((band) => ({
              schoolId,
              gradeLetter: band.gradeLetter.trim().toUpperCase(),
              minScore: band.minScore,
              maxScore: band.maxScore,
              remarks: band.remarks?.trim() || null,
            })),
          },
        },
        include: {
          bands: {
            orderBy: { minScore: 'desc' },
          },
        },
      });

      await this.auditLogService.log({
        schoolId,
        actorUserId: adminUserId,
        action: 'GRADE_SCALE_CREATE',
        entityType: 'GradeScale',
        entityId: scale.id,
        metadata: { name: scale.name, bandsCount: scale.bands.length },
      });

      return scale;
    });
  }

  async getGradeScales(schoolId: string) {
    return this.prisma.gradeScale.findMany({
      where: { schoolId },
      include: {
        bands: {
          orderBy: { minScore: 'desc' },
        },
      },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    });
  }

  // ==========================================================================
  // 3. SCORE ENTRY & RECORDING
  // ==========================================================================

  /**
   * Asserts whether caller is authorized to record grades for a subject in a class.
   */
  private async assertCanRecordGrades(
    schoolId: string,
    userId: string,
    classId: string,
    subjectId: string,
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
      const assignment = await this.prisma.teacherAssignment.findFirst({
        where: {
          schoolId,
          classId,
          subjectId,
          teacherMembershipId: membership.id,
        },
      });

      if (!assignment) {
        throw new ForbiddenException(
          'Teachers can only record scores for subjects and classes they are explicitly assigned to teach',
        );
      }

      return membership.id;
    }

    throw new ForbiddenException('Only teachers and school administrators can record student grades');
  }

  async recordBatchGrades(
    schoolId: string,
    userId: string,
    dto: RecordBatchGradesDto,
  ) {
    const gradedByMembershipId = await this.assertCanRecordGrades(
      schoolId,
      userId,
      dto.classId,
      dto.subjectId,
    );

    // 1. Validate assessment component
    const component = await this.prisma.assessmentComponent.findUnique({
      where: { id_schoolId: { id: dto.componentId, schoolId } },
    });
    if (!component) {
      throw new BadRequestException('Invalid assessment component for this school');
    }

    const maxAllowed = Number(component.maxScore);

    // 2. Validate maxScore constraints for each grade
    for (const item of dto.grades) {
      if (item.score < 0 || item.score > maxAllowed) {
        throw new BadRequestException(
          `Score ${item.score} exceeds maximum allowed mark of ${maxAllowed} for component "${component.name}"`,
        );
      }
    }

    // 3. Verify all enrollments belong to the selected class and school
    const enrollmentIds = dto.grades.map((g) => g.enrollmentId);
    const validEnrollments = await this.prisma.enrollment.findMany({
      where: {
        id: { in: enrollmentIds },
        schoolId,
        classId: dto.classId,
      },
      select: { id: true },
    });

    const validIdSet = new Set(validEnrollments.map((e) => e.id));
    for (const item of dto.grades) {
      if (!validIdSet.has(item.enrollmentId)) {
        throw new BadRequestException(
          `Enrollment ID "${item.enrollmentId}" is invalid or does not belong to this class`,
        );
      }
    }

    // 4. Batch upsert scores
    const results = await this.prisma.$transaction(
      dto.grades.map((item) =>
        this.prisma.assessmentGrade.upsert({
          where: {
            enrollmentId_subjectId_componentId: {
              enrollmentId: item.enrollmentId,
              subjectId: dto.subjectId,
              componentId: dto.componentId,
            },
          },
          create: {
            schoolId,
            enrollmentId: item.enrollmentId,
            subjectId: dto.subjectId,
            componentId: dto.componentId,
            score: item.score,
            isDraft: item.isDraft ?? false,
            teacherRemarks: item.teacherRemarks?.trim() || null,
            gradedByMembershipId,
          },
          update: {
            score: item.score,
            isDraft: item.isDraft ?? false,
            teacherRemarks: item.teacherRemarks?.trim() || null,
            gradedByMembershipId,
          },
        }),
      ),
    );

    await this.auditLogService.log({
      schoolId,
      actorUserId: userId,
      action: 'GRADES_RECORD',
      entityType: 'AssessmentGrade',
      entityId: dto.subjectId,
      metadata: {
        classId: dto.classId,
        subjectId: dto.subjectId,
        componentId: dto.componentId,
        gradesRecorded: results.length,
      },
    });

    return {
      message: `Recorded ${results.length} grades for component "${component.name}"`,
      savedCount: results.length,
      grades: results,
    };
  }

  async getGrades(
    schoolId: string,
    filters: {
      classId: string;
      subjectId: string;
      componentId?: string;
    },
  ) {
    return this.prisma.assessmentGrade.findMany({
      where: {
        schoolId,
        subjectId: filters.subjectId,
        ...(filters.componentId && { componentId: filters.componentId }),
        enrollment: {
          classId: filters.classId,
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
              },
            },
          },
        },
        component: {
          select: {
            id: true,
            name: true,
            maxScore: true,
            weightPercentage: true,
          },
        },
      },
      orderBy: [
        { enrollment: { student: { lastName: 'asc' } } },
        { enrollment: { student: { firstName: 'asc' } } },
      ],
    });
  }

  // ==========================================================================
  // 4. RESULT CALCULATIONS & GRADING
  // ==========================================================================

  async calculateSubjectResults(
    schoolId: string,
    userId: string,
    dto: CalculateResultsDto,
  ) {
    // 1. Fetch active enrollments in the class
    const enrollments = await this.prisma.enrollment.findMany({
      where: {
        schoolId,
        classId: dto.classId,
        sessionId: dto.sessionId,
        status: EnrollmentStatus.ACTIVE,
      },
    });

    if (enrollments.length === 0) {
      throw new BadRequestException('No active enrollments found for this class and session');
    }

    // 2. Fetch default or first grade scale with bands
    const gradeScale = await this.prisma.gradeScale.findFirst({
      where: { schoolId },
      include: {
        bands: {
          orderBy: { minScore: 'desc' },
        },
      },
      orderBy: { isDefault: 'desc' },
    });

    if (!gradeScale || gradeScale.bands.length === 0) {
      throw new BadRequestException(
        'A grading scale with grade bands must be configured before calculating results',
      );
    }

    const enrollmentIds = enrollments.map((e) => e.id);

    // 3. Fetch all grades recorded for this subject across these enrollments
    const allGrades = await this.prisma.assessmentGrade.findMany({
      where: {
        schoolId,
        subjectId: dto.subjectId,
        enrollmentId: { in: enrollmentIds },
      },
    });

    // Group grades by enrollmentId
    const gradesByEnrollment = new Map<string, typeof allGrades>();
    for (const grade of allGrades) {
      const list = gradesByEnrollment.get(grade.enrollmentId) || [];
      list.push(grade);
      gradesByEnrollment.set(grade.enrollmentId, list);
    }

    // 4. Calculate total score and match grade band for each enrollment
    const calculatedResults = await this.prisma.$transaction(
      enrollments.map((enrollment) => {
        const studentGrades = gradesByEnrollment.get(enrollment.id) || [];
        const totalScore = studentGrades.reduce(
          (sum, g) => sum + Number(g.score),
          0,
        );

        // Find matching grade band
        const matchedBand =
          gradeScale.bands.find(
            (b) => totalScore >= Number(b.minScore) && totalScore <= Number(b.maxScore),
          ) || gradeScale.bands[gradeScale.bands.length - 1];

        return this.prisma.subjectResult.upsert({
          where: {
            enrollmentId_subjectId: {
              enrollmentId: enrollment.id,
              subjectId: dto.subjectId,
            },
          },
          create: {
            schoolId,
            enrollmentId: enrollment.id,
            subjectId: dto.subjectId,
            totalScore,
            gradeLetter: matchedBand.gradeLetter,
            teacherRemarks: matchedBand.remarks || 'Satisfactory',
            isPublished: false,
          },
          update: {
            totalScore,
            gradeLetter: matchedBand.gradeLetter,
            teacherRemarks: matchedBand.remarks || 'Satisfactory',
          },
        });
      }),
    );

    await this.auditLogService.log({
      schoolId,
      actorUserId: userId,
      action: 'RESULTS_CALCULATE',
      entityType: 'SubjectResult',
      entityId: dto.subjectId,
      metadata: {
        classId: dto.classId,
        subjectId: dto.subjectId,
        resultsCalculated: calculatedResults.length,
      },
    });

    return {
      message: `Successfully calculated ${calculatedResults.length} subject results`,
      resultsCount: calculatedResults.length,
      results: calculatedResults,
    };
  }

  // ==========================================================================
  // 5. REPORT CARD GENERATION & PUBLISHING
  // ==========================================================================

  async generateReportCards(
    schoolId: string,
    userId: string,
    dto: GenerateReportCardsDto,
  ) {
    const enrollments = await this.prisma.enrollment.findMany({
      where: {
        schoolId,
        classId: dto.classId,
        sessionId: dto.sessionId,
        termId: dto.termId,
        status: EnrollmentStatus.ACTIVE,
      },
      include: {
        student: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            admissionNumber: true,
          },
        },
        subjectResults: true,
        attendanceRecords: true,
        reportCard: true,
      },
    });

    if (enrollments.length === 0) {
      throw new BadRequestException('No active student enrollments found for this class and term');
    }

    // Protect published report cards from silent modification
    const eligibleEnrollments: typeof enrollments = [];
    const skippedCards: {
      reportCardId: string;
      studentId: string;
      studentName: string;
      admissionNumber: string;
      status: ReportCardStatus;
      reason: string;
    }[] = [];

    for (const enrollment of enrollments) {
      if (enrollment.reportCard?.status === ReportCardStatus.PUBLISHED) {
        skippedCards.push({
          reportCardId: enrollment.reportCard.id,
          studentId: enrollment.student.id,
          studentName: `${enrollment.student.firstName} ${enrollment.student.lastName}`.trim(),
          admissionNumber: enrollment.student.admissionNumber,
          status: enrollment.reportCard.status,
          reason:
            'Report card is already PUBLISHED and locked against silent modification. An administrator must recall it before recompilation.',
        });
      } else {
        eligibleEnrollments.push(enrollment);
      }
    }

    if (eligibleEnrollments.length === 0) {
      await this.auditLogService.log({
        schoolId,
        actorUserId: userId,
        action: 'REPORT_CARDS_GENERATE',
        entityType: 'ReportCard',
        entityId: dto.classId,
        metadata: {
          classId: dto.classId,
          termId: dto.termId,
          generatedCount: 0,
          skippedCount: skippedCards.length,
          skippedCards,
        },
      });

      return {
        message: `All ${enrollments.length} student report cards in this class are already PUBLISHED and locked. No draft report cards were compiled.`,
        count: 0,
        generatedCount: 0,
        skippedCount: skippedCards.length,
        skippedCards,
        reportCards: [],
      };
    }

    // Atomic interactive compilation transaction
    const compiledReportCards = await this.prisma.$transaction(async (tx) => {
      const cards = [];
      for (const enrollment of eligibleEnrollments) {
        const results = enrollment.subjectResults || [];
        const subjectCount = results.length;
        const totalScore = results.reduce((sum, r) => sum + Number(r.totalScore), 0);
        const averageScore = subjectCount > 0 ? Number((totalScore / subjectCount).toFixed(2)) : 0;

        // Calculate attendance percentage
        const attendance = enrollment.attendanceRecords || [];
        const totalAttendanceDays = attendance.length;
        const presentDays = attendance.filter(
          (a) => a.status === AttendanceStatus.PRESENT || a.status === AttendanceStatus.LATE,
        ).length;
        const attendancePercentage =
          totalAttendanceDays > 0
            ? Number(((presentDays / totalAttendanceDays) * 100).toFixed(1))
            : 100;

        const rc = await tx.reportCard.upsert({
          where: {
            enrollmentId_schoolId: {
              enrollmentId: enrollment.id,
              schoolId,
            },
          },
          create: {
            schoolId,
            enrollmentId: enrollment.id,
            totalScore,
            averageScore,
            attendancePercentage,
            status: ReportCardStatus.DRAFT,
            principalRemarks: 'Promising academic performance. Strive for excellence.',
            teacherRemarks: 'Diligent and attentive in class.',
          },
          update: {
            totalScore,
            averageScore,
            attendancePercentage,
          },
        });

        // Atomically link subject results to the report card in the same transaction
        await tx.subjectResult.updateMany({
          where: {
            schoolId,
            enrollmentId: enrollment.id,
          },
          data: {
            reportCardId: rc.id,
          },
        });

        cards.push(rc);
      }
      return cards;
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId: userId,
      action: 'REPORT_CARDS_GENERATE',
      entityType: 'ReportCard',
      entityId: dto.classId,
      metadata: {
        classId: dto.classId,
        termId: dto.termId,
        reportCardsCount: compiledReportCards.length,
        generatedCount: compiledReportCards.length,
        skippedCount: skippedCards.length,
        skippedCards,
      },
    });

    return {
      message:
        skippedCards.length > 0
          ? `Compiled ${compiledReportCards.length} draft report card(s). Skipped ${skippedCards.length} locked PUBLISHED report card(s).`
          : `Generated ${compiledReportCards.length} term report cards (DRAFT status)`,
      count: compiledReportCards.length,
      generatedCount: compiledReportCards.length,
      skippedCount: skippedCards.length,
      skippedCards,
      reportCards: compiledReportCards,
    };
  }

  async recallReportCard(
    schoolId: string,
    userId: string,
    reportCardId: string,
    dto: RecallReportCardDto,
  ) {
    const membership = await this.prisma.schoolMembership.findUnique({
      where: {
        userId_schoolId: {
          userId,
          schoolId,
        },
      },
    });

    if (!membership || membership.role !== SchoolRole.SCHOOL_ADMIN) {
      throw new ForbiddenException('Only school administrators can recall published report cards');
    }

    const reportCard = await this.prisma.reportCard.findFirst({
      where: {
        id: reportCardId,
        schoolId,
      },
      include: {
        enrollment: {
          include: {
            student: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                admissionNumber: true,
              },
            },
          },
        },
      },
    });

    if (!reportCard) {
      throw new NotFoundException('Report card not found in this school');
    }

    if (reportCard.status === ReportCardStatus.DRAFT) {
      throw new BadRequestException('Report card is already in DRAFT status and cannot be recalled');
    }

    if (reportCard.status === ReportCardStatus.ARCHIVED) {
      throw new BadRequestException('Archived report cards cannot be recalled to DRAFT status');
    }

    const recalledCard = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.reportCard.update({
        where: { id: reportCard.id },
        data: {
          status: ReportCardStatus.DRAFT,
          publishedAt: null,
          publishedByMembershipId: null,
        },
        include: {
          enrollment: {
            include: {
              student: {
                select: {
                  id: true,
                  firstName: true,
                  lastName: true,
                  admissionNumber: true,
                },
              },
            },
          },
        },
      });

      // Reset linked subject results to unpublished draft
      await tx.subjectResult.updateMany({
        where: {
          schoolId,
          enrollmentId: reportCard.enrollmentId,
        },
        data: {
          isPublished: false,
        },
      });

      return updated;
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId: userId,
      action: 'REPORT_CARD_RECALL',
      entityType: 'ReportCard',
      entityId: reportCard.id,
      metadata: {
        reason: dto.reason.trim(),
        previousStatus: reportCard.status,
        previousPublishedAt: reportCard.publishedAt?.toISOString(),
        previousPublishedByMembershipId: reportCard.publishedByMembershipId,
        studentId: reportCard.enrollment.studentId,
        studentAdmissionNumber: reportCard.enrollment.student.admissionNumber,
      },
    });

    return {
      message: `Report card for ${reportCard.enrollment.student.firstName} ${reportCard.enrollment.student.lastName} has been recalled to DRAFT status.`,
      reportCard: recalledCard,
      recallReason: dto.reason.trim(),
    };
  }

  async updateReportCardRemarks(
    schoolId: string,
    userId: string,
    reportCardId: string,
    dto: UpdateReportCardRemarksDto,
  ) {
    const reportCard = await this.prisma.reportCard.findFirst({
      where: { id: reportCardId, schoolId },
    });

    if (!reportCard) {
      throw new NotFoundException('Report card not found');
    }

    const updated = await this.prisma.reportCard.update({
      where: { id: reportCard.id },
      data: {
        ...(dto.teacherRemarks !== undefined && { teacherRemarks: dto.teacherRemarks.trim() }),
        ...(dto.principalRemarks !== undefined && { principalRemarks: dto.principalRemarks.trim() }),
      },
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId: userId,
      action: 'REPORT_CARD_REMARKS_UPDATE',
      entityType: 'ReportCard',
      entityId: reportCardId,
    });

    return updated;
  }

  async publishReportCards(
    schoolId: string,
    userId: string,
    dto: PublishReportCardsDto,
  ) {
    const adminMembership = await this.prisma.schoolMembership.findUnique({
      where: {
        userId_schoolId: {
          userId,
          schoolId,
        },
      },
    });

    if (!adminMembership || adminMembership.role !== SchoolRole.SCHOOL_ADMIN) {
      throw new ForbiddenException('Only school administrators can publish term report cards');
    }

    // Determine target report card IDs
    let targetCards: { id: string; enrollmentId: string }[] = [];

    if (dto.reportCardIds && dto.reportCardIds.length > 0) {
      targetCards = await this.prisma.reportCard.findMany({
        where: {
          id: { in: dto.reportCardIds },
          schoolId,
        },
        select: { id: true, enrollmentId: true },
      });
    } else if (dto.classId) {
      targetCards = await this.prisma.reportCard.findMany({
        where: {
          schoolId,
          enrollment: { classId: dto.classId },
        },
        select: { id: true, enrollmentId: true },
      });
    } else {
      throw new BadRequestException('Either classId or reportCardIds must be provided');
    }

    if (targetCards.length === 0) {
      throw new NotFoundException('No draft report cards found to publish');
    }

    const cardIds = targetCards.map((c) => c.id);
    const enrollmentIds = targetCards.map((c) => c.enrollmentId);

    // Update report cards to PUBLISHED
    await this.prisma.$transaction([
      this.prisma.reportCard.updateMany({
        where: { id: { in: cardIds } },
        data: {
          status: ReportCardStatus.PUBLISHED,
          publishedAt: new Date(),
          publishedByMembershipId: adminMembership.id,
        },
      }),
      this.prisma.subjectResult.updateMany({
        where: { enrollmentId: { in: enrollmentIds } },
        data: { isPublished: true },
      }),
    ]);

    await this.auditLogService.log({
      schoolId,
      actorUserId: userId,
      action: 'REPORT_CARDS_PUBLISH',
      entityType: 'ReportCard',
      entityId: dto.classId || cardIds[0],
      metadata: { publishedCount: cardIds.length },
    });

    return {
      message: `Successfully published ${cardIds.length} report cards. Results are now accessible to students and parents.`,
      publishedCount: cardIds.length,
    };
  }

  // ==========================================================================
  // 6. ROLE-SCOPED REPORT CARD ACCESS
  // ==========================================================================

  async getStudentReportCard(
    schoolId: string,
    userId: string,
    studentId: string,
    termId?: string,
  ) {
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

    // Find student
    const student = await this.prisma.student.findUnique({
      where: { id_schoolId: { id: studentId, schoolId } },
      include: {
        school: { select: { id: true, name: true, logoUrl: true, address: true, phone: true } },
      },
    });

    if (!student) {
      throw new NotFoundException('Student record not found in this school');
    }

    // Fetch report card
    const reportCard = await this.prisma.reportCard.findFirst({
      where: {
        schoolId,
        enrollment: {
          studentId,
          ...(termId && { termId }),
        },
      },
      include: {
        enrollment: {
          include: {
            class: { select: { id: true, name: true, arm: true } },
            section: { select: { id: true, name: true } },
            session: { select: { id: true, name: true } },
            term: { select: { id: true, name: true, termNumber: true } },
          },
        },
        subjectResults: {
          include: {
            subject: { select: { id: true, name: true, code: true } },
          },
          orderBy: { subject: { name: 'asc' } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!reportCard) {
      throw new NotFoundException('No report card has been compiled for this student');
    }

    // Role-specific authorization and publication checks
    if (membership.role === SchoolRole.STUDENT) {
      if (student.userId !== userId) {
        throw new ForbiddenException('Students can only access their own report cards');
      }
      if (reportCard.status !== ReportCardStatus.PUBLISHED) {
        throw new ForbiddenException('Term report card is currently in draft and has not yet been published by administration');
      }
    } else if (membership.role === SchoolRole.PARENT) {
      const verifiedLinks = membership.parentProfile?.studentLinks || [];
      if (verifiedLinks.length === 0) {
        throw new ForbiddenException('Parents can only view report cards for their verified linked children');
      }
      if (reportCard.status !== ReportCardStatus.PUBLISHED) {
        throw new ForbiddenException('Term report card is currently in draft and has not yet been published by administration');
      }
    } else if (membership.role === SchoolRole.TEACHER) {
      // Teachers can view draft and published if assigned to the student's class
      const [isAssignedSubject, isClassMaster] = await Promise.all([
        this.prisma.teacherAssignment.findFirst({
          where: {
            schoolId,
            classId: reportCard.enrollment.classId,
            teacherMembershipId: membership.id,
          },
        }),
        this.prisma.classMasterAssignment.findFirst({
          where: {
            schoolId,
            classId: reportCard.enrollment.classId,
            teacherMembershipId: membership.id,
          },
        }),
      ]);

      if (!isAssignedSubject && !isClassMaster) {
        throw new ForbiddenException('Teachers can only access report cards for students in their assigned classes');
      }
    }

    // Fetch grade scale bands for legend
    const gradeScale = await this.prisma.gradeScale.findFirst({
      where: { schoolId },
      include: { bands: { orderBy: { minScore: 'desc' } } },
      orderBy: { isDefault: 'desc' },
    });

    return {
      student,
      reportCard,
      gradeScale,
    };
  }
}
