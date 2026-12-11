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
import { ClassesService } from './classes.service';
import { CreateClassDto } from './dto/create-class.dto';
import { UpdateClassDto } from './dto/update-class.dto';
import { CreateSectionDto } from './dto/create-section.dto';
import { UpdateSectionDto } from './dto/update-section.dto';
import { CreateSubjectDto } from './dto/create-subject.dto';
import { UpdateSubjectDto } from './dto/update-subject.dto';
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
export class ClassesController {
  constructor(private readonly classesService: ClassesService) {}

  // ==========================================================================
  // CLASSES
  // ==========================================================================

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.CLASSES_CREATE)
  @Post('classes')
  @HttpCode(HttpStatus.CREATED)
  async createClass(
    @Param('schoolId') schoolId: string,
    @Body() dto: CreateClassDto,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.classesService.createClass(schoolId, dto, adminUserId);
  }

  @Permissions(Permission.CLASSES_READ)
  @Get('classes')
  async getClasses(
    @Param('schoolId') schoolId: string,
    @Query('includeInactive') includeInactive?: string,
  ) {
    return this.classesService.getClasses(schoolId, includeInactive === 'true');
  }

  @Permissions(Permission.CLASSES_READ)
  @Get('classes/:id')
  async getClassById(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
  ) {
    return this.classesService.getClassById(schoolId, id);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.CLASSES_UPDATE)
  @Patch('classes/:id')
  async updateClass(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @Body() dto: UpdateClassDto,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.classesService.updateClass(schoolId, id, dto, adminUserId);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.CLASSES_DELETE)
  @Patch('classes/:id/archive')
  async archiveClass(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.classesService.archiveClass(schoolId, id, adminUserId);
  }

  // ==========================================================================
  // SECTIONS
  // ==========================================================================

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.CLASSES_CREATE)
  @Post('classes/:classId/sections')
  @HttpCode(HttpStatus.CREATED)
  async createSection(
    @Param('schoolId') schoolId: string,
    @Param('classId') classId: string,
    @Body() dto: CreateSectionDto,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.classesService.createSection(schoolId, classId, dto, adminUserId);
  }

  @Permissions(Permission.CLASSES_READ)
  @Get('classes/:classId/sections')
  async getSections(
    @Param('schoolId') schoolId: string,
    @Param('classId') classId: string,
    @Query('includeInactive') includeInactive?: string,
  ) {
    return this.classesService.getSections(schoolId, classId, includeInactive === 'true');
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.CLASSES_UPDATE)
  @Patch('sections/:id')
  async updateSection(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @Body() dto: UpdateSectionDto,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.classesService.updateSection(schoolId, id, dto, adminUserId);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.CLASSES_DELETE)
  @Patch('sections/:id/archive')
  async archiveSection(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.classesService.archiveSection(schoolId, id, adminUserId);
  }

  // ==========================================================================
  // SUBJECTS
  // ==========================================================================

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.SUBJECTS_MANAGE)
  @Post('subjects')
  @HttpCode(HttpStatus.CREATED)
  async createSubject(
    @Param('schoolId') schoolId: string,
    @Body() dto: CreateSubjectDto,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.classesService.createSubject(schoolId, dto, adminUserId);
  }

  @Permissions(Permission.SUBJECTS_READ)
  @Get('subjects')
  async getSubjects(
    @Param('schoolId') schoolId: string,
    @Query('includeInactive') includeInactive?: string,
  ) {
    return this.classesService.getSubjects(schoolId, includeInactive === 'true');
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.SUBJECTS_MANAGE)
  @Patch('subjects/:id')
  async updateSubject(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @Body() dto: UpdateSubjectDto,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.classesService.updateSubject(schoolId, id, dto, adminUserId);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.SUBJECTS_MANAGE)
  @Patch('subjects/:id/archive')
  async archiveSubject(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.classesService.archiveSubject(schoolId, id, adminUserId);
  }
}
