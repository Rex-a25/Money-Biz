import { IsNotEmpty, IsString } from 'class-validator';
import { IsMinCodePoints } from '../validators/is-min-code-points.decorator';
import { IsMaxUtf8Bytes } from '../validators/is-max-utf8-bytes.decorator';

export class ChangePasswordDto {
  @IsString()
  @IsNotEmpty({ message: 'Current password is required' })
  currentPassword!: string;

  @IsString()
  @IsMinCodePoints(12, {
    message: 'New password must be at least 12 characters long',
  })
  @IsMaxUtf8Bytes(72, {
    message: 'New password must not exceed 72 UTF-8 bytes',
  })
  newPassword!: string;
}
