import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsBoolean,
  IsEmail,
  IsUUID,
} from 'class-validator';
import { RelationshipType } from '@prisma/client';

export class CreateParentLinkDto {
  @IsOptional()
  @IsEmail({}, { message: 'Must be a valid email address' })
  parentEmail?: string;

  @IsOptional()
  @IsUUID('4')
  parentMembershipId?: string;

  @IsNotEmpty({ message: 'Relationship type is required' })
  @IsEnum(RelationshipType)
  relationshipType!: RelationshipType;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;

  @IsOptional()
  @IsBoolean()
  billingResponsible?: boolean;

  @IsOptional()
  @IsBoolean()
  emergencyPickup?: boolean;
}
