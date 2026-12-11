import { IsString, IsNotEmpty, IsDateString, IsOptional, IsBoolean, IsInt, Min, MaxLength } from 'class-validator';

export class CreateTermDto {
  @IsNotEmpty({ message: 'Term name is required' })
  @IsString()
  @MaxLength(100)
  name!: string;

  @IsNotEmpty({ message: 'Term number is required' })
  @IsInt({ message: 'Term number must be an integer' })
  @Min(1, { message: 'Term number must be at least 1' })
  termNumber!: number;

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
