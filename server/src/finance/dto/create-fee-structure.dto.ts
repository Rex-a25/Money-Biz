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

export class FeeStructureItemInputDto {
  @IsNotEmpty({ message: 'Item title is required' })
  @IsString({ message: 'Item title must be a string' })
  @MaxLength(150, { message: 'Item title cannot exceed 150 characters' })
  title!: string;

  @IsNotEmpty({ message: 'Fee category ID is required' })
  @IsUUID('4', { message: 'Category ID must be a valid UUID' })
  categoryId!: string;

  @IsNotEmpty({ message: 'Amount is required' })
  @IsNumber({}, { message: 'Amount must be a number' })
  @Min(0.01, { message: 'Amount must be strictly positive (greater than 0)' })
  amount!: number;

  @IsOptional()
  @IsBoolean({ message: 'isMandatory must be a boolean' })
  isMandatory?: boolean;
}

export class CreateFeeStructureDto {
  @IsNotEmpty({ message: 'Class ID is required' })
  @IsUUID('4', { message: 'Class ID must be a valid UUID' })
  classId!: string;

  @IsNotEmpty({ message: 'Term ID is required' })
  @IsUUID('4', { message: 'Term ID must be a valid UUID' })
  termId!: string;

  @IsNotEmpty({ message: 'Title is required' })
  @IsString({ message: 'Title must be a string' })
  @MaxLength(150, { message: 'Title cannot exceed 150 characters' })
  title!: string;

  @IsOptional()
  @IsBoolean({ message: 'isMandatory must be a boolean' })
  isMandatory?: boolean;

  @IsArray({ message: 'Items must be an array' })
  @ValidateNested({ each: true })
  @Type(() => FeeStructureItemInputDto)
  items!: FeeStructureItemInputDto[];
}
