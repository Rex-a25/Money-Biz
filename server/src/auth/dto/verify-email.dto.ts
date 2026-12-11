import { IsString, MinLength } from 'class-validator';

export class VerifyEmailDto {
  @IsString()
  @MinLength(10, { message: 'A valid email verification token is required' })
  token!: string;
}
