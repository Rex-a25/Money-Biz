import {
  IsArray,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { AttendanceStatus } from '@prisma/client';

export class AttendanceItemDto {
  @IsUUID('4', { message: 'A valid enrollment ID is required' })
  @IsNotEmpty()
  enrollmentId!: string;

  @IsEnum(AttendanceStatus, {
    message: 'Attendance status must be PRESENT, ABSENT, LATE, or EXCUSED',
  })
  status!: AttendanceStatus;

  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'Remarks cannot exceed 255 characters' })
  remarks?: string;
}

export class RecordAttendanceBatchDto {
  @IsUUID('4', { message: 'A valid class ID is required' })
  @IsNotEmpty()
  classId!: string;

  @IsDateString({}, { message: 'A valid ISO date (YYYY-MM-DD) is required' })
  @IsNotEmpty()
  date!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AttendanceItemDto)
  records!: AttendanceItemDto[];
}
