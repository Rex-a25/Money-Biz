import { IsUUID, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class TransferEnrollmentDto {
  @IsNotEmpty({ message: 'Target class ID is required' })
  @IsUUID('4')
  targetClassId!: string;

  @IsOptional()
  @IsUUID('4')
  targetSectionId?: string;

  @IsOptional()
  @IsString()
  reason?: string;
}
