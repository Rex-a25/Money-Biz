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
} from '@nestjs/common';
import { SchoolRole } from '@prisma/client';
import { AssessmentsService } from './assessments.service';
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
import { TenantScoped } from '../auth/decorators/tenant-scoped.decorator';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { Permission } from '../auth/constants/permissions.constant';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('schools/:schoolId/assessments')
@TenantScoped()
@UseGuards(TenantContextGuard, RolesGuard, PermissionsGuard)
export class AssessmentsController {
  constructor(private readonly assessmentsService: AssessmentsService) {}

  // ==========================================================================
  // SCHEMES
  // ==========================================================================

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.ASSESSMENTS_SCHEMES_MANAGE)
  @Post('schemes')
  @HttpCode(HttpStatus.CREATED)
  async createAssessmentScheme(
    @Param('schoolId') schoolId: string,
    @CurrentUser('id') adminUserId: string,
    @Body() dto: CreateAssessmentSchemeDto,
  ) {
    return this.assessmentsService.createAssessmentScheme(schoolId, adminUserId, dto);
  }

  @Permissions(Permission.ASSESSMENTS_SCHEMES_READ)
  @Get('schemes')
  async getAssessmentSchemes(@Param('schoolId') schoolId: string) {
    return this.assessmentsService.getAssessmentSchemes(schoolId);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.ASSESSMENTS_SCHEMES_MANAGE)
  @Post('schemes/link-class-subject')
  @HttpCode(HttpStatus.OK)
  async linkClassSubjectScheme(
    @Param('schoolId') schoolId: string,
    @CurrentUser('id') adminUserId: string,
    @Body() dto: LinkClassSubjectSchemeDto,
  ) {
    return this.assessmentsService.linkClassSubjectScheme(schoolId, adminUserId, dto);
  }

  // ==========================================================================
  // GRADE SCALES
  // ==========================================================================

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.ASSESSMENTS_SCHEMES_MANAGE)
  @Post('grade-scales')
  @HttpCode(HttpStatus.CREATED)
  async createGradeScale(
    @Param('schoolId') schoolId: string,
    @CurrentUser('id') adminUserId: string,
    @Body() dto: CreateGradeScaleDto,
  ) {
    return this.assessmentsService.createGradeScale(schoolId, adminUserId, dto);
  }

  @Permissions(Permission.ASSESSMENTS_SCHEMES_READ)
  @Get('grade-scales')
  async getGradeScales(@Param('schoolId') schoolId: string) {
    return this.assessmentsService.getGradeScales(schoolId);
  }

  // ==========================================================================
  // GRADES & SCORES
  // ==========================================================================

  @Roles(SchoolRole.TEACHER, SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.GRADES_RECORD)
  @Post('grades/batch')
  @HttpCode(HttpStatus.OK)
  async recordBatchGrades(
    @Param('schoolId') schoolId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: RecordBatchGradesDto,
  ) {
    return this.assessmentsService.recordBatchGrades(schoolId, userId, dto);
  }

  @Permissions(Permission.GRADES_READ)
  @Get('grades')
  async getGrades(
    @Param('schoolId') schoolId: string,
    @Query('classId') classId: string,
    @Query('subjectId') subjectId: string,
    @Query('componentId') componentId?: string,
  ) {
    return this.assessmentsService.getGrades(schoolId, {
      classId,
      subjectId,
      componentId,
    });
  }

  // ==========================================================================
  // RESULT CALCULATIONS
  // ==========================================================================

  @Roles(SchoolRole.SCHOOL_ADMIN, SchoolRole.TEACHER)
  @Permissions(Permission.GRADES_UPDATE)
  @Post('results/calculate')
  @HttpCode(HttpStatus.OK)
  async calculateResults(
    @Param('schoolId') schoolId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CalculateResultsDto,
  ) {
    return this.assessmentsService.calculateSubjectResults(schoolId, userId, dto);
  }

  // ==========================================================================
  // REPORT CARDS
  // ==========================================================================

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.REPORT_CARDS_CREATE)
  @Post('report-cards/generate')
  @HttpCode(HttpStatus.OK)
  async generateReportCards(
    @Param('schoolId') schoolId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: GenerateReportCardsDto,
  ) {
    return this.assessmentsService.generateReportCards(schoolId, userId, dto);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN, SchoolRole.TEACHER)
  @Permissions(Permission.REPORT_CARDS_CREATE)
  @Patch('report-cards/:id/remarks')
  async updateReportCardRemarks(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateReportCardRemarksDto,
  ) {
    return this.assessmentsService.updateReportCardRemarks(schoolId, userId, id, dto);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.REPORT_CARDS_PUBLISH)
  @Post('report-cards/publish')
  @HttpCode(HttpStatus.OK)
  async publishReportCards(
    @Param('schoolId') schoolId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: PublishReportCardsDto,
  ) {
    return this.assessmentsService.publishReportCards(schoolId, userId, dto);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.REPORT_CARDS_PUBLISH)
  @Post('report-cards/:id/recall')
  @HttpCode(HttpStatus.OK)
  async recallReportCard(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @Body() dto: RecallReportCardDto,
  ) {
    return this.assessmentsService.recallReportCard(schoolId, userId, id, dto);
  }

  @Permissions(Permission.REPORT_CARDS_READ)
  @Get('report-cards/student/:studentId')
  async getStudentReportCard(
    @Param('schoolId') schoolId: string,
    @Param('studentId') studentId: string,
    @CurrentUser('id') userId: string,
    @Query('termId') termId?: string,
  ) {
    return this.assessmentsService.getStudentReportCard(schoolId, userId, studentId, termId);
  }
}
