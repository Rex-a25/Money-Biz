import { IsString, IsOptional, IsDateString, IsBoolean, IsInt, Min, IsEnum, MaxLength } from 'class-validator';
import { TermStatus } from '@prisma/client';

export class UpdateTermDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  termNumber?: number;

  @IsOptional()
  @IsDateString({}, { message: 'Start date must be a valid ISO date string (YYYY-MM-DD)' })
  startDate?: string;

  @IsOptional()
  @IsDateString({}, { message: 'End date must be a valid ISO date string (YYYY-MM-DD)' })
  endDate?: string;

  @IsOptional()
  @IsEnum(TermStatus)
  status?: TermStatus;

  @IsOptional()
  @IsBoolean()
  isCurrent?: boolean;
}
