import {
  IsString,
  IsEmail,
  IsOptional,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';
import { IsMinCodePoints } from '../../users/validators/is-min-code-points.decorator';
import { IsMaxUtf8Bytes } from '../../users/validators/is-max-utf8-bytes.decorator';

export class OnboardSchoolDto {
  @IsString()
  @MinLength(2, { message: 'School name must be at least 2 characters long' })
  @MaxLength(255)
  name!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'Slug must contain only lowercase letters, numbers, and hyphens',
  })
  slug!: string;

  @IsEmail({}, { message: 'A valid school contact email is required' })
  @MaxLength(255)
  contactEmail!: string;

  @IsString()
  @MinLength(5)
  @MaxLength(50)
  phone!: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  currency?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  timezone?: string;

  // Initial Administrator Account Details (Required if caller is not authenticated)
  @IsOptional()
  @IsEmail({}, { message: 'A valid administrator email is required' })
  adminEmail?: string;

  @IsOptional()
  @IsString()
  @IsMinCodePoints(12, { message: 'Password must be at least 12 Unicode code points' })
  @IsMaxUtf8Bytes(72, { message: 'Password cannot exceed 72 UTF-8 bytes' })
  adminPassword?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  adminFullName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  adminPhone?: string;
}
