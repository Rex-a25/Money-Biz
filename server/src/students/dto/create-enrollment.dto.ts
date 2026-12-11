import {
  IsUUID,
  IsNotEmpty,
  IsOptional,
  IsDateString,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateEnrollmentDto {
  @IsNotEmpty({ message: 'Academic year ID is required' })
  @IsUUID('4')
  academicYearId!: string;

  @IsNotEmpty({ message: 'Term ID is required' })
  @IsUUID('4')
  termId!: string;

  @IsNotEmpty({ message: 'Class ID is required' })
  @IsUUID('4')
  classId!: string;

  @IsOptional()
  @IsUUID('4')
  sectionId?: string;

  @IsOptional()
  @IsDateString()
  admissionDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  previousSchool?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
