import {
  Injectable,
  NotFoundException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogService } from '../audit/audit-log.service';
import { CreateClassDto } from './dto/create-class.dto';
import { UpdateClassDto } from './dto/update-class.dto';
import { CreateSectionDto } from './dto/create-section.dto';
import { UpdateSectionDto } from './dto/update-section.dto';
import { CreateSubjectDto } from './dto/create-subject.dto';
import { UpdateSubjectDto } from './dto/update-subject.dto';

@Injectable()
export class ClassesService {
  private readonly logger = new Logger(ClassesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  // ==========================================================================
  // CLASSES
  // ==========================================================================

  /**
   * Creates a new academic class for the specified school tenant.
   */
  async createClass(schoolId: string, dto: CreateClassDto, adminUserId: string) {
    const name = dto.name.trim();
    const arm = (dto.arm || '').trim();
    const code = dto.code ? dto.code.trim().toUpperCase() : null;

    // Check unique (schoolId, name, arm)
    const existing = await this.prisma.class.findUnique({
      where: {
        schoolId_name_arm: {
          schoolId,
          name,
          arm,
        },
      },
    });

    if (existing) {
      throw new ConflictException(
        `Class "${name}"${arm ? ` (Arm: ${arm})` : ''} already exists in this school`,
      );
    }

    // Check unique code within school if provided
    if (code) {
      const existingCode = await this.prisma.class.findFirst({
        where: { schoolId, code },
      });
      if (existingCode) {
        throw new ConflictException(`Class code "${code}" already exists in this school`);
      }
    }

    const newClass = await this.prisma.class.create({
      data: {
        schoolId,
        name,
        arm,
        code,
        description: dto.description?.trim(),
        displayOrder: dto.displayOrder ?? 0,
        isActive: true,
      },
      include: {
        sections: true,
      },
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId: adminUserId,
      action: 'CLASS_CREATE',
      entityType: 'Class',
      entityId: newClass.id,
      metadata: { name: newClass.name, arm: newClass.arm, code: newClass.code },
    });

    return newClass;
  }

  /**
   * Retrieves all classes for a school tenant, with active sections and enrollment counts.
   */
  async getClasses(schoolId: string, includeInactive = false) {
    return this.prisma.class.findMany({
      where: {
        schoolId,
        ...(includeInactive ? {} : { isActive: true }),
      },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      include: {
        sections: {
          where: includeInactive ? {} : { isActive: true },
          orderBy: { name: 'asc' },
          include: {
            _count: {
              select: { enrollments: true },
            },
          },
        },
        _count: {
          select: {
            enrollments: true,
            classSubjects: true,
          },
        },
      },
    });
  }

  /**
   * Retrieves single class by ID within tenant boundary.
   */
  async getClassById(schoolId: string, id: string) {
    const classRecord = await this.prisma.class.findUnique({
      where: { id_schoolId: { id, schoolId } },
      include: {
        sections: {
          orderBy: { name: 'asc' },
          include: {
            _count: {
              select: { enrollments: true },
            },
          },
        },
        classSubjects: {
          include: {
            subject: true,
          },
        },
        _count: {
          select: {
            enrollments: true,
          },
        },
      },
    });

    if (!classRecord) {
      throw new NotFoundException('Class not found');
    }

    return classRecord;
  }

  /**
   * Updates class details.
   */
  async updateClass(
    schoolId: string,
    id: string,
    dto: UpdateClassDto,
    adminUserId: string,
  ) {
    const classRecord = await this.getClassById(schoolId, id);

    const name = dto.name !== undefined ? dto.name.trim() : classRecord.name;
    const arm = dto.arm !== undefined ? dto.arm.trim() : classRecord.arm;
    const code = dto.code !== undefined ? (dto.code ? dto.code.trim().toUpperCase() : null) : classRecord.code;

    // Check unique (name, arm) if changed
    if (name !== classRecord.name || arm !== classRecord.arm) {
      const existing = await this.prisma.class.findUnique({
        where: {
          schoolId_name_arm: {
            schoolId,
            name,
            arm,
          },
        },
      });
      if (existing && existing.id !== id) {
        throw new ConflictException(
          `Class "${name}"${arm ? ` (Arm: ${arm})` : ''} already exists in this school`,
        );
      }
    }

    // Check unique code if changed
    if (code && code !== classRecord.code) {
      const existingCode = await this.prisma.class.findFirst({
        where: { schoolId, code, id: { not: id } },
      });
      if (existingCode) {
        throw new ConflictException(`Class code "${code}" already exists in this school`);
      }
    }

    const updated = await this.prisma.class.update({
      where: { id_schoolId: { id, schoolId } },
      data: {
        name,
        arm,
        code,
        description: dto.description !== undefined ? dto.description.trim() : undefined,
        displayOrder: dto.displayOrder,
        isActive: dto.isActive,
      },
      include: {
        sections: true,
      },
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId: adminUserId,
      action: 'CLASS_UPDATE',
      entityType: 'Class',
      entityId: id,
      metadata: { changes: dto },
    });

    return updated;
  }

  /**
   * Archives a class (marks isActive = false).
   */
  async archiveClass(schoolId: string, id: string, adminUserId: string) {
    await this.getClassById(schoolId, id);

    const archived = await this.prisma.class.update({
      where: { id_schoolId: { id, schoolId } },
      data: { isActive: false },
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId: adminUserId,
      action: 'CLASS_ARCHIVE',
      entityType: 'Class',
      entityId: id,
    });

    return archived;
  }

  // ==========================================================================
  // SECTIONS
  // ==========================================================================

  /**
   * Creates a new section within a class.
   */
  async createSection(
    schoolId: string,
    classId: string,
    dto: CreateSectionDto,
    adminUserId: string,
  ) {
    // Verify class exists and belongs to school
    await this.getClassById(schoolId, classId);

    const name = dto.name.trim();

    // Check unique section name within class
    const existing = await this.prisma.classSection.findUnique({
      where: {
        classId_name: {
          classId,
          name,
        },
      },
    });

    if (existing) {
      throw new ConflictException(`Section "${name}" already exists in this class`);
    }

    const section = await this.prisma.classSection.create({
      data: {
        schoolId,
        classId,
        name,
        capacity: dto.capacity,
        isActive: true,
      },
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId: adminUserId,
      action: 'SECTION_CREATE',
      entityType: 'ClassSection',
      entityId: section.id,
      metadata: { classId, name, capacity: dto.capacity },
    });

    return section;
  }

  /**
   * Retrieves all sections for a class.
   */
  async getSections(schoolId: string, classId: string, includeInactive = false) {
    await this.getClassById(schoolId, classId);

    return this.prisma.classSection.findMany({
      where: {
        schoolId,
        classId,
        ...(includeInactive ? {} : { isActive: true }),
      },
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: { enrollments: true },
        },
      },
    });
  }

  /**
   * Updates a section.
   */
  async updateSection(
    schoolId: string,
    id: string,
    dto: UpdateSectionDto,
    adminUserId: string,
  ) {
    const section = await this.prisma.classSection.findUnique({
      where: { id_schoolId: { id, schoolId } },
    });

    if (!section) {
      throw new NotFoundException('Section not found');
    }

    if (dto.name && dto.name.trim() !== section.name) {
      const existing = await this.prisma.classSection.findUnique({
        where: {
          classId_name: {
            classId: section.classId,
            name: dto.name.trim(),
          },
        },
      });
      if (existing && existing.id !== id) {
        throw new ConflictException(`Section "${dto.name}" already exists in this class`);
      }
    }

    const updated = await this.prisma.classSection.update({
      where: { id_schoolId: { id, schoolId } },
      data: {
        name: dto.name ? dto.name.trim() : undefined,
        capacity: dto.capacity !== undefined ? dto.capacity : undefined,
        isActive: dto.isActive !== undefined ? dto.isActive : undefined,
      },
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId: adminUserId,
      action: 'SECTION_UPDATE',
      entityType: 'ClassSection',
      entityId: id,
    });

    return updated;
  }

  /**
   * Archives a section.
   */
  async archiveSection(schoolId: string, id: string, adminUserId: string) {
    const section = await this.prisma.classSection.findUnique({
      where: { id_schoolId: { id, schoolId } },
    });

    if (!section) {
      throw new NotFoundException('Section not found');
    }

    const archived = await this.prisma.classSection.update({
      where: { id_schoolId: { id, schoolId } },
      data: { isActive: false },
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId: adminUserId,
      action: 'SECTION_ARCHIVE',
      entityType: 'ClassSection',
      entityId: id,
    });

    return archived;
  }

  // ==========================================================================
  // SUBJECTS
  // ==========================================================================

  /**
   * Creates a subject within a school tenant.
   */
  async createSubject(schoolId: string, dto: CreateSubjectDto, adminUserId: string) {
    const name = dto.name.trim();
    const code = dto.code ? dto.code.trim().toUpperCase() : null;

    // Check unique (schoolId, name)
    const existing = await this.prisma.subject.findUnique({
      where: {
        schoolId_name: {
          schoolId,
          name,
        },
      },
    });

    if (existing) {
      throw new ConflictException(`Subject "${name}" already exists in this school`);
    }

    // Check unique code within school if provided
    if (code) {
      const existingCode = await this.prisma.subject.findFirst({
        where: { schoolId, code },
      });
      if (existingCode) {
        throw new ConflictException(`Subject code "${code}" already exists in this school`);
      }
    }

    const subject = await this.prisma.subject.create({
      data: {
        schoolId,
        name,
        code,
        description: dto.description?.trim(),
        isActive: true,
      },
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId: adminUserId,
      action: 'SUBJECT_CREATE',
      entityType: 'Subject',
      entityId: subject.id,
      metadata: { name, code },
    });

    return subject;
  }

  /**
   * Retrieves all subjects for a school tenant.
   */
  async getSubjects(schoolId: string, includeInactive = false) {
    return this.prisma.subject.findMany({
      where: {
        schoolId,
        ...(includeInactive ? {} : { isActive: true }),
      },
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: {
            classSubjects: true,
            teacherAssignments: true,
          },
        },
      },
    });
  }

  /**
   * Updates a subject.
   */
  async updateSubject(
    schoolId: string,
    id: string,
    dto: UpdateSubjectDto,
    adminUserId: string,
  ) {
    const subject = await this.prisma.subject.findUnique({
      where: { id_schoolId: { id, schoolId } },
    });

    if (!subject) {
      throw new NotFoundException('Subject not found');
    }

    const name = dto.name ? dto.name.trim() : subject.name;
    const code = dto.code !== undefined ? (dto.code ? dto.code.trim().toUpperCase() : null) : subject.code;

    if (name !== subject.name) {
      const existing = await this.prisma.subject.findUnique({
        where: { schoolId_name: { schoolId, name } },
      });
      if (existing && existing.id !== id) {
        throw new ConflictException(`Subject "${name}" already exists in this school`);
      }
    }

    if (code && code !== subject.code) {
      const existingCode = await this.prisma.subject.findFirst({
        where: { schoolId, code, id: { not: id } },
      });
      if (existingCode) {
        throw new ConflictException(`Subject code "${code}" already exists in this school`);
      }
    }

    const updated = await this.prisma.subject.update({
      where: { id_schoolId: { id, schoolId } },
      data: {
        name,
        code,
        description: dto.description !== undefined ? dto.description.trim() : undefined,
        isActive: dto.isActive !== undefined ? dto.isActive : undefined,
      },
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId: adminUserId,
      action: 'SUBJECT_UPDATE',
      entityType: 'Subject',
      entityId: id,
    });

    return updated;
  }

  /**
   * Archives a subject.
   */
  async archiveSubject(schoolId: string, id: string, adminUserId: string) {
    const subject = await this.prisma.subject.findUnique({
      where: { id_schoolId: { id, schoolId } },
    });

    if (!subject) {
      throw new NotFoundException('Subject not found');
    }

    const archived = await this.prisma.subject.update({
      where: { id_schoolId: { id, schoolId } },
      data: { isActive: false },
    });

    await this.auditLogService.log({
      schoolId,
      actorUserId: adminUserId,
      action: 'SUBJECT_ARCHIVE',
      entityType: 'Subject',
      entityId: id,
    });

    return archived;
  }
}
