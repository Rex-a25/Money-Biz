import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  Req,
  ForbiddenException,
} from '@nestjs/common';
import { SchoolRole } from '@prisma/client';
import { FinanceService } from './finance.service';
import { CreateFeeCategoryDto } from './dto/create-fee-category.dto';
import { UpdateFeeCategoryDto } from './dto/update-fee-category.dto';
import { CreateFeeStructureDto } from './dto/create-fee-structure.dto';
import { UpdateFeeStructureDto } from './dto/update-fee-structure.dto';
import { CreateInvoiceDto } from './dto/create-invoice.dto';
import { GenerateClassInvoicesDto } from './dto/generate-class-invoices.dto';
import { UpdateInvoiceDto } from './dto/update-invoice.dto';
import { QueryInvoicesDto } from './dto/query-invoices.dto';
import { QueryFeeStructuresDto } from './dto/query-fee-structures.dto';
import { RecordPaymentDto } from './dto/record-payment.dto';
import { QueryPaymentsDto } from './dto/query-payments.dto';
import { TenantScoped } from '../auth/decorators/tenant-scoped.decorator';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { Permission } from '../auth/constants/permissions.constant';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { ResourceIsolationService } from '../auth/services/resource-isolation.service';

@Controller('schools/:schoolId')
@TenantScoped()
@UseGuards(TenantContextGuard, RolesGuard, PermissionsGuard)
export class FinanceController {
  constructor(
    private readonly financeService: FinanceService,
    private readonly resourceIsolationService: ResourceIsolationService,
  ) {}

  // ==========================================================================
  // 1. FEE CATEGORIES
  // ==========================================================================

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.FEES_MANAGE)
  @Post('fee-categories')
  @HttpCode(HttpStatus.CREATED)
  async createFeeCategory(
    @Param('schoolId') schoolId: string,
    @Body() dto: CreateFeeCategoryDto,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.financeService.createFeeCategory(schoolId, dto, adminUserId);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.FEES_READ)
  @Get('fee-categories')
  async getFeeCategories(@Param('schoolId') schoolId: string) {
    return this.financeService.getFeeCategories(schoolId);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.FEES_MANAGE)
  @Patch('fee-categories/:id')
  async updateFeeCategory(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @Body() dto: UpdateFeeCategoryDto,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.financeService.updateFeeCategory(schoolId, id, dto, adminUserId);
  }

  // ==========================================================================
  // 2. FEE STRUCTURES
  // ==========================================================================

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.FEES_MANAGE)
  @Post('fee-structures')
  @HttpCode(HttpStatus.CREATED)
  async createFeeStructure(
    @Param('schoolId') schoolId: string,
    @Body() dto: CreateFeeStructureDto,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.financeService.createFeeStructure(schoolId, dto, adminUserId);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.FEES_READ)
  @Get('fee-structures')
  async getFeeStructures(
    @Param('schoolId') schoolId: string,
    @Query() query: QueryFeeStructuresDto,
  ) {
    return this.financeService.getFeeStructures(schoolId, query);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.FEES_READ)
  @Get('fee-structures/:id')
  async getFeeStructureById(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
  ) {
    return this.financeService.getFeeStructureById(schoolId, id);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.FEES_MANAGE)
  @Patch('fee-structures/:id')
  async updateFeeStructure(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @Body() dto: UpdateFeeStructureDto,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.financeService.updateFeeStructure(schoolId, id, dto, adminUserId);
  }

  // ==========================================================================
  // 3. INVOICE GENERATION & RETRIEVAL
  // ==========================================================================

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.INVOICES_CREATE)
  @Post('invoices')
  @HttpCode(HttpStatus.CREATED)
  async createIndividualInvoice(
    @Param('schoolId') schoolId: string,
    @Body() dto: CreateInvoiceDto,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.financeService.createIndividualInvoice(schoolId, dto, adminUserId);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.INVOICES_CREATE)
  @Post('invoices/generate-batch')
  @HttpCode(HttpStatus.OK)
  async generateClassInvoices(
    @Param('schoolId') schoolId: string,
    @Body() dto: GenerateClassInvoicesDto,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.financeService.generateClassInvoices(schoolId, dto, adminUserId);
  }

  @Permissions(Permission.INVOICES_READ)
  @Get('invoices')
  async getInvoices(
    @Param('schoolId') schoolId: string,
    @Query() query: QueryInvoicesDto,
    @Req() req: any,
  ) {
    const membership = req.membership;

    // Fail-closed security: Teachers have no financial access
    if (membership?.role === SchoolRole.TEACHER) {
      throw new ForbiddenException(
        'Access denied: Instructional staff have no access to school financial records.',
      );
    }

    // Role-scoped query filtering for Parent and Student
    if (membership?.role === SchoolRole.STUDENT) {
      // Find verified student record for this user using encapsulated service method
      const student = await this.financeService.getStudentByUserId(schoolId, req.user.id);
      if (!student) {
        throw new ForbiddenException('Student profile not found for authenticated user');
      }
      query.studentId = student.id;
    } else if (membership?.role === SchoolRole.PARENT) {
      if (query.studentId) {
        // Explicit child filter: verify link is active and VERIFIED
        await this.resourceIsolationService.assertParentStudentAccess(
          membership.id,
          schoolId,
          query.studentId,
        );
      } else {
        // Multi-child listing: retrieve all verified linked children for this parent
        const verifiedStudentIds =
          await this.resourceIsolationService.getVerifiedStudentIdsForParent(
            membership.id,
            schoolId,
          );
        query.studentIds = verifiedStudentIds;
      }
    }

    return this.financeService.getInvoices(schoolId, query);
  }

  @Permissions(Permission.INVOICES_READ)
  @Get('invoices/:id')
  async getInvoiceById(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @Req() req: any,
  ) {
    const membership = req.membership;

    await this.resourceIsolationService.assertInvoiceAccess({
      membership,
      userId: req.user.id,
      schoolId,
      invoiceId: id,
    });

    return this.financeService.getInvoiceById(schoolId, id);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.INVOICES_UPDATE)
  @Patch('invoices/:id')
  async updateInvoice(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @Body() dto: UpdateInvoiceDto,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.financeService.updateInvoice(schoolId, id, dto, adminUserId);
  }

  // ==========================================================================
  // 4. PAYMENT RECORDING & RETRIEVAL (PHASE 2.1A)
  // ==========================================================================

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.PAYMENTS_RECORD)
  @Post('payments')
  @HttpCode(HttpStatus.CREATED)
  async recordPayment(
    @Param('schoolId') schoolId: string,
    @Body() dto: RecordPaymentDto,
    @Req() req: any,
  ) {
    const membership = req.membership;
    if (!membership?.id || membership.schoolId !== schoolId) {
      throw new ForbiddenException(
        'Tenant isolation violation: Active school membership required to record payments.',
      );
    }

    if (membership.role !== SchoolRole.SCHOOL_ADMIN) {
      throw new ForbiddenException(
        'Access denied: Only School Administrators can record payments.',
      );
    }

    return this.financeService.recordPayment(
      schoolId,
      dto,
      membership.id,
      req.user.id,
    );
  }

  @Permissions(Permission.PAYMENTS_READ)
  @Get('payments')
  async getPayments(
    @Param('schoolId') schoolId: string,
    @Query() query: QueryPaymentsDto,
    @Req() req: any,
  ) {
    const membership = req.membership;

    if (!membership || membership.schoolId !== schoolId) {
      throw new ForbiddenException(
        'Tenant isolation violation: Cannot access financial records from another school.',
      );
    }

    // Fail-closed security: Teachers have no financial access
    if (membership.role === SchoolRole.TEACHER) {
      throw new ForbiddenException(
        'Access denied: Instructional staff have no access to school financial records.',
      );
    }

    if (membership.role === SchoolRole.STUDENT) {
      const student = await this.financeService.getStudentByUserId(
        schoolId,
        req.user.id,
      );
      if (!student) {
        throw new ForbiddenException(
          'Student profile not found for authenticated user',
        );
      }

      if (query.studentId && query.studentId !== student.id) {
        throw new ForbiddenException(
          'Access denied: You can only access your own financial records.',
        );
      }

      if (query.invoiceId) {
        await this.resourceIsolationService.assertInvoiceAccess({
          membership,
          userId: req.user.id,
          schoolId,
          invoiceId: query.invoiceId,
        });
      }

      return this.financeService.getPayments(schoolId, query, {
        studentIds: [student.id],
      });
    }

    if (membership.role === SchoolRole.PARENT) {
      if (query.invoiceId) {
        await this.resourceIsolationService.assertInvoiceAccess({
          membership,
          userId: req.user.id,
          schoolId,
          invoiceId: query.invoiceId,
        });
      }

      if (query.studentId) {
        await this.resourceIsolationService.assertParentStudentAccess(
          membership.id,
          schoolId,
          query.studentId,
        );
        return this.financeService.getPayments(schoolId, query, {
          studentIds: [query.studentId],
        });
      }

      const verifiedStudentIds =
        await this.resourceIsolationService.getVerifiedStudentIdsForParent(
          membership.id,
          schoolId,
        );

      return this.financeService.getPayments(schoolId, query, {
        studentIds: verifiedStudentIds,
      });
    }

    if (membership.role === SchoolRole.SCHOOL_ADMIN) {
      return this.financeService.getPayments(schoolId, query);
    }

    throw new ForbiddenException(
      'Access denied: Unauthorized role for school financial records.',
    );
  }

  @Permissions(Permission.PAYMENTS_READ)
  @Get('payments/:id')
  async getPaymentById(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @Req() req: any,
  ) {
    await this.resourceIsolationService.assertPaymentAccess({
      membership: req.membership,
      userId: req.user.id,
      schoolId,
      paymentId: id,
    });

    return this.financeService.getPaymentById(schoolId, id);
  }
}
