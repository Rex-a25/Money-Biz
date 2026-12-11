import {
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { FeeStructureItemInputDto } from './create-fee-structure.dto';

export class UpdateFeeStructureDto {
  @IsOptional()
  @IsString({ message: 'Title must be a string' })
  @MaxLength(150, { message: 'Title cannot exceed 150 characters' })
  title?: string;

  @IsOptional()
  @IsBoolean({ message: 'isMandatory must be a boolean' })
  isMandatory?: boolean;

  @IsOptional()
  @IsArray({ message: 'Items must be an array' })
  @ValidateNested({ each: true })
  @Type(() => FeeStructureItemInputDto)
  items?: FeeStructureItemInputDto[];
}
