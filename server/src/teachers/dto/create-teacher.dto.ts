import { IsEmail, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateTeacherDto {
  @IsString()
  @IsNotEmpty({ message: 'Full name is required' })
  @MinLength(2, { message: 'Full name must be at least 2 characters' })
  @MaxLength(255, { message: 'Full name cannot exceed 255 characters' })
  fullName!: string;

  @IsEmail({}, { message: 'A valid email address is required' })
  @MaxLength(255, { message: 'Email address cannot exceed 255 characters' })
  email!: string;

  @IsOptional()
  @IsString()
  @MaxLength(50, { message: 'Phone number cannot exceed 50 characters' })
  phone?: string;

  @IsOptional()
  @IsString()
  @MinLength(12, { message: 'Password must be at least 12 characters' })
  password?: string;
}
