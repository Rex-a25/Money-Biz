import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { SchoolRole } from '@prisma/client';
import { AcademicsService } from './academics.service';
import { CreateAcademicYearDto } from './dto/create-academic-year.dto';
import { UpdateAcademicYearDto } from './dto/update-academic-year.dto';
import { CreateTermDto } from './dto/create-term.dto';
import { UpdateTermDto } from './dto/update-term.dto';
import { TenantScoped } from '../auth/decorators/tenant-scoped.decorator';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { Permission } from '../auth/constants/permissions.constant';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('schools/:schoolId')
@TenantScoped()
@UseGuards(TenantContextGuard, RolesGuard, PermissionsGuard)
export class AcademicsController {
  constructor(private readonly academicsService: AcademicsService) {}

  // ==========================================================================
  // ACADEMIC YEARS
  // ==========================================================================

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.ACADEMICS_SESSIONS_MANAGE)
  @Post('academic-years')
  @HttpCode(HttpStatus.CREATED)
  async createAcademicYear(
    @Param('schoolId') schoolId: string,
    @Body() dto: CreateAcademicYearDto,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.academicsService.createAcademicYear(schoolId, dto, adminUserId);
  }

  @Permissions(Permission.ACADEMICS_SESSIONS_READ)
  @Get('academic-years')
  async getAcademicYears(@Param('schoolId') schoolId: string) {
    return this.academicsService.getAcademicYears(schoolId);
  }

  @Permissions(Permission.ACADEMICS_SESSIONS_READ)
  @Get('academic-years/:id')
  async getAcademicYearById(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
  ) {
    return this.academicsService.getAcademicYearById(schoolId, id);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.ACADEMICS_SESSIONS_MANAGE)
  @Patch('academic-years/:id')
  async updateAcademicYear(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @Body() dto: UpdateAcademicYearDto,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.academicsService.updateAcademicYear(schoolId, id, dto, adminUserId);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.ACADEMICS_SESSIONS_MANAGE)
  @Post('academic-years/:id/set-current')
  @HttpCode(HttpStatus.OK)
  async setCurrentAcademicYear(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.academicsService.setCurrentAcademicYear(schoolId, id, adminUserId);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.ACADEMICS_SESSIONS_MANAGE)
  @Post('academic-years/:id/close')
  @HttpCode(HttpStatus.OK)
  async closeAcademicYear(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.academicsService.closeAcademicYear(schoolId, id, adminUserId);
  }

  // ==========================================================================
  // TERMS
  // ==========================================================================

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.ACADEMICS_SESSIONS_MANAGE)
  @Post('academic-years/:yearId/terms')
  @HttpCode(HttpStatus.CREATED)
  async createTerm(
    @Param('schoolId') schoolId: string,
    @Param('yearId') yearId: string,
    @Body() dto: CreateTermDto,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.academicsService.createTerm(schoolId, yearId, dto, adminUserId);
  }

  @Permissions(Permission.ACADEMICS_SESSIONS_READ)
  @Get('academic-years/:yearId/terms')
  async getTerms(
    @Param('schoolId') schoolId: string,
    @Param('yearId') yearId: string,
  ) {
    return this.academicsService.getTerms(schoolId, yearId);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.ACADEMICS_SESSIONS_MANAGE)
  @Patch('terms/:id')
  async updateTerm(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @Body() dto: UpdateTermDto,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.academicsService.updateTerm(schoolId, id, dto, adminUserId);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.ACADEMICS_SESSIONS_MANAGE)
  @Post('terms/:id/close')
  @HttpCode(HttpStatus.OK)
  async closeTerm(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.academicsService.closeTerm(schoolId, id, adminUserId);
  }
}
