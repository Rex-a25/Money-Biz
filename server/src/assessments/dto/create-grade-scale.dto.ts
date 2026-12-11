import {
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class GradeBandDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  gradeLetter!: string;

  @IsNumber()
  @Min(0)
  @Max(100)
  minScore!: number;

  @IsNumber()
  @Min(0)
  @Max(100)
  maxScore!: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  remarks?: string;
}

export class CreateGradeScaleDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GradeBandDto)
  bands!: GradeBandDto[];
}
