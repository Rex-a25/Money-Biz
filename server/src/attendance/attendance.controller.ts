import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { SchoolRole } from '@prisma/client';
import { AttendanceService } from './attendance.service';
import { RecordAttendanceBatchDto } from './dto/record-attendance.dto';
import { TenantScoped } from '../auth/decorators/tenant-scoped.decorator';
import { TenantContextGuard } from '../auth/guards/tenant-context.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { Permission } from '../auth/constants/permissions.constant';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('schools/:schoolId/attendance')
@TenantScoped()
@UseGuards(TenantContextGuard, RolesGuard, PermissionsGuard)
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Roles(SchoolRole.TEACHER, SchoolRole.SCHOOL_ADMIN)
  @Permissions(Permission.ATTENDANCE_RECORD)
  @Post('batch')
  @HttpCode(HttpStatus.OK)
  async recordBatchAttendance(
    @Param('schoolId') schoolId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: RecordAttendanceBatchDto,
  ) {
    return this.attendanceService.recordBatchAttendance(schoolId, userId, dto);
  }

  @Permissions(Permission.ATTENDANCE_READ)
  @Get()
  async getClassAttendance(
    @Param('schoolId') schoolId: string,
    @Query('classId') classId: string,
    @Query('date') date: string,
    @Query('sectionId') sectionId?: string,
  ) {
    return this.attendanceService.getClassAttendanceByDate(
      schoolId,
      classId,
      date,
      sectionId,
    );
  }

  @Permissions(Permission.ATTENDANCE_READ)
  @Get('student/:studentId')
  async getStudentAttendance(
    @Param('schoolId') schoolId: string,
    @Param('studentId') studentId: string,
    @CurrentUser('id') userId: string,
    @Query('sessionId') sessionId?: string,
    @Query('termId') termId?: string,
  ) {
    return this.attendanceService.getStudentAttendance(schoolId, userId, studentId, {
      sessionId,
      termId,
    });
  }

  @Permissions(Permission.ATTENDANCE_READ)
  @Get('reports/class-summary')
  async getClassAttendanceSummary(
    @Param('schoolId') schoolId: string,
    @Query('classId') classId: string,
    @Query('sessionId') sessionId?: string,
    @Query('termId') termId?: string,
  ) {
    return this.attendanceService.getClassAttendanceSummary(schoolId, classId, {
      sessionId,
      termId,
    });
  }
}
