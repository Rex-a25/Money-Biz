import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
} from 'class-validator';
import { InvoiceStatus } from '@prisma/client';

export class UpdateInvoiceDto {
  @IsOptional()
  @IsDateString({}, { message: 'Due date must be a valid ISO date string (YYYY-MM-DD)' })
  dueDate?: string;

  @IsOptional()
  @IsEnum(InvoiceStatus, { message: 'Status must be a valid InvoiceStatus' })
  status?: InvoiceStatus;

  @IsOptional()
  @IsString({ message: 'Notes must be a string' })
  notes?: string;
}
