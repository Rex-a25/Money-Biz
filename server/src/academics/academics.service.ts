import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { AcademicSessionStatus, TermStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogService } from '../audit/audit-log.service';
import { CreateAcademicYearDto } from './dto/create-academic-year.dto';
import { UpdateAcademicYearDto } from './dto/update-academic-year.dto';
import { CreateTermDto } from './dto/create-term.dto';
import { UpdateTermDto } from './dto/update-term.dto';

@Injectable()
export class AcademicsService {
  private readonly logger = new Logger(AcademicsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  /**
   * Creates a new academic year for the specified school tenant.
   */
  async createAcademicYear(
    schoolId: string,
    dto: CreateAcademicYearDto,
    adminUserId: string,
  ) {
    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);

    if (startDate >= endDate) {
      throw new BadRequestException('Start date must be strictly before end date');
    }

    // Check duplicate name within tenant
    const existingName = await this.prisma.academicSession.findUnique({
      where: {
        schoolId_name: {
          schoolId,
          name: dto.name.trim(),
        },
      },
    });

    if (existingName) {
      throw new ConflictException(
        `Academic year with name "${dto.name}" already exists for this school`,
      );
    }

    // Check overlapping dates within the same school
    const overlapping = await this.prisma.academicSession.findFirst({
      where: {
        schoolId,
        startDate: { lte: endDate },
        endDate: { gte: startDate },
      },
    });

    if (overlapping) {
      throw new BadRequestException(
        `Academic year dates overlap with existing academic year "${overlapping.name}" (${overlapping.startDate.toISOString().slice(0, 10)} to ${overlapping.endDate.toISOString().slice(0, 10)})`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      // If setting this year as current, clear isCurrent on all other years
      if (dto.isCurrent) {
        await tx.academicSession.updateMany({
          where: { schoolId, isCurrent: true },
          data: { isCurrent: false },
        });
      }

      const session = await tx.academicSession.create({
        data: {
          schoolId,
          name: dto.name.trim(),
          startDate,
          endDate,
          isCurrent: dto.isCurrent ?? false,
          status: AcademicSessionStatus.ACTIVE,
        },
      });

      await this.auditLogService.log({
        schoolId,
        actorUserId: adminUserId,
        action: 'ACADEMIC_YEAR_CREATE',
        entityType: 'AcademicSession',
        entityId: session.id,
        metadata: { name: session.name, isCurrent: session.isCurrent },
      });

      return session;
    });
  }

  /**
   * Retrieves all academic years for a school tenant.
   */
  async getAcademicYears(schoolId: string) {
    return this.prisma.academicSession.findMany({
      where: { schoolId },
      orderBy: { startDate: 'desc' },
      include: {
        terms: {
          orderBy: { termNumber: 'asc' },
        },
        _count: {
          select: {
            enrollments: true,
            classMasters: true,
          },
        },
      },
    });
  }

  /**
   * Retrieves single academic year by ID within tenant boundary.
   */
  async getAcademicYearById(schoolId: string, id: string) {
    const session = await this.prisma.academicSession.findUnique({
      where: {
        id_schoolId: {
          id,
          schoolId,
        },
      },
      include: {
        terms: {
          orderBy: { termNumber: 'asc' },
        },
        _count: {
          select: {
            enrollments: true,
            classSubjects: true,
          },
        },
      },
    });

    if (!session) {
      throw new NotFoundException('Academic year not found');
    }

    return session;
  }

  /**
   * Updates an academic year.
   */
  async updateAcademicYear(
    schoolId: string,
    id: string,
    dto: UpdateAcademicYearDto,
    adminUserId: string,
  ) {
    const session = await this.getAcademicYearById(schoolId, id);

    const startDate = dto.startDate ? new Date(dto.startDate) : session.startDate;
    const endDate = dto.endDate ? new Date(dto.endDate) : session.endDate;

    if (startDate >= endDate) {
      throw new BadRequestException('Start date must be strictly before end date');
    }

    // Check name uniqueness if changed
    if (dto.name && dto.name.trim() !== session.name) {
      const existingName = await this.prisma.academicSession.findUnique({
        where: {
          schoolId_name: {
            schoolId,
            name: dto.name.trim(),
          },
        },
      });
      if (existingName && existingName.id !== id) {
        throw new ConflictException(`Academic year with name "${dto.name}" already exists`);
      }
    }

    // Check date overlap if dates changed
    if (dto.startDate || dto.endDate) {
      const overlapping = await this.prisma.academicSession.findFirst({
        where: {
          schoolId,
          id: { not: id },
          startDate: { lte: endDate },
          endDate: { gte: startDate },
        },
      });
      if (overlapping) {
        throw new BadRequestException(
          `Updated dates overlap with existing academic year "${overlapping.name}"`,
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.isCurrent) {
        await tx.academicSession.updateMany({
          where: { schoolId, isCurrent: true, id: { not: id } },
          data: { isCurrent: false },
        });
      }

      const updated = await tx.academicSession.update({
        where: { id_schoolId: { id, schoolId } },
        data: {
          name: dto.name ? dto.name.trim() : undefined,
          startDate,
          endDate,
          status: dto.status,
          isCurrent: dto.isCurrent,
        },
      });

      await this.auditLogService.log({
        schoolId,
        actorUserId: adminUserId,
        action: 'ACADEMIC_YEAR_UPDATE',
        entityType: 'AcademicSession',
        entityId: id,
        metadata: { changes: dto },
      });

      return updated;
    });
  }

  /**
   * Sets the specified academic year as current.
   */
  async setCurrentAcademicYear(schoolId: string, id: string, adminUserId: string) {
    await this.getAcademicYearById(schoolId, id);

    return this.prisma.$transaction(async (tx) => {
      await tx.academicSession.updateMany({
        where: { schoolId, isCurrent: true },
        data: { isCurrent: false },
      });

      const updated = await tx.academicSession.update({
        where: { id_schoolId: { id, schoolId } },
        data: { isCurrent: true, status: AcademicSessionStatus.ACTIVE },
      });

      await this.auditLogService.log({
        schoolId,
        actorUserId: adminUserId,
        action: 'ACADEMIC_YEAR_SET_CURRENT',
        entityType: 'AcademicSession',
        entityId: id,
      });

      return updated;
    });
  }

  /**
   * Closes an academic year.
   */
  async closeAcademicYear(schoolId: string, id: string, adminUserId: string) {
    await this.getAcademicYearById(schoolId, id);

    return this.prisma.$transaction(async (tx) => {
      const closed = await tx.academicSession.update({
        where: { id_schoolId: { id, schoolId } },
        data: {
          status: AcademicSessionStatus.COMPLETED,
          isCurrent: false,
        },
      });

      // Also close associated terms
      await tx.term.updateMany({
        where: { sessionId: id, schoolId },
        data: {
          status: TermStatus.COMPLETED,
          isCurrent: false,
        },
      });

      await this.auditLogService.log({
        schoolId,
        actorUserId: adminUserId,
        action: 'ACADEMIC_YEAR_CLOSE',
        entityType: 'AcademicSession',
        entityId: id,
      });

      return closed;
    });
  }

  // ==========================================================================
  // TERMS
  // ==========================================================================

  /**
   * Creates a term within an academic year.
   */
  async createTerm(
    schoolId: string,
    yearId: string,
    dto: CreateTermDto,
    adminUserId: string,
  ) {
    const session = await this.getAcademicYearById(schoolId, yearId);

    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);

    if (startDate >= endDate) {
      throw new BadRequestException('Term start date must be before end date');
    }

    // Verify term dates are bounded within the academic year
    if (startDate < session.startDate || endDate > session.endDate) {
      throw new BadRequestException(
        `Term dates (${startDate.toISOString().slice(0, 10)} to ${endDate.toISOString().slice(0, 10)}) must fall within the academic year dates (${session.startDate.toISOString().slice(0, 10)} to ${session.endDate.toISOString().slice(0, 10)})`,
      );
    }

    // Check duplicate term name or number within this session
    const existingName = await this.prisma.term.findUnique({
      where: {
        sessionId_name: {
          sessionId: yearId,
          name: dto.name.trim(),
        },
      },
    });

    if (existingName) {
      throw new ConflictException(
        `Term with name "${dto.name}" already exists in this academic year`,
      );
    }

    const existingNumber = await this.prisma.term.findUnique({
      where: {
        sessionId_termNumber: {
          sessionId: yearId,
          termNumber: dto.termNumber,
        },
      },
    });

    if (existingNumber) {
      throw new ConflictException(
        `Term number ${dto.termNumber} already exists in this academic year`,
      );
    }

    // Check overlapping terms within the same academic year
    const overlapping = await this.prisma.term.findFirst({
      where: {
        sessionId: yearId,
        startDate: { lte: endDate },
        endDate: { gte: startDate },
      },
    });

    if (overlapping) {
      throw new BadRequestException(
        `Term dates overlap with existing term "${overlapping.name}"`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.isCurrent) {
        await tx.term.updateMany({
          where: { sessionId: yearId, isCurrent: true },
          data: { isCurrent: false },
        });
      }

      const term = await tx.term.create({
        data: {
          schoolId,
          sessionId: yearId,
          name: dto.name.trim(),
          termNumber: dto.termNumber,
          startDate,
          endDate,
          isCurrent: dto.isCurrent ?? false,
          status: TermStatus.ACTIVE,
        },
      });

      await this.auditLogService.log({
        schoolId,
        actorUserId: adminUserId,
        action: 'TERM_CREATE',
        entityType: 'Term',
        entityId: term.id,
        metadata: { name: term.name, termNumber: term.termNumber },
      });

      return term;
    });
  }

  /**
   * Retrieves terms for an academic year.
   */
  async getTerms(schoolId: string, yearId: string) {
    await this.getAcademicYearById(schoolId, yearId);

    return this.prisma.term.findMany({
      where: { schoolId, sessionId: yearId },
      orderBy: { termNumber: 'asc' },
      include: {
        _count: {
          select: {
            enrollments: true,
          },
        },
      },
    });
  }

  /**
   * Updates a term.
   */
  async updateTerm(
    schoolId: string,
    termId: string,
    dto: UpdateTermDto,
    adminUserId: string,
  ) {
    const term = await this.prisma.term.findUnique({
      where: { id_schoolId: { id: termId, schoolId } },
      include: { session: true },
    });

    if (!term) {
      throw new NotFoundException('Term not found');
    }

    const startDate = dto.startDate ? new Date(dto.startDate) : term.startDate;
    const endDate = dto.endDate ? new Date(dto.endDate) : term.endDate;

    if (startDate >= endDate) {
      throw new BadRequestException('Term start date must be before end date');
    }

    if (startDate < term.session.startDate || endDate > term.session.endDate) {
      throw new BadRequestException(
        'Term dates must fall within the academic year dates',
      );
    }

    // Check term number uniqueness if changed
    if (dto.termNumber && dto.termNumber !== term.termNumber) {
      const existing = await this.prisma.term.findUnique({
        where: {
          sessionId_termNumber: {
            sessionId: term.sessionId,
            termNumber: dto.termNumber,
          },
        },
      });
      if (existing && existing.id !== termId) {
        throw new ConflictException(`Term number ${dto.termNumber} already in use`);
      }
    }

    // Check overlap if dates changed
    if (dto.startDate || dto.endDate) {
      const overlapping = await this.prisma.term.findFirst({
        where: {
          sessionId: term.sessionId,
          id: { not: termId },
          startDate: { lte: endDate },
          endDate: { gte: startDate },
        },
      });
      if (overlapping) {
        throw new BadRequestException(`Term dates overlap with "${overlapping.name}"`);
      }
    }

    return this.prisma.$transaction(async (tx) => {
      if (dto.isCurrent) {
        await tx.term.updateMany({
          where: { sessionId: term.sessionId, isCurrent: true, id: { not: termId } },
          data: { isCurrent: false },
        });
      }

      const updated = await tx.term.update({
        where: { id_schoolId: { id: termId, schoolId } },
        data: {
          name: dto.name ? dto.name.trim() : undefined,
          termNumber: dto.termNumber,
          startDate,
          endDate,
          status: dto.status,
          isCurrent: dto.isCurrent,
        },
      });

      await this.auditLogService.log({
        schoolId,
        actorUserId: adminUserId,
        action: 'TERM_UPDATE',
        entityType: 'Term',
        entityId: termId,
      });

      return updated;
    });
  }

  /**
   * Closes a term.
   */
  async closeTerm(schoolId: string, termId: string, adminUserId: string) {
    const term = await this.prisma.term.findUnique({
      where: { id_schoolId: { id: termId, schoolId } },
    });

    if (!term) {
      throw new NotFoundException('Term not found');
    }

    const closed = await this.prisma.term.update({
      where: { id_schoolId: { id: termId, schoolId } },
      data: {
        status: TermStatus.COMPLETED,
        isCurrent: false,
      },
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId: adminUserId,
      action: 'TERM_CLOSE',
      entityType: 'Term',
      entityId: termId,
    });

    return closed;
  }
}
