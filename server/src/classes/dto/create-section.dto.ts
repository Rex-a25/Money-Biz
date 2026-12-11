import { IsString, IsNotEmpty, IsOptional, IsInt, Min, MaxLength } from 'class-validator';

export class CreateSectionDto {
  @IsNotEmpty({ message: 'Section name is required' })
  @IsString()
  @MaxLength(50)
  name!: string;

  @IsOptional()
  @IsInt({ message: 'Capacity must be an integer' })
  @Min(1, { message: 'Capacity must be at least 1' })
  capacity?: number;
}
