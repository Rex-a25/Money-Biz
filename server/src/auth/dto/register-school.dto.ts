import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { IsMinCodePoints } from '../../users/validators/is-min-code-points.decorator';
import { IsMaxUtf8Bytes } from '../../users/validators/is-max-utf8-bytes.decorator';

export class RegisterSchoolDto {
  @IsString()
  @MinLength(2, { message: 'School name must be at least 2 characters long' })
  @MaxLength(255, { message: 'School name must not exceed 255 characters' })
  schoolName!: string;

  @IsString()
  @MinLength(3, { message: 'Slug must be at least 3 characters long' })
  @MaxLength(100, { message: 'Slug must not exceed 100 characters' })
  @Matches(/^[a-z0-9-]+$/, {
    message: 'Slug may only contain lowercase letters, numbers, and hyphens',
  })
  slug!: string;

  @IsEmail({}, { message: 'Must be a valid contact email address' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  contactEmail!: string;

  @IsString()
  @IsNotEmpty({ message: 'Phone number is required' })
  @MaxLength(50, { message: 'Phone number must not exceed 50 characters' })
  phone!: string;

  @IsString()
  @IsNotEmpty({ message: 'Administrator full name is required' })
  @MaxLength(255, {
    message: 'Administrator full name must not exceed 255 characters',
  })
  adminFullName!: string;

  @IsEmail({}, { message: 'Must be a valid administrator email address' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  adminEmail!: string;

  @IsString()
  @IsMinCodePoints(12, {
    message: 'Password must contain at least 12 Unicode code points',
  })
  @IsMaxUtf8Bytes(72, { message: 'Password must not exceed 72 UTF-8 bytes' })
  adminPassword!: string;
}
