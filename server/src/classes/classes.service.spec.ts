import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { ClassesService } from './classes.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogService } from '../audit/audit-log.service';

describe('ClassesService', () => {
  let service: ClassesService;
  let prisma: any;
  let auditLogService: any;

  const mockSchoolId = '11111111-1111-1111-1111-111111111111';
  const mockAdminId = '22222222-2222-2222-2222-222222222222';
  const mockClassId = '44444444-4444-4444-4444-444444444444';

  const mockClass = {
    id: mockClassId,
    schoolId: mockSchoolId,
    name: 'JSS 1',
    arm: '',
    code: 'JSS1',
    description: 'Junior Secondary 1',
    displayOrder: 1,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    prisma = {
      class: {
        findUnique: jest.fn<any>(),
        findFirst: jest.fn<any>(),
        findMany: jest.fn<any>(),
        create: jest.fn<any>(),
        update: jest.fn<any>(),
      },
      classSection: {
        findUnique: jest.fn<any>(),
        findFirst: jest.fn<any>(),
        findMany: jest.fn<any>(),
        create: jest.fn<any>(),
        update: jest.fn<any>(),
      },
      subject: {
        findUnique: jest.fn<any>(),
        findFirst: jest.fn<any>(),
        findMany: jest.fn<any>(),
        create: jest.fn<any>(),
        update: jest.fn<any>(),
      },
    };

    auditLogService = {
      log: jest.fn<any>().mockResolvedValue(undefined as never),
    };

    service = new ClassesService(
      prisma as unknown as PrismaService,
      auditLogService as unknown as AuditLogService,
    );
  });

  describe('createClass', () => {
    it('creates a class when name and code are unique', async () => {
      prisma.class.findUnique.mockResolvedValue(null);
      prisma.class.findFirst.mockResolvedValue(null);
      prisma.class.create.mockResolvedValue(mockClass);

      const result = await service.createClass(
        mockSchoolId,
        {
          name: 'JSS 1',
          code: 'JSS1',
          description: 'Junior Secondary 1',
          displayOrder: 1,
        },
        mockAdminId,
      );

      expect(result.id).toBe(mockClassId);
      expect(auditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'CLASS_CREATE',
          schoolId: mockSchoolId,
        }),
      );
    });

    it('rejects duplicate class name and arm within school', async () => {
      prisma.class.findUnique.mockResolvedValue(mockClass);

      await expect(
        service.createClass(
          mockSchoolId,
          {
            name: 'JSS 1',
            arm: '',
          },
          mockAdminId,
        ),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('createSection', () => {
    it('creates section within class when name is unique', async () => {
      prisma.class.findUnique.mockResolvedValue(mockClass);
      prisma.classSection.findUnique.mockResolvedValue(null);
      prisma.classSection.create.mockResolvedValue({
        id: 'sec-1',
        schoolId: mockSchoolId,
        classId: mockClassId,
        name: 'Gold',
        capacity: 35,
        isActive: true,
      });

      const section = await service.createSection(
        mockSchoolId,
        mockClassId,
        { name: 'Gold', capacity: 35 },
        mockAdminId,
      );

      expect(section.name).toBe('Gold');
      expect(prisma.classSection.create).toHaveBeenCalled();
    });

    it('rejects section if class does not belong to school', async () => {
      prisma.class.findUnique.mockResolvedValue(null);

      await expect(
        service.createSection(
          mockSchoolId,
          'wrong-class-id',
          { name: 'Gold' },
          mockAdminId,
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('createSubject', () => {
    it('creates a subject with unique code and name', async () => {
      prisma.subject.findUnique.mockResolvedValue(null);
      prisma.subject.findFirst.mockResolvedValue(null);
      prisma.subject.create.mockResolvedValue({
        id: 'sub-1',
        schoolId: mockSchoolId,
        name: 'Mathematics',
        code: 'MTH',
        isActive: true,
      });

      const sub = await service.createSubject(
        mockSchoolId,
        { name: 'Mathematics', code: 'MTH' },
        mockAdminId,
      );

      expect(sub.name).toBe('Mathematics');
      expect(auditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'SUBJECT_CREATE' }),
      );
    });
  });
});
