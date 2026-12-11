import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { StudentStatus } from '@prisma/client';

export class UpdateStudentStatusDto {
  @IsNotEmpty({ message: 'Status is required' })
  @IsEnum(StudentStatus)
  status!: StudentStatus;

  @IsOptional()
  @IsString()
  reason?: string;
}
