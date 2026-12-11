import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { IsMinCodePoints } from '../validators/is-min-code-points.decorator';
import { IsMaxUtf8Bytes } from '../validators/is-max-utf8-bytes.decorator';

export class CreateUserDto {
  @IsEmail({}, { message: 'Must be a valid email address' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  email!: string;

  @IsString()
  @IsMinCodePoints(12, {
    message: 'Password must be at least 12 characters long',
  })
  @IsMaxUtf8Bytes(72, { message: 'Password must not exceed 72 UTF-8 bytes' })
  password!: string;

  @IsString()
  @IsNotEmpty({ message: 'Full name is required' })
  @MaxLength(255, { message: 'Full name must not exceed 255 characters' })
  fullName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(50, { message: 'Phone number must not exceed 50 characters' })
  phone?: string;

  @IsOptional()
  @IsString()
  avatarUrl?: string;
}
