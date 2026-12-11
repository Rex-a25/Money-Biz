import { IsEmail, IsEnum, MaxLength } from 'class-validator';
import { SchoolRole } from '@prisma/client';

export class InviteStaffDto {
  @IsEmail({}, { message: 'A valid email address is required for staff invitation' })
  @MaxLength(255)
  email!: string;

  @IsEnum(SchoolRole, {
    message: 'Role must be a valid school staff role (e.g. TEACHER)',
  })
  role!: SchoolRole;
}
