import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { ForbiddenException } from '@nestjs/common';
import { SchoolRole } from '@prisma/client';
import { FinanceController } from './finance.controller';
import { FinanceService } from './finance.service';
import { ResourceIsolationService } from '../auth/services/resource-isolation.service';

describe('FinanceController', () => {
  let controller: FinanceController;
  let financeService: any;
  let resourceIsolationService: any;

  const schoolA = '11111111-1111-4111-8111-111111111111';
  const schoolB = '22222222-2222-4222-8222-222222222222';
  const adminId = '33333333-3333-4333-8333-333333333333';
  const teacherId = '44444444-4444-4444-8444-444444444444';
  const parentId = '55555555-5555-4555-8555-555555555555';
  const studentId = '66666666-6666-4666-8666-666666666666';

  beforeEach(() => {
    financeService = {
      createFeeCategory: jest.fn<any>(),
      getFeeCategories: jest.fn<any>(),
      updateFeeCategory: jest.fn<any>(),
      createFeeStructure: jest.fn<any>(),
      getFeeStructures: jest.fn<any>(),
      getFeeStructureById: jest.fn<any>(),
      updateFeeStructure: jest.fn<any>(),
      createIndividualInvoice: jest.fn<any>(),
      generateClassInvoices: jest.fn<any>(),
      getInvoices: jest.fn<any>(),
      getInvoiceById: jest.fn<any>(),
      updateInvoice: jest.fn<any>(),
      getStudentByUserId: jest.fn<any>(),
      recordPayment: jest.fn<any>(),
      getPayments: jest.fn<any>(),
      getPaymentById: jest.fn<any>(),
    };

    resourceIsolationService = {
      assertSchoolTenantMatch: jest.fn<any>(),
      assertParentStudentAccess: jest.fn<any>(),
      getVerifiedStudentIdsForParent: jest.fn<any>(),
      assertStudentOwnRecord: jest.fn<any>(),
      assertInvoiceAccess: jest.fn<any>(),
      assertPaymentAccess: jest.fn<any>(),
    };

    controller = new FinanceController(
      financeService as unknown as FinanceService,
      resourceIsolationService as unknown as ResourceIsolationService,
    );
  });

  describe('Teacher Financial Isolation', () => {
    it('strictly forbids teachers from viewing school invoices', async () => {
      const mockReq = {
        membership: {
          id: 'teacher-mem-id',
          role: SchoolRole.TEACHER,
          schoolId: schoolA,
        },
        user: { id: teacherId },
      };

      await expect(
        controller.getInvoices(schoolA, {}, mockReq),
      ).rejects.toThrow(ForbiddenException);
    });

    it('strictly forbids teachers from viewing invoice details via resource isolation assertion', async () => {
      resourceIsolationService.assertInvoiceAccess.mockRejectedValue(
        new ForbiddenException(
          'Access denied: Instructional staff have no access to school financial records.',
        ),
      );

      const mockReq = {
        membership: {
          id: 'teacher-mem-id',
          role: SchoolRole.TEACHER,
          schoolId: schoolA,
        },
        user: { id: teacherId },
      };

      await expect(
        controller.getInvoiceById(schoolA, 'inv-123', mockReq),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('Parent Scoped Access', () => {
    it('allows parents to list invoices for all their VERIFIED linked children without studentId param', async () => {
      resourceIsolationService.getVerifiedStudentIdsForParent.mockResolvedValue(['child-1', 'child-2']);
      financeService.getInvoices.mockResolvedValue({
        data: [],
        total: 0,
        page: 1,
        limit: 20,
        totalPages: 0,
      });

      const mockReq = {
        membership: {
          id: 'parent-mem-id',
          role: SchoolRole.PARENT,
          schoolId: schoolA,
        },
        user: { id: parentId },
      };

      await controller.getInvoices(schoolA, {}, mockReq);

      expect(resourceIsolationService.getVerifiedStudentIdsForParent).toHaveBeenCalledWith(
        'parent-mem-id',
        schoolA,
      );
      expect(financeService.getInvoices).toHaveBeenCalledWith(schoolA, {
        studentIds: ['child-1', 'child-2'],
      });
    });

    it('verifies parent-child link before allowing parent to query a specific childs invoices', async () => {
      resourceIsolationService.assertParentStudentAccess.mockResolvedValue(true);
      financeService.getInvoices.mockResolvedValue({
        data: [],
        total: 0,
        page: 1,
        limit: 20,
        totalPages: 0,
      });

      const mockReq = {
        membership: {
          id: 'parent-mem-id',
          role: SchoolRole.PARENT,
          schoolId: schoolA,
        },
        user: { id: parentId },
      };

      await controller.getInvoices(schoolA, { studentId }, mockReq);

      expect(
        resourceIsolationService.assertParentStudentAccess,
      ).toHaveBeenCalledWith('parent-mem-id', schoolA, studentId);
      expect(financeService.getInvoices).toHaveBeenCalledWith(schoolA, {
        studentId,
      });
    });
  });

  describe('School Administrator Operations', () => {
    it('allows school admin to retrieve all school invoices', async () => {
      financeService.getInvoices.mockResolvedValue({
        data: [{ id: 'inv-1' }],
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
      });

      const mockReq = {
        membership: {
          id: 'admin-mem-id',
          role: SchoolRole.SCHOOL_ADMIN,
          schoolId: schoolA,
        },
        user: { id: adminId },
      };

      const result = await controller.getInvoices(schoolA, {}, mockReq);

      expect(result.data.length).toBe(1);
      expect(financeService.getInvoices).toHaveBeenCalledWith(schoolA, {});
    });

    it('delegates fee structure batch creation to service', async () => {
      const dto = {
        classId: 'class-1',
        termId: 'term-1',
        feeStructureId: 'fs-1',
        dueDate: '2026-12-30',
      };
      financeService.generateClassInvoices.mockResolvedValue({
        summary: { totalEligible: 2, generatedCount: 2, skippedCount: 0, failedCount: 0 },
        generated: [],
        skipped: [],
        failed: [],
      });

      const result = await controller.generateClassInvoices(schoolA, dto, adminId);

      expect(result.summary.generatedCount).toBe(2);
      expect(financeService.generateClassInvoices).toHaveBeenCalledWith(schoolA, dto, adminId);
    });
  });

  describe('Phase 2.1A Payment Endpoints & Isolation', () => {
    const validPaymentDto: any = {
      invoiceId: '99999999-9999-4999-8999-999999999999',
      amount: '25000.00',
      paymentMethod: 'BANK_TRANSFER',
      transactionReference: 'TRX-2026-001',
      idempotencyKey: 'idem-key-001',
    };

    it('allows active SCHOOL_ADMIN in the same school to record a payment', async () => {
      financeService.recordPayment.mockResolvedValue({
        id: 'pmt-1',
        receiptNumber: 'REC-2026-0001',
      });

      const mockReq = {
        membership: {
          id: 'admin-mem-id',
          role: SchoolRole.SCHOOL_ADMIN,
          schoolId: schoolA,
        },
        user: { id: adminId },
      };

      const res = await controller.recordPayment(schoolA, validPaymentDto, mockReq);
      expect(res.id).toBe('pmt-1');
      expect(financeService.recordPayment).toHaveBeenCalledWith(
        schoolA,
        validPaymentDto,
        'admin-mem-id',
        adminId,
      );
    });

    it('blocks cross-school admin and non-admin roles from recording payments', async () => {
      const crossSchoolReq = {
        membership: {
          id: 'admin-mem-b',
          role: SchoolRole.SCHOOL_ADMIN,
          schoolId: schoolB,
        },
        user: { id: adminId },
      };

      await expect(
        controller.recordPayment(schoolA, validPaymentDto, crossSchoolReq),
      ).rejects.toThrow(ForbiddenException);

      const teacherReq = {
        membership: {
          id: 'teacher-mem-id',
          role: SchoolRole.TEACHER,
          schoolId: schoolA,
        },
        user: { id: teacherId },
      };

      await expect(
        controller.recordPayment(schoolA, validPaymentDto, teacherReq),
      ).rejects.toThrow(ForbiddenException);
      expect(financeService.recordPayment).not.toHaveBeenCalled();
    });

    it('strictly forbids TEACHER from listing or viewing payments', async () => {
      const teacherReq = {
        membership: {
          id: 'teacher-mem-id',
          role: SchoolRole.TEACHER,
          schoolId: schoolA,
        },
        user: { id: teacherId },
      };

      await expect(
        controller.getPayments(schoolA, {}, teacherReq),
      ).rejects.toThrow(ForbiddenException);

      resourceIsolationService.assertPaymentAccess.mockRejectedValue(
        new ForbiddenException('Access denied'),
      );

      await expect(
        controller.getPaymentById(schoolA, 'pmt-1', teacherReq),
      ).rejects.toThrow(ForbiddenException);
    });

    it('scopes PARENT payment listing to VERIFIED linked children and blocks unverified children', async () => {
      resourceIsolationService.getVerifiedStudentIdsForParent.mockResolvedValue([
        'verified-child-1',
      ]);
      financeService.getPayments.mockResolvedValue({
        data: [],
        total: 0,
        page: 1,
        limit: 20,
        totalPages: 0,
      });

      const parentReq = {
        membership: {
          id: 'parent-mem-id',
          role: SchoolRole.PARENT,
          schoolId: schoolA,
        },
        user: { id: parentId },
      };

      await controller.getPayments(schoolA, {}, parentReq);
      expect(financeService.getPayments).toHaveBeenCalledWith(
        schoolA,
        {},
        { studentIds: ['verified-child-1'] },
      );

      // Unverified child rejected
      resourceIsolationService.assertParentStudentAccess.mockRejectedValueOnce(
        new ForbiddenException('PENDING link'),
      );
      await expect(
        controller.getPayments(schoolA, { studentId: 'pending-child' }, parentReq),
      ).rejects.toThrow(ForbiddenException);
    });

    it('scopes STUDENT payment listing strictly to own student profile and rejects other studentId', async () => {
      financeService.getStudentByUserId.mockResolvedValue({
        id: studentId,
        schoolId: schoolA,
        userId: 'student-user-1',
      });
      financeService.getPayments.mockResolvedValue({
        data: [],
        total: 0,
        page: 1,
        limit: 20,
        totalPages: 0,
      });

      const studentReq = {
        membership: {
          id: 'student-mem-id',
          role: SchoolRole.STUDENT,
          schoolId: schoolA,
        },
        user: { id: 'student-user-1' },
      };

      await controller.getPayments(schoolA, {}, studentReq);
      expect(financeService.getPayments).toHaveBeenCalledWith(
        schoolA,
        {},
        { studentIds: [studentId] },
      );

      await expect(
        controller.getPayments(schoolA, { studentId: 'other-student-id' }, studentReq),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
