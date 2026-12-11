import { IsString, IsOptional, IsDateString, IsBoolean, IsEnum, MaxLength } from 'class-validator';
import { AcademicSessionStatus } from '@prisma/client';

export class UpdateAcademicYearDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Start date must be a valid ISO date string (YYYY-MM-DD)' })
  startDate?: string;

  @IsOptional()
  @IsDateString({}, { message: 'End date must be a valid ISO date string (YYYY-MM-DD)' })
  endDate?: string;

  @IsOptional()
  @IsEnum(AcademicSessionStatus)
  status?: AcademicSessionStatus;

  @IsOptional()
  @IsBoolean()
  isCurrent?: boolean;
}
