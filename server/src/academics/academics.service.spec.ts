import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { AcademicSessionStatus, TermStatus } from '@prisma/client';
import { AcademicsService } from './academics.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogService } from '../audit/audit-log.service';

describe('AcademicsService', () => {
  let service: AcademicsService;
  let prisma: any;
  let auditLogService: any;

  const mockSchoolId = '11111111-1111-1111-1111-111111111111';
  const mockAdminId = '22222222-2222-2222-2222-222222222222';
  const mockSessionId = '33333333-3333-3333-3333-333333333333';

  const mockAcademicSession = {
    id: mockSessionId,
    schoolId: mockSchoolId,
    name: '2026/2027',
    startDate: new Date('2026-09-01'),
    endDate: new Date('2027-07-31'),
    isCurrent: true,
    status: AcademicSessionStatus.ACTIVE,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    prisma = {
      academicSession: {
        findUnique: jest.fn<any>(),
        findFirst: jest.fn<any>(),
        findMany: jest.fn<any>(),
        create: jest.fn<any>(),
        update: jest.fn<any>(),
        updateMany: jest.fn<any>(),
      },
      term: {
        findUnique: jest.fn<any>(),
        findFirst: jest.fn<any>(),
        findMany: jest.fn<any>(),
        create: jest.fn<any>(),
        update: jest.fn<any>(),
        updateMany: jest.fn<any>(),
      },
      $transaction: jest.fn<any>((cb: any) => cb(prisma)),
    };

    auditLogService = {
      log: jest.fn<any>().mockResolvedValue(undefined as never),
    };

    service = new AcademicsService(
      prisma as unknown as PrismaService,
      auditLogService as unknown as AuditLogService,
    );
  });

  describe('createAcademicYear', () => {
    it('creates an academic year when dates and name are valid', async () => {
      prisma.academicSession.findUnique.mockResolvedValue(null);
      prisma.academicSession.findFirst.mockResolvedValue(null);
      prisma.academicSession.create.mockResolvedValue(mockAcademicSession);

      const result = await service.createAcademicYear(
        mockSchoolId,
        {
          name: '2026/2027',
          startDate: '2026-09-01',
          endDate: '2027-07-31',
          isCurrent: true,
        },
        mockAdminId,
      );

      expect(result.id).toBe(mockSessionId);
      expect(prisma.academicSession.updateMany).toHaveBeenCalledWith({
        where: { schoolId: mockSchoolId, isCurrent: true },
        data: { isCurrent: false },
      });
      expect(auditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'ACADEMIC_YEAR_CREATE',
          schoolId: mockSchoolId,
        }),
      );
    });

    it('rejects creation if start date is after or equal to end date', async () => {
      await expect(
        service.createAcademicYear(
          mockSchoolId,
          {
            name: '2026/2027',
            startDate: '2027-09-01',
            endDate: '2026-09-01',
          },
          mockAdminId,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects creation if academic year name already exists for the school', async () => {
      prisma.academicSession.findUnique.mockResolvedValue(mockAcademicSession);

      await expect(
        service.createAcademicYear(
          mockSchoolId,
          {
            name: '2026/2027',
            startDate: '2026-09-01',
            endDate: '2027-07-31',
          },
          mockAdminId,
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('rejects creation if dates overlap with an existing session in the school', async () => {
      prisma.academicSession.findUnique.mockResolvedValue(null);
      prisma.academicSession.findFirst.mockResolvedValue(mockAcademicSession);

      await expect(
        service.createAcademicYear(
          mockSchoolId,
          {
            name: '2027/2028',
            startDate: '2027-01-01',
            endDate: '2027-12-31',
          },
          mockAdminId,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('setCurrentAcademicYear', () => {
    it('enforces one-current-year by setting other sessions isCurrent = false', async () => {
      prisma.academicSession.findUnique.mockResolvedValue(mockAcademicSession);
      prisma.academicSession.update.mockResolvedValue({
        ...mockAcademicSession,
        isCurrent: true,
      });

      const result = await service.setCurrentAcademicYear(
        mockSchoolId,
        mockSessionId,
        mockAdminId,
      );

      expect(prisma.academicSession.updateMany).toHaveBeenCalledWith({
        where: { schoolId: mockSchoolId, isCurrent: true },
        data: { isCurrent: false },
      });
      expect(result.isCurrent).toBe(true);
    });
  });

  describe('createTerm', () => {
    it('creates a term when dates fall within academic year', async () => {
      prisma.academicSession.findUnique.mockResolvedValue(mockAcademicSession);
      prisma.term.findUnique.mockResolvedValue(null);
      prisma.term.findFirst.mockResolvedValue(null);
      prisma.term.create.mockResolvedValue({
        id: 'term-1',
        schoolId: mockSchoolId,
        sessionId: mockSessionId,
        name: 'First Term',
        termNumber: 1,
        startDate: new Date('2026-09-05'),
        endDate: new Date('2026-12-15'),
        isCurrent: true,
        status: TermStatus.ACTIVE,
      });

      const term = await service.createTerm(
        mockSchoolId,
        mockSessionId,
        {
          name: 'First Term',
          termNumber: 1,
          startDate: '2026-09-05',
          endDate: '2026-12-15',
          isCurrent: true,
        },
        mockAdminId,
      );

      expect(term.name).toBe('First Term');
      expect(prisma.term.create).toHaveBeenCalled();
    });

    it('rejects term if dates fall outside academic year boundaries', async () => {
      prisma.academicSession.findUnique.mockResolvedValue(mockAcademicSession);

      await expect(
        service.createTerm(
          mockSchoolId,
          mockSessionId,
          {
            name: 'Out of Bounds Term',
            termNumber: 1,
            startDate: '2025-01-01',
            endDate: '2025-04-01',
          },
          mockAdminId,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects duplicate term number within the same session', async () => {
      prisma.academicSession.findUnique.mockResolvedValue(mockAcademicSession);
      prisma.term.findUnique
        .mockResolvedValueOnce(null) // name check passes
        .mockResolvedValueOnce({ id: 'existing-term' }); // termNumber check fails

      await expect(
        service.createTerm(
          mockSchoolId,
          mockSessionId,
          {
            name: 'Second Term',
            termNumber: 1,
            startDate: '2026-09-05',
            endDate: '2026-12-15',
          },
          mockAdminId,
        ),
      ).rejects.toThrow(ConflictException);
    });
  });
});
