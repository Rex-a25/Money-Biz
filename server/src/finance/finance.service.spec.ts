import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import {
  InvoiceStatus,
  EnrollmentStatus,
  StudentStatus,
  MembershipStatus,
  PaymentMethod,
  PaymentStatus,
  SchoolRole,
  Prisma,
} from '@prisma/client';
import { FinanceService } from './finance.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditLogService } from '../audit/audit-log.service';

describe('FinanceService', () => {
  let service: FinanceService;
  let prisma: any;
  let auditLogService: any;

  const schoolA = '11111111-1111-4111-8111-111111111111';
  const schoolB = '22222222-2222-4222-8222-222222222222';
  const adminId = '33333333-3333-4333-8333-333333333333';
  const classId = '44444444-4444-4444-8444-444444444444';
  const termId = '55555555-5555-4555-8555-555555555555';
  const categoryId = '66666666-6666-4666-8666-666666666666';
  const studentId = '77777777-7777-4777-8777-777777777777';
  const feeStructureId = '88888888-8888-4888-8888-888888888888';

  beforeEach(() => {
    prisma = {
      feeCategory: {
        findUnique: jest.fn<any>(),
        findMany: jest.fn<any>(),
        create: jest.fn<any>(),
        update: jest.fn<any>(),
      },
      feeStructure: {
        findUnique: jest.fn<any>(),
        findMany: jest.fn<any>(),
        create: jest.fn<any>(),
        update: jest.fn<any>(),
      },
      feeStructureItem: {
        deleteMany: jest.fn<any>(),
        createMany: jest.fn<any>(),
      },
      invoice: {
        findUnique: jest.fn<any>(),
        findFirst: jest.fn<any>(),
        findMany: jest.fn<any>().mockResolvedValue([]),
        count: jest.fn<any>(),
        create: jest.fn<any>(),
        update: jest.fn<any>(),
      },
      class: {
        findUnique: jest.fn<any>(),
      },
      term: {
        findUnique: jest.fn<any>(),
      },
      student: {
        findUnique: jest.fn<any>(),
      },
      enrollment: {
        findMany: jest.fn<any>(),
      },
      school: {
        findUnique: jest.fn<any>(),
      },
      schoolMembership: {
        findUnique: jest.fn<any>(),
      },
      payment: {
        findUnique: jest.fn<any>(),
        findFirst: jest.fn<any>(),
        findMany: jest.fn<any>().mockResolvedValue([]),
        count: jest.fn<any>(),
        create: jest.fn<any>(),
      },
      // Mock transaction client to support $executeRaw and atomic operations
      $executeRaw: jest.fn<any>().mockResolvedValue(1),
      $transaction: jest.fn<any>((cb: any) => cb(prisma)),
    };

    auditLogService = {
      log: jest.fn<any>().mockResolvedValue(undefined as never),
    };

    service = new FinanceService(
      prisma as unknown as PrismaService,
      auditLogService as unknown as AuditLogService,
    );
  });

  // ==========================================================================
  // 1. FEE CATEGORIES
  // ==========================================================================

  describe('Fee Categories', () => {
    it('creates a fee category when valid and logs audit trail', async () => {
      prisma.feeCategory.findUnique.mockResolvedValue(null);
      prisma.feeCategory.create.mockResolvedValue({
        id: categoryId,
        schoolId: schoolA,
        name: 'Tuition Fee',
        description: 'Term tuition',
      });

      const result = await service.createFeeCategory(
        schoolA,
        { name: 'Tuition Fee', description: 'Term tuition' },
        adminId,
      );

      expect(result.id).toBe(categoryId);
      expect(prisma.feeCategory.create).toHaveBeenCalledWith({
        data: {
          schoolId: schoolA,
          name: 'Tuition Fee',
          description: 'Term tuition',
        },
      });
      expect(auditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'FEE_CATEGORY_CREATE',
          schoolId: schoolA,
          entityId: categoryId,
        }),
        expect.anything(),
      );
    });

    it('prevents duplicate fee category names in the same school', async () => {
      prisma.feeCategory.findUnique.mockResolvedValue({
        id: 'existing-id',
        schoolId: schoolA,
        name: 'Tuition Fee',
      });

      await expect(
        service.createFeeCategory(schoolA, { name: 'Tuition Fee' }, adminId),
      ).rejects.toThrow(ConflictException);
    });

    it('updates a fee category and prevents duplicate name conflict', async () => {
      prisma.feeCategory.findUnique
        .mockResolvedValueOnce({
          id: categoryId,
          schoolId: schoolA,
          name: 'Tuition Fee',
        })
        .mockResolvedValueOnce({
          id: 'other-id',
          schoolId: schoolA,
          name: 'Development Levy',
        });

      await expect(
        service.updateFeeCategory(
          schoolA,
          categoryId,
          { name: 'Development Levy' },
          adminId,
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('rolls back fee category creation transaction if audit logging fails', async () => {
      prisma.feeCategory.findUnique.mockResolvedValue(null);
      prisma.feeCategory.create.mockResolvedValue({
        id: categoryId,
        schoolId: schoolA,
        name: 'Science Lab',
      });
      auditLogService.log.mockRejectedValue(new Error('Audit log store unreachable'));

      await expect(
        service.createFeeCategory(
          schoolA,
          { name: 'Science Lab' },
          adminId,
        ),
      ).rejects.toThrow('Audit log store unreachable');
    });
  });

  // ==========================================================================
  // 2. FEE STRUCTURES
  // ==========================================================================

  describe('Fee Structures', () => {
    it('creates fee structure, verifies components, and computes totalAmount on server', async () => {
      prisma.class.findUnique.mockResolvedValue({ id: classId, schoolId: schoolA });
      prisma.term.findUnique.mockResolvedValue({ id: termId, schoolId: schoolA });
      prisma.feeStructure.findUnique.mockResolvedValue(null);
      prisma.feeCategory.findMany.mockResolvedValue([{ id: categoryId }]);

      const createdStructure = {
        id: feeStructureId,
        schoolId: schoolA,
        classId,
        termId,
        title: 'JSS 1 Term 1 Standard Fees',
        totalAmount: new Prisma.Decimal('125000.00'),
        items: [
          {
            id: 'item-1',
            categoryId,
            title: 'Tuition',
            amount: new Prisma.Decimal('100000.00'),
          },
          {
            id: 'item-2',
            categoryId,
            title: 'Development Levy',
            amount: new Prisma.Decimal('25000.00'),
          },
        ],
      };
      prisma.feeStructure.create.mockResolvedValue(createdStructure);

      const result = await service.createFeeStructure(
        schoolA,
        {
          classId,
          termId,
          title: 'JSS 1 Term 1 Standard Fees',
          items: [
            { categoryId, title: 'Tuition', amount: 100000 },
            { categoryId, title: 'Development Levy', amount: 25000 },
          ],
        },
        adminId,
      );

      expect(result.id).toBe(feeStructureId);
      expect(prisma.feeStructure.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            totalAmount: new Prisma.Decimal('125000.00'),
          }),
        }),
      );
      expect(auditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'FEE_STRUCTURE_CREATE',
          schoolId: schoolA,
        }),
        expect.anything(),
      );
    });

    it('rejects fee structure creation if class does not belong to school', async () => {
      prisma.class.findUnique.mockResolvedValue(null);

      await expect(
        service.createFeeStructure(
          schoolA,
          {
            classId: 'invalid-class',
            termId,
            title: 'Fees',
            items: [{ categoryId, title: 'Tuition', amount: 50000 }],
          },
          adminId,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects fee structure creation if any item has negative or zero amount', async () => {
      prisma.class.findUnique.mockResolvedValue({ id: classId, schoolId: schoolA });
      prisma.term.findUnique.mockResolvedValue({ id: termId, schoolId: schoolA });
      prisma.feeStructure.findUnique.mockResolvedValue(null);
      prisma.feeCategory.findMany.mockResolvedValue([{ id: categoryId }]);

      await expect(
        service.createFeeStructure(
          schoolA,
          {
            classId,
            termId,
            title: 'Fees',
            items: [{ categoryId, title: 'Tuition', amount: -500 }],
          },
          adminId,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects fee structure if category does not belong to school', async () => {
      prisma.class.findUnique.mockResolvedValue({ id: classId, schoolId: schoolA });
      prisma.term.findUnique.mockResolvedValue({ id: termId, schoolId: schoolA });
      prisma.feeStructure.findUnique.mockResolvedValue(null);
      prisma.feeCategory.findMany.mockResolvedValue([]); // Empty category lookup

      await expect(
        service.createFeeStructure(
          schoolA,
          {
            classId,
            termId,
            title: 'Fees',
            items: [{ categoryId: 'foreign-category', title: 'Tuition', amount: 50000 }],
          },
          adminId,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ==========================================================================
  // 3. INVOICE GENERATION
  // ==========================================================================

  describe('Invoice Generation', () => {
    it('creates an individual student invoice from a fee structure with snapshotted items', async () => {
      prisma.student.findUnique.mockResolvedValue({
        id: studentId,
        schoolId: schoolA,
        firstName: 'David',
        lastName: 'Adeleke',
      });
      prisma.term.findUnique.mockResolvedValue({ id: termId, schoolId: schoolA });
      prisma.feeStructure.findUnique.mockResolvedValue({
        id: feeStructureId,
        schoolId: schoolA,
        title: 'JSS 1 Standard Fees',
        items: [
          { id: 'i-1', title: 'Tuition', amount: new Prisma.Decimal('100000.00'), categoryId },
        ],
      });
      prisma.invoice.findFirst.mockResolvedValue(null); // No duplicate
      prisma.invoice.count.mockResolvedValue(0);
      prisma.invoice.findUnique.mockResolvedValue(null); // Unique invoice number check

      const createdInvoice = {
        id: 'inv-123',
        schoolId: schoolA,
        studentId,
        termId,
        invoiceNumber: 'INV-2026-0001',
        totalAmount: new Prisma.Decimal('100000.00'),
        amountPaid: new Prisma.Decimal('0.00'),
        balance: new Prisma.Decimal('100000.00'),
        status: InvoiceStatus.ISSUED,
        items: [{ title: 'Tuition', amount: new Prisma.Decimal('100000.00') }],
      };
      prisma.invoice.create.mockResolvedValue(createdInvoice);

      const result = await service.createIndividualInvoice(
        schoolA,
        {
          studentId,
          termId,
          feeStructureId,
          dueDate: '2026-12-15',
        },
        adminId,
      );

      expect(result.invoiceNumber).toBe('INV-2026-0001');
      expect(result.balance.toString()).toBe('100000');
      expect(prisma.invoice.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            totalAmount: new Prisma.Decimal('100000.00'),
            balance: new Prisma.Decimal('100000.00'),
            amountPaid: new Prisma.Decimal('0.00'),
          }),
        }),
      );
    });

    it('prevents duplicate invoice generation for the same student and fee structure in a term', async () => {
      prisma.student.findUnique.mockResolvedValue({ id: studentId, schoolId: schoolA, firstName: 'David', lastName: 'Adeleke' });
      prisma.term.findUnique.mockResolvedValue({ id: termId, schoolId: schoolA });
      prisma.feeStructure.findUnique.mockResolvedValue({
        id: feeStructureId,
        schoolId: schoolA,
        title: 'JSS 1 Standard Fees',
        items: [{ title: 'Tuition', amount: new Prisma.Decimal('100000.00'), categoryId }],
      });
      prisma.invoice.findFirst.mockResolvedValue({
        id: 'existing-inv',
        invoiceNumber: 'INV-2026-0001',
      });

      await expect(
        service.createIndividualInvoice(
          schoolA,
          {
            studentId,
            termId,
            feeStructureId,
            dueDate: '2026-12-15',
          },
          adminId,
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('generates whole-class batch invoices and skips already-billed students safely', async () => {
      prisma.class.findUnique.mockResolvedValue({ id: classId, schoolId: schoolA });
      prisma.term.findUnique.mockResolvedValue({ id: termId, schoolId: schoolA });
      prisma.feeStructure.findUnique.mockResolvedValue({
        id: feeStructureId,
        schoolId: schoolA,
        classId,
        termId,
        totalAmount: new Prisma.Decimal('150000.00'),
        items: [{ title: 'Tuition', amount: new Prisma.Decimal('150000.00'), categoryId }],
      });

      // 2 students enrolled in class
      prisma.enrollment.findMany.mockResolvedValue([
        {
          student: {
            id: 'student-1',
            firstName: 'David',
            lastName: 'Adeleke',
            admissionNumber: 'ADM-001',
          },
        },
        {
          student: {
            id: 'student-2',
            firstName: 'Chioma',
            lastName: 'Eze',
            admissionNumber: 'ADM-002',
          },
        },
      ]);

      // student-1 already has invoice generated
      prisma.invoice.findMany.mockResolvedValue([
        {
          studentId: 'student-1',
          invoiceNumber: 'INV-2026-0001',
        },
      ]);

      prisma.invoice.count.mockResolvedValue(1);
      prisma.invoice.findUnique.mockResolvedValue(null);
      prisma.invoice.create.mockResolvedValue({
        id: 'new-inv-2',
        invoiceNumber: 'INV-2026-0002',
        totalAmount: new Prisma.Decimal('150000.00'),
      });

      const batchResult = await service.generateClassInvoices(
        schoolA,
        {
          classId,
          termId,
          feeStructureId,
          dueDate: '2026-12-20',
        },
        adminId,
      );

      expect(batchResult.summary.totalEligible).toBe(2);
      expect(batchResult.summary.generatedCount).toBe(1);
      expect(batchResult.summary.skippedCount).toBe(1);
      expect(batchResult.skipped[0].studentName).toBe('David Adeleke');
      expect(batchResult.generated[0].studentName).toBe('Chioma Eze');
      expect(batchResult.generated[0].invoiceNumber).toBe('INV-2026-0002');
    });

    it('allows re-issuing fee structure invoices if previous invoice was VOID or CANCELLED', async () => {
      prisma.class.findUnique.mockResolvedValue({ id: classId, schoolId: schoolA });
      prisma.term.findUnique.mockResolvedValue({ id: termId, schoolId: schoolA });
      prisma.feeStructure.findUnique.mockResolvedValue({
        id: feeStructureId,
        schoolId: schoolA,
        classId,
        termId,
        totalAmount: new Prisma.Decimal('150000.00'),
        items: [{ title: 'Tuition', amount: new Prisma.Decimal('150000.00'), categoryId }],
      });

      prisma.enrollment.findMany.mockResolvedValue([
        {
          student: {
            id: 'student-voided',
            firstName: 'David',
            lastName: 'Adeleke',
            admissionNumber: 'ADM-001',
          },
        },
      ]);

      // Previous invoice was VOIDED, so findMany excluding CANCELLED and VOID returns 0 active invoices
      prisma.invoice.findMany.mockResolvedValue([]);
      prisma.invoice.findFirst.mockResolvedValue(null);
      prisma.invoice.findUnique.mockResolvedValue(null);
      prisma.invoice.create.mockResolvedValue({
        id: 'reissued-inv-1',
        invoiceNumber: 'INV-2026-0005',
        totalAmount: new Prisma.Decimal('150000.00'),
      });

      const batchResult = await service.generateClassInvoices(
        schoolA,
        {
          classId,
          termId,
          feeStructureId,
          dueDate: '2026-12-20',
        },
        adminId,
      );

      expect(batchResult.summary.generatedCount).toBe(1);
      expect(batchResult.summary.skippedCount).toBe(0);
      expect(batchResult.generated[0].invoiceNumber).toBe('INV-2026-0005');
    });

    it('retries transaction on P2002 invoice number collision during individual invoice creation', async () => {
      prisma.student.findUnique.mockResolvedValue({ id: studentId, schoolId: schoolA });
      prisma.term.findUnique.mockResolvedValue({ id: termId, schoolId: schoolA });
      prisma.feeStructure.findUnique.mockResolvedValue({
        id: feeStructureId,
        schoolId: schoolA,
        title: 'JSS 1 Standard Fees',
        items: [{ title: 'Tuition', amount: new Prisma.Decimal('100000.00'), categoryId }],
      });
      prisma.invoice.findFirst.mockResolvedValue(null);

      const p2002Error = new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed on the fields: (`schoolId`,`invoiceNumber`)',
        { code: 'P2002', clientVersion: '6.4.1' },
      );

      let attempts = 0;
      prisma.$transaction = jest.fn<any>(async (cb: any) => {
        attempts++;
        if (attempts === 1) {
          throw p2002Error;
        }
        return {
          id: 'inv-retried',
          invoiceNumber: 'INV-2026-0002',
          totalAmount: new Prisma.Decimal('100000.00'),
          balance: new Prisma.Decimal('100000.00'),
          status: InvoiceStatus.ISSUED,
        };
      });

      const result = await service.createIndividualInvoice(
        schoolA,
        {
          studentId,
          termId,
          feeStructureId,
          dueDate: '2026-12-15',
        },
        adminId,
      );

      expect(attempts).toBe(2);
      expect(result.invoiceNumber).toBe('INV-2026-0002');
    });

    it('correctly handles sequence numbers beyond 9999 and non-numeric suffixes', async () => {
      prisma.student.findUnique.mockResolvedValue({ id: studentId, schoolId: schoolA });
      prisma.term.findUnique.mockResolvedValue({ id: termId, schoolId: schoolA });
      prisma.feeStructure.findUnique.mockResolvedValue(null);

      // Return invoices including one with sequence 10000 and one non-standard format
      prisma.invoice.findMany.mockResolvedValue([
        { invoiceNumber: 'INV-2026-9999' },
        { invoiceNumber: 'INV-2026-10000' },
        { invoiceNumber: 'INV-2026-CUSTOM' },
      ]);
      prisma.invoice.findUnique.mockResolvedValue(null);

      let createdInvoiceNumber = '';
      prisma.invoice.create.mockImplementation((args: any) => {
        createdInvoiceNumber = args.data.invoiceNumber;
        return {
          id: 'inv-high-seq',
          invoiceNumber: args.data.invoiceNumber,
          totalAmount: args.data.totalAmount,
          balance: args.data.balance,
          status: args.data.status,
        };
      });

      const res = await service.createIndividualInvoice(
        schoolA,
        {
          studentId,
          termId,
          customItems: [{ title: 'Special Fee', amount: 5000 }],
          dueDate: '2026-12-31',
        },
        adminId,
      );

      // Max was 10000, next should be 10001 (unpadded, not wrapped)
      expect(createdInvoiceNumber).toBe('INV-2026-10001');
      expect(res.invoiceNumber).toBe('INV-2026-10001');
    });

    it('uses quoted database identifiers in raw sequence extraction SQL', async () => {
      prisma.student.findUnique.mockResolvedValue({ id: studentId, schoolId: schoolA });
      prisma.term.findUnique.mockResolvedValue({ id: termId, schoolId: schoolA });
      prisma.feeStructure.findUnique.mockResolvedValue(null);

      let capturedSqlStrings: string[] = [];
      prisma.$queryRaw = jest.fn<any>((sqlObj: any) => {
        capturedSqlStrings = sqlObj?.strings || [];
        return Promise.resolve([{ max_seq: 42n }]);
      });
      prisma.invoice.findUnique.mockResolvedValue(null);

      let createdInvoiceNumber = '';
      prisma.invoice.create.mockImplementation((args: any) => {
        createdInvoiceNumber = args.data.invoiceNumber;
        return {
          id: 'inv-raw-sql',
          invoiceNumber: args.data.invoiceNumber,
          totalAmount: args.data.totalAmount,
          balance: args.data.balance,
          status: args.data.status,
        };
      });

      const res = await service.createIndividualInvoice(
        schoolA,
        {
          studentId,
          termId,
          customItems: [{ title: 'Special Fee', amount: 5000 }],
          dueDate: '2026-12-31',
        },
        adminId,
      );

      const combinedSql = capturedSqlStrings.join(' ');
      // Verify quoted camelCase column identifiers matching the Prisma database schema
      expect(combinedSql).toContain('"invoiceNumber"');
      expect(combinedSql).toContain('"schoolId"');
      expect(combinedSql).toContain('"invoices"');
      // Verify unquoted snake_case identifiers are NOT present
      expect(combinedSql).not.toContain('invoice_number');
      expect(combinedSql).not.toContain('school_id');

      // max_seq was 42, so next is 43 (padded to 0043)
      expect(createdInvoiceNumber).toBe('INV-2026-0043');
      expect(res.invoiceNumber).toBe('INV-2026-0043');
    });

    it('rethrows genuine database errors from $queryRaw without masking via fallback', async () => {
      prisma.student.findUnique.mockResolvedValue({ id: studentId, schoolId: schoolA });
      prisma.term.findUnique.mockResolvedValue({ id: termId, schoolId: schoolA });
      prisma.feeStructure.findUnique.mockResolvedValue(null);

      // Simulate a real PostgreSQL query failure (e.g. statement timeout or connection reset)
      const dbError = new Error('canceling statement due to statement timeout');
      prisma.$queryRaw = jest.fn<any>().mockRejectedValue(dbError);

      await expect(
        service.createIndividualInvoice(
          schoolA,
          {
            studentId,
            termId,
            customItems: [{ title: 'Special Fee', amount: 5000 }],
            dueDate: '2026-12-31',
          },
          adminId,
        ),
      ).rejects.toThrow('canceling statement due to statement timeout');

      // Ensure findMany fallback was NOT called when a genuine DB error occurred
      expect(prisma.invoice.findMany).not.toHaveBeenCalled();
    });

    it('maps exhausted P2002 collision retries to ConflictException', async () => {
      prisma.student.findUnique.mockResolvedValue({ id: studentId, schoolId: schoolA });
      prisma.term.findUnique.mockResolvedValue({ id: termId, schoolId: schoolA });
      prisma.feeStructure.findUnique.mockResolvedValue(null);

      const p2002Error = new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed on the fields: (`schoolId`,`invoiceNumber`)',
        { code: 'P2002', clientVersion: '6.4.1' },
      );

      prisma.$transaction = jest.fn<any>().mockRejectedValue(p2002Error);

      await expect(
        service.createIndividualInvoice(
          schoolA,
          {
            studentId,
            termId,
            customItems: [{ title: 'Special Fee', amount: 5000 }],
            dueDate: '2026-12-31',
          },
          adminId,
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('rethrows non-P2002 errors immediately without retrying in createIndividualInvoice', async () => {
      prisma.student.findUnique.mockResolvedValue({ id: studentId, schoolId: schoolA });
      prisma.term.findUnique.mockResolvedValue({ id: termId, schoolId: schoolA });
      prisma.feeStructure.findUnique.mockResolvedValue(null);

      const generalDbError = new Error('Database connection reset');
      let txAttempts = 0;
      prisma.$transaction = jest.fn<any>(async () => {
        txAttempts++;
        throw generalDbError;
      });

      await expect(
        service.createIndividualInvoice(
          schoolA,
          {
            studentId,
            termId,
            customItems: [{ title: 'Special Fee', amount: 5000 }],
            dueDate: '2026-12-31',
          },
          adminId,
        ),
      ).rejects.toThrow('Database connection reset');

      expect(txAttempts).toBe(1); // No retries for non-P2002 error
    });

    it('records individual transaction-bound audit logs for each invoice in batch generation', async () => {
      prisma.class.findUnique.mockResolvedValue({ id: classId, schoolId: schoolA });
      prisma.term.findUnique.mockResolvedValue({ id: termId, schoolId: schoolA });
      prisma.feeStructure.findUnique.mockResolvedValue({
        id: feeStructureId,
        schoolId: schoolA,
        classId,
        termId,
        title: 'JSS 1 Fees',
        totalAmount: new Prisma.Decimal('50000.00'),
        items: [{ title: 'Tuition', amount: new Prisma.Decimal('50000.00'), categoryId }],
      });

      prisma.enrollment.findMany.mockResolvedValue([
        {
          student: {
            id: 'student-batch-1',
            firstName: 'Ada',
            lastName: 'Lovelace',
            admissionNumber: 'ADM-101',
          },
        },
      ]);
      prisma.invoice.findMany.mockResolvedValue([]);
      prisma.invoice.findFirst.mockResolvedValue(null);
      prisma.invoice.findUnique.mockResolvedValue(null);
      prisma.invoice.create.mockResolvedValue({
        id: 'inv-batch-1',
        invoiceNumber: 'INV-2026-0001',
        studentId: 'student-batch-1',
        totalAmount: new Prisma.Decimal('50000.00'),
        status: InvoiceStatus.ISSUED,
      });

      await service.generateClassInvoices(
        schoolA,
        {
          classId,
          termId,
          feeStructureId,
          dueDate: '2026-12-20',
        },
        adminId,
      );

      // Verify individual audit log was called with { tx: prisma }
      expect(auditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          schoolId: schoolA,
          action: 'INVOICE_CREATE',
          entityType: 'Invoice',
          entityId: 'inv-batch-1',
          metadata: expect.objectContaining({
            batchGenerated: true,
          }),
        }),
        expect.objectContaining({ tx: expect.anything() }),
      );

      // Verify batch summary audit log was also called
      expect(auditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          schoolId: schoolA,
          action: 'INVOICE_BATCH_GENERATE',
          entityType: 'Invoice',
        }),
        expect.objectContaining({ mandatory: true }),
      );
    });

    it('skips student under advisory lock when invoice is generated concurrently during batch processing', async () => {
      prisma.class.findUnique.mockResolvedValue({ id: classId, schoolId: schoolA });
      prisma.term.findUnique.mockResolvedValue({ id: termId, schoolId: schoolA });
      prisma.feeStructure.findUnique.mockResolvedValue({
        id: feeStructureId,
        schoolId: schoolA,
        classId,
        termId,
        title: 'JSS 1 Fees',
        totalAmount: new Prisma.Decimal('50000.00'),
        items: [{ title: 'Tuition', amount: new Prisma.Decimal('50000.00'), categoryId }],
      });

      prisma.enrollment.findMany.mockResolvedValue([
        {
          student: {
            id: 'student-concurrent',
            firstName: 'Tunde',
            lastName: 'Bakare',
            admissionNumber: 'ADM-202',
          },
        },
      ]);
      // Initial bulk check saw no invoice (concurrent race condition before commit)
      prisma.invoice.findMany.mockResolvedValue([]);
      
      // Inside transaction under lock, concurrent check detects invoice created by competing transaction
      prisma.invoice.findFirst.mockResolvedValue({
        invoiceNumber: 'INV-2026-0099',
      });

      const batchResult = await service.generateClassInvoices(
        schoolA,
        {
          classId,
          termId,
          feeStructureId,
          dueDate: '2026-12-20',
        },
        adminId,
      );

      expect(batchResult.summary.generatedCount).toBe(0);
      expect(batchResult.summary.skippedCount).toBe(1);
      expect(batchResult.skipped[0].reason).toContain('was generated concurrently');
      expect(prisma.invoice.create).not.toHaveBeenCalled();
    });
  });

  // ==========================================================================
  // 4. FINANCIAL PRECISION & ARITHMETIC
  // ==========================================================================

  describe('Decimal Monetary Precision', () => {
    it('accurately accumulates fractional decimals (0.10, 0.20, 100.55) without floating point drift', async () => {
      prisma.feeStructure.findUnique.mockResolvedValue(null);
      prisma.class.findUnique.mockResolvedValue({ id: classId, schoolId: schoolA });
      prisma.term.findUnique.mockResolvedValue({ id: termId, schoolId: schoolA });
      prisma.feeCategory.findMany.mockResolvedValue([{ id: categoryId }]);

      let capturedStructureData: any;
      prisma.feeStructure.create.mockImplementation((args: any) => {
        capturedStructureData = args.data;
        return {
          id: feeStructureId,
          schoolId: schoolA,
          classId,
          termId,
          title: 'Precision Test',
          totalAmount: args.data.totalAmount,
          items: args.data.items.create,
        };
      });

      await service.createFeeStructure(
        schoolA,
        {
          classId,
          termId,
          title: 'Precision Test',
          items: [
            { categoryId, title: 'Item 1', amount: 0.10 },
            { categoryId, title: 'Item 2', amount: 0.20 },
            { categoryId, title: 'Item 3', amount: 100.55 },
          ],
        },
        adminId,
      );

      // Stored total must equal exact sum: 0.10 + 0.20 + 100.55 = 100.85 (not 100.85000000000001)
      expect(capturedStructureData.totalAmount.toString()).toBe('100.85');
      const itemAmounts = capturedStructureData.items.create.map((i: any) => i.amount.toString());
      expect(itemAmounts).toEqual(['0.1', '0.2', '100.55']);
    });

    it('rejects zero or negative fee amounts', async () => {
      prisma.class.findUnique.mockResolvedValue({ id: classId, schoolId: schoolA });
      prisma.term.findUnique.mockResolvedValue({ id: termId, schoolId: schoolA });

      await expect(
        service.createFeeStructure(
          schoolA,
          {
            classId,
            termId,
            title: 'Zero Amount Test',
            items: [{ categoryId, title: 'Zero Fee', amount: 0 }],
          },
          adminId,
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.createFeeStructure(
          schoolA,
          {
            classId,
            termId,
            title: 'Negative Amount Test',
            items: [{ categoryId, title: 'Negative Fee', amount: -50 }],
          },
          adminId,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ==========================================================================
  // 5. INVOICE LIFECYCLE STATE MACHINE
  // ==========================================================================

  describe('Invoice Lifecycle State Machine', () => {
    it('prevents modifying invoices in terminal status VOID or CANCELLED', async () => {
      prisma.invoice.findUnique.mockResolvedValue({
        id: 'inv-void',
        schoolId: schoolA,
        invoiceNumber: 'INV-2026-0001',
        status: InvoiceStatus.VOID,
        amountPaid: new Prisma.Decimal('0.00'),
        payments: [],
      });

      await expect(
        service.updateInvoice(
          schoolA,
          'inv-void',
          { notes: 'Attempting to change voided invoice' },
          adminId,
        ),
      ).rejects.toThrow(
        'Invoice "INV-2026-0001" is in terminal status "VOID" and cannot be modified.',
      );

      prisma.invoice.findUnique.mockResolvedValue({
        id: 'inv-cancelled',
        schoolId: schoolA,
        invoiceNumber: 'INV-2026-0002',
        status: InvoiceStatus.CANCELLED,
        amountPaid: new Prisma.Decimal('0.00'),
        payments: [],
      });

      await expect(
        service.updateInvoice(
          schoolA,
          'inv-cancelled',
          { status: InvoiceStatus.ISSUED },
          adminId,
        ),
      ).rejects.toThrow(
        'Invoice "INV-2026-0002" is in terminal status "CANCELLED" and cannot be modified.',
      );
    });

    it('prevents manual status transitions for PARTIALLY_PAID and PAID invoices', async () => {
      prisma.invoice.findUnique.mockResolvedValue({
        id: 'inv-paid',
        schoolId: schoolA,
        invoiceNumber: 'INV-2026-0003',
        status: InvoiceStatus.PAID,
        amountPaid: new Prisma.Decimal('100000.00'),
        payments: [{ id: 'p1', amount: new Prisma.Decimal('100000.00') }],
      });

      await expect(
        service.updateInvoice(
          schoolA,
          'inv-paid',
          { status: InvoiceStatus.DRAFT },
          adminId,
        ),
      ).rejects.toThrow(
        'Invoices in status "PAID" cannot be manually transitioned. Status is governed exclusively by payment processing.',
      );

      prisma.invoice.findUnique.mockResolvedValue({
        id: 'inv-part-paid',
        schoolId: schoolA,
        invoiceNumber: 'INV-2026-0004',
        status: InvoiceStatus.PARTIALLY_PAID,
        amountPaid: new Prisma.Decimal('50000.00'),
        payments: [{ id: 'p2', amount: new Prisma.Decimal('50000.00') }],
      });

      await expect(
        service.updateInvoice(
          schoolA,
          'inv-part-paid',
          { status: InvoiceStatus.ISSUED },
          adminId,
        ),
      ).rejects.toThrow(
        'Invoices in status "PARTIALLY_PAID" cannot be manually transitioned. Status is governed exclusively by payment processing.',
      );
    });

    it('enforces that DRAFT can transition to ISSUED, VOID, or CANCELLED, but not PAID', async () => {
      prisma.invoice.findUnique.mockResolvedValue({
        id: 'inv-draft',
        schoolId: schoolA,
        invoiceNumber: 'INV-2026-0005',
        status: InvoiceStatus.DRAFT,
        issueDate: new Date('2026-11-01'),
        amountPaid: new Prisma.Decimal('0.00'),
        payments: [],
      });
      prisma.invoice.update.mockResolvedValue({
        id: 'inv-draft',
        invoiceNumber: 'INV-2026-0005',
        status: InvoiceStatus.ISSUED,
      });

      const updated = await service.updateInvoice(
        schoolA,
        'inv-draft',
        { status: InvoiceStatus.ISSUED },
        adminId,
      );
      expect(updated.status).toBe(InvoiceStatus.ISSUED);

      await expect(
        service.updateInvoice(
          schoolA,
          'inv-draft',
          { status: InvoiceStatus.PAID },
          adminId,
        ),
      ).rejects.toThrow('DRAFT invoices can only transition to ISSUED, VOID, or CANCELLED');
    });

    it('enforces that ISSUED cannot manually transition back to DRAFT or transition to VOID if payments exist', async () => {
      prisma.invoice.findUnique.mockResolvedValue({
        id: 'inv-issued',
        schoolId: schoolA,
        invoiceNumber: 'INV-2026-0006',
        status: InvoiceStatus.ISSUED,
        issueDate: new Date('2026-11-01'),
        amountPaid: new Prisma.Decimal('0.00'),
        payments: [],
      });

      await expect(
        service.updateInvoice(
          schoolA,
          'inv-issued',
          { status: InvoiceStatus.DRAFT },
          adminId,
        ),
      ).rejects.toThrow('ISSUED invoices can only transition to VOID or CANCELLED');

      // Now with payments
      prisma.invoice.findUnique.mockResolvedValue({
        id: 'inv-issued-with-pmt',
        schoolId: schoolA,
        invoiceNumber: 'INV-2026-0007',
        status: InvoiceStatus.ISSUED,
        issueDate: new Date('2026-11-01'),
        amountPaid: new Prisma.Decimal('20000.00'),
        payments: [{ id: 'p3' }],
      });

      await expect(
        service.updateInvoice(
          schoolA,
          'inv-issued-with-pmt',
          { status: InvoiceStatus.VOID },
          adminId,
        ),
      ).rejects.toThrow('Cannot void or cancel an invoice with recorded payments');
    });

    it('rejects due dates that precede the invoice issue date', async () => {
      prisma.invoice.findUnique.mockResolvedValue({
        id: 'inv-due-test',
        schoolId: schoolA,
        invoiceNumber: 'INV-2026-0008',
        status: InvoiceStatus.ISSUED,
        issueDate: new Date('2026-11-15'),
        amountPaid: new Prisma.Decimal('0.00'),
        payments: [],
      });

      await expect(
        service.updateInvoice(
          schoolA,
          'inv-due-test',
          { dueDate: '2026-11-10' },
          adminId,
        ),
      ).rejects.toThrow('Due date cannot precede invoice issue date');
    });
  });

  // ==========================================================================
  // 6. ENCAPSULATION & STUDENT RETRIEVAL
  // ==========================================================================

  describe('getStudentByUserId', () => {
    it('returns student profile when user matches and belongs to the school', async () => {
      prisma.student.findUnique.mockResolvedValue({
        id: studentId,
        schoolId: schoolA,
        userId: 'user-123',
      });

      const result = await service.getStudentByUserId(schoolA, 'user-123');
      expect(result).not.toBeNull();
      expect(result?.id).toBe(studentId);
    });

    it('returns null if student belongs to another school (tenant isolation)', async () => {
      prisma.student.findUnique.mockResolvedValue({
        id: studentId,
        schoolId: schoolB,
        userId: 'user-123',
      });

      const result = await service.getStudentByUserId(schoolA, 'user-123');
      expect(result).toBeNull();
    });

    it('returns null if user has no student profile', async () => {
      prisma.student.findUnique.mockResolvedValue(null);

      const result = await service.getStudentByUserId(schoolA, 'non-existent');
      expect(result).toBeNull();
    });
  });

  // ==========================================================================
  // 7. PHASE 2.1A — SINGLE-INVOICE PAYMENT RECORDING & RETRIEVAL
  // ==========================================================================

  describe('Phase 2.1A — Payment Recording & Allocation', () => {
    const invoiceId = '99999999-9999-4999-8999-999999999999';
    const adminMembershipId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const fixedClockNow = new Date('2026-11-27T14:30:00.000Z');

    beforeEach(() => {
      prisma.$queryRaw = jest.fn<any>();
    });

    function mockRawQueriesForPayment(options?: {
      clockNow?: Date;
      maxSeq?: string;
    }) {
      const clockNow = options?.clockNow ?? fixedClockNow;
      const maxSeq = options?.maxSeq ?? '0';

      prisma.$queryRaw.mockImplementation(async (sqlObj: any) => {
        const sqlText = Array.isArray(sqlObj?.strings)
          ? sqlObj.strings.join('?')
          : String(sqlObj);
        if (sqlText.includes('pg_advisory_xact_lock')) {
          return [{ pg_advisory_xact_lock: '' }];
        }
        if (sqlText.includes('FOR NO KEY UPDATE')) {
          return [{ id: invoiceId }];
        }
        if (sqlText.includes('clock_timestamp()')) {
          return [{ db_now: clockNow }];
        }
        if (sqlText.includes('max_seq')) {
          return [{ max_seq: maxSeq }];
        }
        return [];
      });
    }

    function setupValidAdminAndSchool(timezone = 'Africa/Lagos') {
      prisma.school.findUnique.mockResolvedValue({
        id: schoolA,
        timezone,
      });
      prisma.schoolMembership.findUnique.mockResolvedValue({
        id: adminMembershipId,
        role: SchoolRole.SCHOOL_ADMIN,
        status: MembershipStatus.ACTIVE,
      });
    }

    it('records a full payment, transitions ISSUED -> PAID, sets balance to 0.00, assigns clock_timestamp() to createdAt, and writes transactional audit log', async () => {
      setupValidAdminAndSchool('Africa/Lagos');
      mockRawQueriesForPayment({ clockNow: fixedClockNow, maxSeq: '0' });

      prisma.payment.findUnique
        .mockResolvedValueOnce(null) // initial root idempotency check
        .mockResolvedValueOnce(null) // in-tx idempotency check
        .mockResolvedValueOnce({
          id: 'pmt-full-1',
          schoolId: schoolA,
          invoiceId,
          receiptNumber: 'REC-2026-0001',
          amount: new Prisma.Decimal('75000.00'),
          status: PaymentStatus.VALID,
          paymentMethod: PaymentMethod.BANK_TRANSFER,
          transactionReference: 'NIP-2026-998877',
          createdAt: fixedClockNow,
          invoice: {
            id: invoiceId,
            schoolId: schoolA,
            invoiceNumber: 'INV-2026-0001',
            totalAmount: new Prisma.Decimal('75000.00'),
            amountPaid: new Prisma.Decimal('75000.00'),
            balance: new Prisma.Decimal('0.00'),
            status: InvoiceStatus.PAID,
          },
        });

      prisma.invoice.findUnique.mockResolvedValue({
        id: invoiceId,
        schoolId: schoolA,
        invoiceNumber: 'INV-2026-0001',
        totalAmount: new Prisma.Decimal('75000.00'),
        amountPaid: new Prisma.Decimal('0.00'),
        balance: new Prisma.Decimal('75000.00'),
        status: InvoiceStatus.ISSUED,
      });
      prisma.payment.findFirst.mockResolvedValue(null);
      prisma.payment.create.mockResolvedValue({
        id: 'pmt-full-1',
        receiptNumber: 'REC-2026-0001',
      });
      prisma.invoice.update.mockResolvedValue({});

      const result = await service.recordPayment(
        schoolA,
        {
          invoiceId,
          amount: '75000.00',
          paymentMethod: PaymentMethod.BANK_TRANSFER,
          transactionReference: '  NIP-2026-998877  ',
          idempotencyKey: 'idem-full-001',
          payerName: '  Mrs. Adewale ',
          notes: '   ',
        },
        adminMembershipId,
        adminId,
      );

      expect(result.receiptNumber).toBe('REC-2026-0001');
      expect(prisma.payment.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          schoolId: schoolA,
          invoiceId,
          receiptNumber: 'REC-2026-0001',
          amount: new Prisma.Decimal('75000.00'),
          status: PaymentStatus.VALID,
          paymentMethod: PaymentMethod.BANK_TRANSFER,
          transactionReference: 'NIP-2026-998877',
          idempotencyKey: 'idem-full-001',
          requestHash: expect.stringMatching(/^[a-f0-9]{64}$/),
          payerName: 'Mrs. Adewale',
          notes: null,
          recordedByMembershipId: adminMembershipId,
          paymentDate: fixedClockNow,
          createdAt: fixedClockNow,
        }),
      });

      expect(prisma.invoice.update).toHaveBeenCalledWith({
        where: { id_schoolId: { id: invoiceId, schoolId: schoolA } },
        data: {
          amountPaid: new Prisma.Decimal('75000.00'),
          balance: new Prisma.Decimal('0.00'),
          status: InvoiceStatus.PAID,
        },
      });

      expect(auditLogService.log).toHaveBeenCalledWith(
        expect.objectContaining({
          schoolId: schoolA,
          actorUserId: adminId,
          actorMembershipId: adminMembershipId,
          action: 'PAYMENT_RECORD',
          entityType: 'Payment',
          entityId: 'pmt-full-1',
        }),
        { tx: prisma },
      );

      // Verify exact lock order: inv_pay -> FOR NO KEY UPDATE -> receipt_seq -> clock_timestamp -> max_seq
      const rawCalls = prisma.$queryRaw.mock.calls.map((c: any[]) => ({
        sql: c[0]?.strings?.join('?'),
        values: c[0]?.values,
      }));
      expect(rawCalls[0].values).toContain(`inv_pay:${schoolA}:${invoiceId}`);
      expect(rawCalls[1].sql).toContain('FOR NO KEY UPDATE');
      expect(rawCalls[2].values).toContain(`receipt_seq:${schoolA}`);
      expect(rawCalls[3].sql).toContain('clock_timestamp()');
      expect(rawCalls[4].sql).toContain('max_seq');
    });

    it('records partial payments and multiple instalments with exact Decimal arithmetic', async () => {
      setupValidAdminAndSchool('Africa/Lagos');

      // Instalment 1: 41666.85 against 125000.55 -> balance 83333.70 (PARTIALLY_PAID)
      mockRawQueriesForPayment({ maxSeq: '4' });
      prisma.payment.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 'pmt-inst-1', receiptNumber: 'REC-2026-0005' });
      prisma.invoice.findUnique.mockResolvedValueOnce({
        id: invoiceId,
        schoolId: schoolA,
        invoiceNumber: 'INV-2026-0010',
        totalAmount: new Prisma.Decimal('125000.55'),
        amountPaid: new Prisma.Decimal('0.00'),
        balance: new Prisma.Decimal('125000.55'),
        status: InvoiceStatus.ISSUED,
      });
      prisma.payment.create.mockResolvedValueOnce({
        id: 'pmt-inst-1',
        receiptNumber: 'REC-2026-0005',
      });
      prisma.invoice.update.mockResolvedValueOnce({});

      await service.recordPayment(
        schoolA,
        {
          invoiceId,
          amount: '41666.85',
          paymentMethod: PaymentMethod.CASH,
          idempotencyKey: 'inst-1',
        },
        adminMembershipId,
        adminId,
      );

      expect(prisma.invoice.update).toHaveBeenLastCalledWith({
        where: { id_schoolId: { id: invoiceId, schoolId: schoolA } },
        data: {
          amountPaid: new Prisma.Decimal('41666.85'),
          balance: new Prisma.Decimal('83333.70'),
          status: InvoiceStatus.PARTIALLY_PAID,
        },
      });

      // Instalment 2: 83333.70 against remaining 83333.70 -> balance 0.00 (PAID)
      mockRawQueriesForPayment({ maxSeq: '5' });
      prisma.payment.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 'pmt-inst-2', receiptNumber: 'REC-2026-0006' });
      prisma.invoice.findUnique.mockResolvedValueOnce({
        id: invoiceId,
        schoolId: schoolA,
        invoiceNumber: 'INV-2026-0010',
        totalAmount: new Prisma.Decimal('125000.55'),
        amountPaid: new Prisma.Decimal('41666.85'),
        balance: new Prisma.Decimal('83333.70'),
        status: InvoiceStatus.PARTIALLY_PAID,
      });
      prisma.payment.create.mockResolvedValueOnce({
        id: 'pmt-inst-2',
        receiptNumber: 'REC-2026-0006',
      });
      prisma.invoice.update.mockResolvedValueOnce({});

      await service.recordPayment(
        schoolA,
        {
          invoiceId,
          amount: '83333.70',
          paymentMethod: PaymentMethod.CASH,
          idempotencyKey: 'inst-2',
        },
        adminMembershipId,
        adminId,
      );

      expect(prisma.invoice.update).toHaveBeenLastCalledWith({
        where: { id_schoolId: { id: invoiceId, schoolId: schoolA } },
        data: {
          amountPaid: new Prisma.Decimal('125000.55'),
          balance: new Prisma.Decimal('0.00'),
          status: InvoiceStatus.PAID,
        },
      });
    });

    it('strictly rejects overpayments and invalid monetary formats', async () => {
      setupValidAdminAndSchool('Africa/Lagos');
      mockRawQueriesForPayment();

      prisma.payment.findUnique.mockResolvedValue(null);
      prisma.invoice.findUnique.mockResolvedValue({
        id: invoiceId,
        schoolId: schoolA,
        invoiceNumber: 'INV-2026-0011',
        totalAmount: new Prisma.Decimal('50000.00'),
        amountPaid: new Prisma.Decimal('30000.00'),
        balance: new Prisma.Decimal('20000.00'),
        status: InvoiceStatus.PARTIALLY_PAID,
      });

      await expect(
        service.recordPayment(
          schoolA,
          {
            invoiceId,
            amount: '20000.01',
            paymentMethod: PaymentMethod.CASH,
            idempotencyKey: 'overpay-1',
          },
          adminMembershipId,
          adminId,
        ),
      ).rejects.toThrow('exceeds remaining invoice balance');

      expect(prisma.payment.create).not.toHaveBeenCalled();

      // Reject raw JS number, >2 decimals, and zero
      await expect(
        service.recordPayment(
          schoolA,
          {
            invoiceId,
            amount: 1000 as any,
            paymentMethod: PaymentMethod.CASH,
            idempotencyKey: 'num-reject',
          },
          adminMembershipId,
          adminId,
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.recordPayment(
          schoolA,
          {
            invoiceId,
            amount: '100.999',
            paymentMethod: PaymentMethod.CASH,
            idempotencyKey: 'prec-reject',
          },
          adminMembershipId,
          adminId,
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.recordPayment(
          schoolA,
          {
            invoiceId,
            amount: '0.00',
            paymentMethod: PaymentMethod.CASH,
            idempotencyKey: 'zero-reject',
          },
          adminMembershipId,
          adminId,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('replays identical idempotency key and rejects payload mismatches (including explicit vs omitted date and sub-second date differences) with 409', async () => {
      setupValidAdminAndSchool('Africa/Lagos');
      mockRawQueriesForPayment();

      // Capture the persisted payment from the first call
      let persistedPayment: any = null;
      prisma.payment.findUnique.mockImplementation(async () => persistedPayment);
      prisma.invoice.findUnique.mockResolvedValue({
        id: invoiceId,
        schoolId: schoolA,
        invoiceNumber: 'INV-2026-0012',
        totalAmount: new Prisma.Decimal('50000.00'),
        amountPaid: new Prisma.Decimal('0.00'),
        balance: new Prisma.Decimal('50000.00'),
        status: InvoiceStatus.ISSUED,
      });
      prisma.payment.findFirst.mockResolvedValue(null);
      prisma.payment.create.mockImplementation(async ({ data }: any) => {
        persistedPayment = { id: 'pmt-idem-1', ...data };
        return persistedPayment;
      });
      prisma.invoice.update.mockResolvedValue({});

      const first = await service.recordPayment(
        schoolA,
        {
          invoiceId,
          amount: '25000.00',
          paymentMethod: PaymentMethod.POS,
          transactionReference: 'POS-RRN-777',
          paymentDate: '2026-11-27T10:00:00.000Z',
          idempotencyKey: 'idem-replay-test',
          payerName: 'John Doe',
        },
        adminMembershipId,
        adminId,
      );

      // Exact replay (even with surrounding whitespace differences) returns existing payment without creating a second row
      const replay = await service.recordPayment(
        schoolA,
        {
          invoiceId,
          amount: '25000.0',
          paymentMethod: PaymentMethod.POS,
          transactionReference: '  POS-RRN-777 ',
          paymentDate: '2026-11-27T10:00:00.000Z',
          idempotencyKey: 'idem-replay-test',
          payerName: '  John Doe  ',
          notes: '   ',
        },
        adminMembershipId,
        adminId,
      );

      expect(replay.id).toBe(first.id);
      expect(prisma.payment.create).toHaveBeenCalledTimes(1);

      // Omitted paymentDate on same idempotencyKey -> 409 ConflictException
      await expect(
        service.recordPayment(
          schoolA,
          {
            invoiceId,
            amount: '25000.00',
            paymentMethod: PaymentMethod.POS,
            transactionReference: 'POS-RRN-777',
            idempotencyKey: 'idem-replay-test',
            payerName: 'John Doe',
          },
          adminMembershipId,
          adminId,
        ),
      ).rejects.toThrow(ConflictException);

      // Explicit paymentDate differing by 100ms (< 1 second) -> 409 ConflictException
      await expect(
        service.recordPayment(
          schoolA,
          {
            invoiceId,
            amount: '25000.00',
            paymentMethod: PaymentMethod.POS,
            transactionReference: 'POS-RRN-777',
            paymentDate: '2026-11-27T10:00:00.100Z',
            idempotencyKey: 'idem-replay-test',
            payerName: 'John Doe',
          },
          adminMembershipId,
          adminId,
        ),
      ).rejects.toThrow(ConflictException);

      // Different amount on same idempotencyKey -> 409 ConflictException
      await expect(
        service.recordPayment(
          schoolA,
          {
            invoiceId,
            amount: '10000.00',
            paymentMethod: PaymentMethod.POS,
            transactionReference: 'POS-RRN-777',
            paymentDate: '2026-11-27T10:00:00.000Z',
            idempotencyKey: 'idem-replay-test',
            payerName: 'John Doe',
          },
          adminMembershipId,
          adminId,
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('enforces CASH NULL policy, OTHER optionality, and external reference uniqueness across ALL payment statuses', async () => {
      setupValidAdminAndSchool('Africa/Lagos');
      mockRawQueriesForPayment();

      // CASH with non-null reference rejected
      await expect(
        service.recordPayment(
          schoolA,
          {
            invoiceId,
            amount: '5000.00',
            paymentMethod: PaymentMethod.CASH,
            transactionReference: 'CASH-SLIP-1',
            idempotencyKey: 'cash-ref-bad',
          },
          adminMembershipId,
          adminId,
        ),
      ).rejects.toThrow('CASH payments must not include an external transactionReference');

      // BANK_TRANSFER without reference rejected
      await expect(
        service.recordPayment(
          schoolA,
          {
            invoiceId,
            amount: '5000.00',
            paymentMethod: PaymentMethod.BANK_TRANSFER,
            transactionReference: '   ',
            idempotencyKey: 'bt-ref-missing',
          },
          adminMembershipId,
          adminId,
        ),
      ).rejects.toThrow('requires a non-empty external transactionReference');

      // Duplicate reference rejected even when existing payment status is VOIDED or REFUNDED
      for (const status of [
        PaymentStatus.VALID,
        PaymentStatus.VOIDED,
        PaymentStatus.REFUNDED,
        PaymentStatus.PARTIALLY_REFUNDED,
      ]) {
        prisma.payment.findUnique.mockResolvedValue(null);
        prisma.invoice.findUnique.mockResolvedValue({
          id: invoiceId,
          schoolId: schoolA,
          invoiceNumber: 'INV-2026-0020',
          totalAmount: new Prisma.Decimal('50000.00'),
          amountPaid: new Prisma.Decimal('0.00'),
          balance: new Prisma.Decimal('50000.00'),
          status: InvoiceStatus.ISSUED,
        });
        prisma.payment.findFirst.mockResolvedValueOnce({
          id: `existing-${status}`,
          status,
        });

        await expect(
          service.recordPayment(
            schoolA,
            {
              invoiceId,
              amount: '5000.00',
              paymentMethod: PaymentMethod.BANK_TRANSFER,
              transactionReference: 'TRX-USED-ONCE',
              idempotencyKey: `idem-${status}`,
            },
            adminMembershipId,
            adminId,
          ),
        ).rejects.toThrow(ConflictException);
      }
    });

    it('derives receipt year using school timezone and formats BIGINT suffixes beyond 9999 without Number overflow', async () => {
      // 2026-12-31T23:30:00Z is 2027-01-01 00:30:00 in Africa/Lagos (WAT, UTC+1)
      const boundaryUtc = new Date('2026-12-31T23:30:00.000Z');
      setupValidAdminAndSchool('Africa/Lagos');
      mockRawQueriesForPayment({ clockNow: boundaryUtc, maxSeq: '9999' });

      prisma.payment.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 'pmt-tz', receiptNumber: 'REC-2027-10000' });
      prisma.invoice.findUnique.mockResolvedValue({
        id: invoiceId,
        schoolId: schoolA,
        invoiceNumber: 'INV-2026-0030',
        totalAmount: new Prisma.Decimal('10000.00'),
        amountPaid: new Prisma.Decimal('0.00'),
        balance: new Prisma.Decimal('10000.00'),
        status: InvoiceStatus.ISSUED,
      });
      prisma.payment.create.mockResolvedValue({
        id: 'pmt-tz',
        receiptNumber: 'REC-2027-10000',
      });
      prisma.invoice.update.mockResolvedValue({});

      const lagosPayment = await service.recordPayment(
        schoolA,
        {
          invoiceId,
          amount: '10000.00',
          paymentMethod: PaymentMethod.OTHER,
          idempotencyKey: 'tz-lagos-boundary',
        },
        adminMembershipId,
        adminId,
      );

      expect(lagosPayment.receiptNumber).toBe('REC-2027-10000');
      expect(prisma.payment.create).toHaveBeenLastCalledWith({
        data: expect.objectContaining({
          receiptNumber: 'REC-2027-10000',
          createdAt: boundaryUtc,
        }),
      });
    });

    it('rejects payments against DRAFT, PAID, VOID, and CANCELLED invoices', async () => {
      setupValidAdminAndSchool('Africa/Lagos');
      mockRawQueriesForPayment();

      for (const blockedStatus of [
        InvoiceStatus.DRAFT,
        InvoiceStatus.PAID,
        InvoiceStatus.VOID,
        InvoiceStatus.CANCELLED,
      ]) {
        prisma.payment.findUnique.mockResolvedValue(null);
        prisma.invoice.findUnique.mockResolvedValueOnce({
          id: invoiceId,
          schoolId: schoolA,
          invoiceNumber: 'INV-2026-0040',
          totalAmount: new Prisma.Decimal('10000.00'),
          amountPaid: new Prisma.Decimal('0.00'),
          balance: new Prisma.Decimal('10000.00'),
          status: blockedStatus,
        });

        await expect(
          service.recordPayment(
            schoolA,
            {
              invoiceId,
              amount: '1000.00',
              paymentMethod: PaymentMethod.CASH,
              idempotencyKey: `status-${blockedStatus}`,
            },
            adminMembershipId,
            adminId,
          ),
        ).rejects.toThrow(BadRequestException);
      }
    });

    it('aborts transaction and rolls back when transactional audit logging fails', async () => {
      setupValidAdminAndSchool('Africa/Lagos');
      mockRawQueriesForPayment();

      prisma.payment.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 'pmt-rollback' });
      prisma.invoice.findUnique.mockResolvedValue({
        id: invoiceId,
        schoolId: schoolA,
        invoiceNumber: 'INV-2026-0050',
        totalAmount: new Prisma.Decimal('10000.00'),
        amountPaid: new Prisma.Decimal('0.00'),
        balance: new Prisma.Decimal('10000.00'),
        status: InvoiceStatus.ISSUED,
      });
      prisma.payment.create.mockResolvedValue({
        id: 'pmt-rollback',
        receiptNumber: 'REC-2026-0001',
      });
      prisma.invoice.update.mockResolvedValue({});
      auditLogService.log.mockRejectedValueOnce(
        new InternalServerErrorException(
          'Transactional audit log persistence failed for PAYMENT_RECORD. Operation aborted.',
        ),
      );

      await expect(
        service.recordPayment(
          schoolA,
          {
            invoiceId,
            amount: '5000.00',
            paymentMethod: PaymentMethod.CASH,
            idempotencyKey: 'audit-fail-1',
          },
          adminMembershipId,
          adminId,
        ),
      ).rejects.toThrow('Transactional audit log persistence failed');
    });

    it('recovers from concurrent P2002 collisions via two-layer DB lookup and tolerant metadata fallback', async () => {
      setupValidAdminAndSchool('Africa/Lagos');

      // Case 1: Concurrent cross-invoice P2002 on idempotencyKey -> returns winning replay if hash matches
      const dto = {
        invoiceId,
        amount: '15000.00',
        paymentMethod: PaymentMethod.BANK_TRANSFER,
        transactionReference: 'TRX-CONC-1',
        idempotencyKey: 'conc-key-1',
      };

      const p2002Idem = new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed on the fields: (`schoolId`,`idempotencyKey`)',
        {
          code: 'P2002',
          clientVersion: '6.4.1',
          meta: { modelName: 'Payment', target: ['schoolId', 'idempotencyKey'] },
        },
      );

      prisma.$transaction.mockRejectedValueOnce(p2002Idem);
      // Initial lookup returns null, post-P2002 lookup returns the winning row with matching requestHash
      const { computePaymentRequestHash } = await import('./payment.utils');
      const matchingHash = computePaymentRequestHash({
        invoiceId,
        amount: new Prisma.Decimal('15000.00'),
        paymentMethod: PaymentMethod.BANK_TRANSFER,
        transactionReference: 'TRX-CONC-1',
        explicitPaymentDateIso: null,
        payerName: null,
        payerPhone: null,
        notes: null,
      });

      prisma.payment.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          id: 'pmt-winner',
          schoolId: schoolA,
          invoiceId,
          amount: new Prisma.Decimal('15000.00'),
          paymentMethod: PaymentMethod.BANK_TRANSFER,
          transactionReference: 'TRX-CONC-1',
          requestHash: matchingHash,
          receiptNumber: 'REC-2026-0099',
        });

      const recovered = await service.recordPayment(
        schoolA,
        dto,
        adminMembershipId,
        adminId,
      );
      expect(recovered.id).toBe('pmt-winner');

      // Case 2: P2002 on custom partial unique index (both column-array target and index-name target) -> 409 ConflictException
      for (const metaShape of [
        { modelName: 'Payment', target: ['schoolId', 'paymentMethod', 'transactionReference'] },
        { modelName: 'Payment', target: 'idx_payments_school_method_reference' },
        {},
      ]) {
        const p2002Ref = new Prisma.PrismaClientKnownRequestError(
          'Unique constraint failed on the constraint: `idx_payments_school_method_reference`',
          {
            code: 'P2002',
            clientVersion: '6.4.1',
            meta: metaShape,
          },
        );
        prisma.$transaction.mockRejectedValueOnce(p2002Ref);
        prisma.payment.findUnique
          .mockResolvedValueOnce(null) // initial
          .mockResolvedValueOnce(null); // Layer 1A idem check
        prisma.payment.findFirst.mockResolvedValueOnce(null); // Force Layer 2 metadata fallback

        await expect(
          service.recordPayment(schoolA, dto, adminMembershipId, adminId),
        ).rejects.toThrow(ConflictException);
      }
    });

    it('enforces tenant and studentIds scoping on getPayments and getPaymentById', async () => {
      // Parent with zero verified children receives empty result without querying other students
      const emptyRes = await service.getPayments(
        schoolA,
        {},
        { studentIds: [] },
      );
      expect(emptyRes).toEqual({
        data: [],
        total: 0,
        page: 1,
        limit: 20,
        totalPages: 0,
      });
      expect(prisma.payment.findMany).not.toHaveBeenCalled();

      // Scoped parent trying to filter on unverified studentId gets empty result
      const blockedFilterRes = await service.getPayments(
        schoolA,
        { studentId: 'unverified-student' },
        { studentIds: ['verified-student-1'] },
      );
      expect(blockedFilterRes.data).toEqual([]);
      expect(prisma.payment.findMany).not.toHaveBeenCalled();

      // Valid scoped query applies schoolId + invoice.studentId IN verified list
      prisma.payment.findMany.mockResolvedValueOnce([{ id: 'pmt-ok' }]);
      prisma.payment.count.mockResolvedValueOnce(1);

      const validRes = await service.getPayments(
        schoolA,
        { startDate: '2026-11-01', endDate: '2026-11-30' },
        { studentIds: ['verified-student-1'] },
      );
      expect(validRes.total).toBe(1);
      expect(prisma.payment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            schoolId: schoolA,
            invoice: {
              schoolId: schoolA,
              studentId: { in: ['verified-student-1'] },
            },
          }),
        }),
      );

      // Cross-school / missing payment on getPaymentById throws NotFoundException
      prisma.payment.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.getPaymentById(schoolA, 'pmt-other-school'),
      ).rejects.toThrow(NotFoundException);
    });

    it('rejects non-admin, inactive, or cross-school recorder memberships in recordPayment with ForbiddenException', async () => {
      prisma.payment.findUnique.mockResolvedValue(null);
      prisma.school.findUnique.mockResolvedValue({
        id: schoolA,
        timezone: 'Africa/Lagos',
      });

      // TEACHER membership attempting to call service directly
      prisma.schoolMembership.findUnique.mockResolvedValueOnce({
        id: 'teacher-mem',
        role: SchoolRole.TEACHER,
        status: MembershipStatus.ACTIVE,
      });

      await expect(
        service.recordPayment(
          schoolA,
          {
            invoiceId,
            amount: '5000.00',
            paymentMethod: PaymentMethod.CASH,
            idempotencyKey: 'teacher-attempt',
          },
          'teacher-mem',
          adminId,
        ),
      ).rejects.toThrow(ForbiddenException);

      // Cross-school / missing membership in target school
      prisma.schoolMembership.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.recordPayment(
          schoolA,
          {
            invoiceId,
            amount: '5000.00',
            paymentMethod: PaymentMethod.CASH,
            idempotencyKey: 'cross-school-attempt',
          },
          'school-b-admin-mem',
          adminId,
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
