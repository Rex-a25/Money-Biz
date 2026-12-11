import { IsEnum } from 'class-validator';
import { SchoolRole } from '@prisma/client';

export class UpdateMembershipRoleDto {
  @IsEnum(SchoolRole, {
    message: 'Role must be a valid school role (SCHOOL_ADMIN, TEACHER, PARENT, STUDENT)',
  })
  role!: SchoolRole;
}
