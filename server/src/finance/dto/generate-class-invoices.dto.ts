import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import { InvoiceStatus } from '@prisma/client';

export class GenerateClassInvoicesDto {
  @IsNotEmpty({ message: 'Class ID is required' })
  @IsUUID('4', { message: 'Class ID must be a valid UUID' })
  classId!: string;

  @IsNotEmpty({ message: 'Term ID is required' })
  @IsUUID('4', { message: 'Term ID must be a valid UUID' })
  termId!: string;

  @IsNotEmpty({ message: 'Fee structure ID is required' })
  @IsUUID('4', { message: 'Fee structure ID must be a valid UUID' })
  feeStructureId!: string;

  @IsNotEmpty({ message: 'Due date is required' })
  @IsDateString({}, { message: 'Due date must be a valid ISO date string (YYYY-MM-DD)' })
  dueDate!: string;

  @IsOptional()
  @IsDateString({}, { message: 'Issue date must be a valid ISO date string (YYYY-MM-DD)' })
  issueDate?: string;

  @IsOptional()
  @IsEnum(InvoiceStatus, { message: 'Status must be a valid InvoiceStatus (DRAFT or ISSUED)' })
  status?: InvoiceStatus;

  @IsOptional()
  @IsString({ message: 'Notes must be a string' })
  notes?: string;
}
