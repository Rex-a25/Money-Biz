import {
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class GradeEntryDto {
  @IsUUID('4')
  @IsNotEmpty()
  enrollmentId!: string;

  @IsNumber()
  @Min(0)
  score!: number;

  @IsOptional()
  @IsBoolean()
  isDraft?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  teacherRemarks?: string;
}

export class RecordBatchGradesDto {
  @IsUUID('4')
  @IsNotEmpty()
  classId!: string;

  @IsUUID('4')
  @IsNotEmpty()
  subjectId!: string;

  @IsUUID('4')
  @IsNotEmpty()
  componentId!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GradeEntryDto)
  grades!: GradeEntryDto[];
}
