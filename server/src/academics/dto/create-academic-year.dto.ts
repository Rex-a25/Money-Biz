import { IsString, IsNotEmpty, IsDateString, IsOptional, IsBoolean, MaxLength } from 'class-validator';

export class CreateAcademicYearDto {
  @IsNotEmpty({ message: 'Academic year name is required' })
  @IsString()
  @MaxLength(100)
  name!: string;

  @IsNotEmpty({ message: 'Start date is required' })
  @IsDateString({}, { message: 'Start date must be a valid ISO date string (YYYY-MM-DD)' })
  startDate!: string;

  @IsNotEmpty({ message: 'End date is required' })
  @IsDateString({}, { message: 'End date must be a valid ISO date string (YYYY-MM-DD)' })
  endDate!: string;

  @IsOptional()
  @IsBoolean()
  isCurrent?: boolean;
}
