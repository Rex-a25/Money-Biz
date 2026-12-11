import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateFeeCategoryDto {
  @IsOptional()
  @IsString({ message: 'Category name must be a string' })
  @MaxLength(100, { message: 'Category name cannot exceed 100 characters' })
  name?: string;

  @IsOptional()
  @IsString({ message: 'Description must be a string' })
  description?: string;
}
