import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { SchoolRole } from '@prisma/client';
import { TeachersService } from './teachers.service';
import { CreateTeacherDto } from './dto/create-teacher.dto';
import { AssignTeacherDto } from './dto/assign-teacher.dto';
import { AssignClassMasterDto } from './dto/assign-class-master.dto';
import { TenantScoped } from '../auth/decorators/tenant-scoped.decorator';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { Permission } from '../auth/constants/permissions.constant';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('schools/:schoolId/teachers')
@TenantScoped()
@UseGuards(TenantContextGuard, RolesGuard, PermissionsGuard)
export class TeachersController {
  constructor(private readonly teachersService: TeachersService) {}

  // ==========================================================================
  // TEACHER PROFILES
  // ==========================================================================

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.STAFF_INVITE)
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createTeacher(
    @Param('schoolId') schoolId: string,
    @CurrentUser('id') adminUserId: string,
    @Body() dto: CreateTeacherDto,
  ) {
    return this.teachersService.createTeacher(schoolId, adminUserId, dto);
  }

  @Permissions(Permission.STAFF_READ)
  @Get()
  async getTeachers(@Param('schoolId') schoolId: string) {
    return this.teachersService.getTeachers(schoolId);
  }

  // ==========================================================================
  // TEACHER SELF-SCOPED ALLOCATIONS & ROSTERS
  // ==========================================================================

  @Roles(SchoolRole.TEACHER, SchoolRole.SCHOOL_ADMIN)
  @Get('me/assignments')
  async getMyAssignments(
    @Param('schoolId') schoolId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.teachersService.getMyAssignments(schoolId, userId);
  }

  @Roles(SchoolRole.TEACHER, SchoolRole.SCHOOL_ADMIN)
  @Get('me/classes/:classId/students')
  async getMyClassStudents(
    @Param('schoolId') schoolId: string,
    @Param('classId') classId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.teachersService.getMyClassStudents(schoolId, userId, classId);
  }

  // ==========================================================================
  // TEACHER-TO-CLASS & SUBJECT ASSIGNMENTS
  // ==========================================================================

  @Permissions(Permission.CLASSES_READ)
  @Get('assignments')
  async getAssignments(
    @Param('schoolId') schoolId: string,
    @Query('teacherMembershipId') teacherMembershipId?: string,
    @Query('classId') classId?: string,
    @Query('subjectId') subjectId?: string,
    @Query('sessionId') sessionId?: string,
  ) {
    return this.teachersService.getAssignments(schoolId, {
      teacherMembershipId,
      classId,
      subjectId,
      sessionId,
    });
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.CLASSES_UPDATE)
  @Post('assignments')
  @HttpCode(HttpStatus.CREATED)
  async assignTeacher(
    @Param('schoolId') schoolId: string,
    @CurrentUser('id') adminUserId: string,
    @Body() dto: AssignTeacherDto,
  ) {
    return this.teachersService.assignTeacher(schoolId, adminUserId, dto);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.CLASSES_UPDATE)
  @Delete('assignments/:id')
  async deleteAssignment(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.teachersService.deleteAssignment(schoolId, adminUserId, id);
  }

  // ==========================================================================
  // CLASS MASTER (FORM TEACHER) ASSIGNMENTS
  // ==========================================================================

  @Permissions(Permission.CLASSES_READ)
  @Get('class-masters')
  async getClassMasterAssignments(
    @Param('schoolId') schoolId: string,
    @Query('sessionId') sessionId?: string,
  ) {
    return this.teachersService.getClassMasterAssignments(schoolId, sessionId);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.CLASSES_UPDATE)
  @Post('class-masters')
  @HttpCode(HttpStatus.CREATED)
  async assignClassMaster(
    @Param('schoolId') schoolId: string,
    @CurrentUser('id') adminUserId: string,
    @Body() dto: AssignClassMasterDto,
  ) {
    return this.teachersService.assignClassMaster(schoolId, adminUserId, dto);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.CLASSES_UPDATE)
  @Delete('class-masters/:id')
  async deleteClassMasterAssignment(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.teachersService.deleteClassMasterAssignment(schoolId, adminUserId, id);
  }

  // ==========================================================================
  // SINGLE TEACHER DETAILS
  // ==========================================================================

  @Permissions(Permission.STAFF_READ)
  @Get(':id')
  async getTeacherById(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
  ) {
    return this.teachersService.getTeacherById(schoolId, id);
  }
}
