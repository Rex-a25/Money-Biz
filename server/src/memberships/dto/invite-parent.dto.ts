import { IsEmail, IsEnum, IsUUID, IsOptional, IsBoolean, MaxLength } from 'class-validator';
import { RelationshipType } from '@prisma/client';

export class InviteParentDto {
  @IsEmail({}, { message: 'A valid email address is required for parent invitation' })
  @MaxLength(255)
  parentEmail!: string;

  @IsUUID('all', { message: 'A valid student UUID is required to link the parent' })
  studentId!: string;

  @IsEnum(RelationshipType, {
    message: 'Relationship type must be FATHER, MOTHER, GUARDIAN, STEP_PARENT, or OTHER',
  })
  relationshipType!: RelationshipType;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;

  @IsOptional()
  @IsBoolean()
  billingResponsible?: boolean;
}
