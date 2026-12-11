import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateUserProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'Full name must be at least 2 characters long' })
  @MaxLength(255, { message: 'Full name must not exceed 255 characters' })
  fullName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50, { message: 'Phone number must not exceed 50 characters' })
  phone?: string;

  @IsOptional()
  @IsString()
  avatarUrl?: string;
}
