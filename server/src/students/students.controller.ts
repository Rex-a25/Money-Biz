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
import { SchoolRole, StudentStatus } from '@prisma/client';
import { StudentsService } from './students.service';
import { CreateStudentDto } from './dto/create-student.dto';
import { UpdateStudentDto } from './dto/update-student.dto';
import { UpdateStudentStatusDto } from './dto/update-student-status.dto';
import { CreateEnrollmentDto } from './dto/create-enrollment.dto';
import { TransferEnrollmentDto } from './dto/transfer-enrollment.dto';
import { CreateParentLinkDto } from './dto/create-parent-link.dto';
import { RejectParentLinkDto } from './dto/reject-parent-link.dto';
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
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  // ==========================================================================
  // STUDENT PROFILES
  // ==========================================================================

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.STUDENTS_CREATE)
  @Post('students')
  @HttpCode(HttpStatus.CREATED)
  async createStudent(
    @Param('schoolId') schoolId: string,
    @Body() dto: CreateStudentDto,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.studentsService.createStudent(schoolId, dto, adminUserId);
  }

  @Permissions(Permission.STUDENTS_READ)
  @Get('students')
  async getStudents(
    @Param('schoolId') schoolId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @Query('status') status?: StudentStatus,
    @Query('classId') classId?: string,
  ) {
    return this.studentsService.getStudents(schoolId, {
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
      search,
      status,
      classId,
    });
  }

  @Roles(SchoolRole.STUDENT)
  @Get('students/me/profile')
  async getStudentOwnProfile(
    @Param('schoolId') schoolId: string,
    @CurrentUser('id') studentUserId: string,
  ) {
    return this.studentsService.getStudentOwnProfile(schoolId, studentUserId);
  }

  @Permissions(Permission.STUDENTS_READ)
  @Get('students/:id')
  async getStudentById(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
  ) {
    return this.studentsService.getStudentById(schoolId, id);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.STUDENTS_UPDATE)
  @Patch('students/:id')
  async updateStudent(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @Body() dto: UpdateStudentDto,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.studentsService.updateStudent(schoolId, id, dto, adminUserId);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.STUDENTS_UPDATE)
  @Patch('students/:id/status')
  async updateStudentStatus(
    @Param('schoolId') schoolId: string,
    @Param('id') id: string,
    @Body() dto: UpdateStudentStatusDto,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.studentsService.updateStudentStatus(schoolId, id, dto, adminUserId);
  }

  // ==========================================================================
  // ENROLLMENTS
  // ==========================================================================

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.ENROLLMENTS_MANAGE)
  @Post('students/:id/enroll')
  @HttpCode(HttpStatus.CREATED)
  async enrollStudent(
    @Param('schoolId') schoolId: string,
    @Param('id') studentId: string,
    @Body() dto: CreateEnrollmentDto,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.studentsService.enrollStudent(schoolId, studentId, dto, adminUserId);
  }

  @Permissions(Permission.ENROLLMENTS_READ)
  @Get('enrollments')
  async getEnrollments(
    @Param('schoolId') schoolId: string,
    @Query('sessionId') sessionId?: string,
    @Query('termId') termId?: string,
    @Query('classId') classId?: string,
    @Query('sectionId') sectionId?: string,
  ) {
    return this.studentsService.getEnrollments(schoolId, {
      sessionId,
      termId,
      classId,
      sectionId,
    });
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.ENROLLMENTS_MANAGE)
  @Post('enrollments/:id/transfer')
  @HttpCode(HttpStatus.OK)
  async transferEnrollment(
    @Param('schoolId') schoolId: string,
    @Param('id') enrollmentId: string,
    @Body() dto: TransferEnrollmentDto,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.studentsService.transferEnrollment(schoolId, enrollmentId, dto, adminUserId);
  }

  // ==========================================================================
  // PARENT-STUDENT RELATIONSHIPS
  // ==========================================================================

  @Post('students/:id/parent-links')
  @HttpCode(HttpStatus.CREATED)
  async createParentLink(
    @Param('schoolId') schoolId: string,
    @Param('id') studentId: string,
    @Body() dto: CreateParentLinkDto,
    @CurrentUser('id') actorUserId: string,
  ) {
    return this.studentsService.createParentLink(schoolId, studentId, dto, actorUserId);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.PARENTS_LINKS_MANAGE)
  @Get('parent-links/pending')
  async getPendingParentLinks(@Param('schoolId') schoolId: string) {
    return this.studentsService.getPendingParentLinks(schoolId);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.PARENTS_LINKS_MANAGE)
  @Post('parent-links/:linkId/verify')
  @HttpCode(HttpStatus.OK)
  async verifyParentLink(
    @Param('schoolId') schoolId: string,
    @Param('linkId') linkId: string,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.studentsService.verifyParentLink(schoolId, linkId, adminUserId);
  }

  @Roles(SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.PARENTS_LINKS_MANAGE)
  @Post('parent-links/:linkId/reject')
  @HttpCode(HttpStatus.OK)
  async rejectParentLink(
    @Param('schoolId') schoolId: string,
    @Param('linkId') linkId: string,
    @Body() dto: RejectParentLinkDto,
    @CurrentUser('id') adminUserId: string,
  ) {
    return this.studentsService.rejectParentLink(schoolId, linkId, dto.reason, adminUserId);
  }

  @Roles(SchoolRole.PARENT)
  @Permissions(Permission.PARENTS_LINKS_READ)
  @Get('parents/me/students')
  async getVerifiedStudentsForParent(
    @Param('schoolId') schoolId: string,
    @CurrentUser('id') parentUserId: string,
  ) {
    return this.studentsService.getVerifiedStudentsForParent(schoolId, parentUserId);
  }
}
