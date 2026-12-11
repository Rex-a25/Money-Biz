import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import { PaymentMethod, PaymentStatus } from '@prisma/client';

export class QueryPaymentsDto {
  @IsOptional()
  @IsUUID('4', { message: 'Invoice ID filter must be a valid UUID' })
  invoiceId?: string;

  @IsOptional()
  @IsUUID('4', { message: 'Student ID filter must be a valid UUID' })
  studentId?: string;

  @IsOptional()
  @IsEnum(PaymentMethod, { message: 'Invalid payment method filter' })
  paymentMethod?: PaymentMethod;

  @IsOptional()
  @IsEnum(PaymentStatus, { message: 'Invalid payment status filter' })
  status?: PaymentStatus;

  @IsOptional()
  @IsDateString({}, { message: 'startDate must be a valid ISO-8601 date string' })
  startDate?: string;

  @IsOptional()
  @IsDateString({}, { message: 'endDate must be a valid ISO-8601 date string' })
  endDate?: string;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  page?: string;

  @IsOptional()
  @IsString()
  limit?: string;
}
