import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { PaymentMethod } from '@prisma/client';

export class RecordPaymentDto {
  @IsNotEmpty({ message: 'Invoice ID is required' })
  @IsUUID('4', { message: 'Invoice ID must be a valid UUID' })
  invoiceId!: string;

  @Transform(({ obj, key }) => {
    const raw = obj?.[key];
    return typeof raw === 'string' ? raw.trim() : raw;
  })
  @IsNotEmpty({ message: 'Payment amount is required' })
  @IsString({
    message: 'Payment amount must be provided as a decimal string (e.g. "25000.00")',
  })
  @Matches(/^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/, {
    message:
      'Payment amount must be a valid positive decimal string with up to 12 integer digits and at most 2 decimal places',
  })
  @Matches(/^(?!0+(?:\.0+)?$).+$/, {
    message: 'Payment amount must be strictly greater than zero',
  })
  amount!: string;

  @IsNotEmpty({ message: 'Payment method is required' })
  @IsEnum(PaymentMethod, {
    message:
      'Payment method must be one of CASH, BANK_TRANSFER, CARD, POS, CHEQUE, ONLINE_GATEWAY, or OTHER',
  })
  paymentMethod!: PaymentMethod;

  @Transform(({ obj, key }) => {
    const raw = obj?.[key];
    return typeof raw === 'string' ? raw.trim() : raw;
  })
  @IsNotEmpty({ message: 'Idempotency key is required' })
  @IsString({ message: 'Idempotency key must be a string' })
  @MaxLength(100, { message: 'Idempotency key cannot exceed 100 characters' })
  idempotencyKey!: string;

  @Transform(({ obj, key }) => {
    const raw = obj?.[key];
    if (raw === null || raw === undefined) {
      return undefined;
    }
    return raw;
  })
  @IsOptional()
  @IsString({ message: 'Transaction reference must be a string' })
  @MaxLength(100, { message: 'Transaction reference cannot exceed 100 characters' })
  transactionReference?: string | null;

  @Transform(({ obj, key }) => {
    const raw = obj?.[key];
    if (raw === null || raw === undefined) {
      return undefined;
    }
    return raw;
  })
  @IsOptional()
  @IsDateString(
    {},
    { message: 'paymentDate must be a valid ISO-8601 date or datetime string' },
  )
  paymentDate?: string | null;

  @Transform(({ obj, key }) => {
    const raw = obj?.[key];
    if (raw === null || raw === undefined) {
      return undefined;
    }
    return raw;
  })
  @IsOptional()
  @IsString({ message: 'Payer name must be a string' })
  @MaxLength(150, { message: 'Payer name cannot exceed 150 characters' })
  payerName?: string | null;

  @Transform(({ obj, key }) => {
    const raw = obj?.[key];
    if (raw === null || raw === undefined) {
      return undefined;
    }
    return raw;
  })
  @IsOptional()
  @IsString({ message: 'Payer phone must be a string' })
  @MaxLength(50, { message: 'Payer phone cannot exceed 50 characters' })
  payerPhone?: string | null;

  @Transform(({ obj, key }) => {
    const raw = obj?.[key];
    if (raw === null || raw === undefined) {
      return undefined;
    }
    return raw;
  })
  @IsOptional()
  @IsString({ message: 'Notes must be a string' })
  @MaxLength(2000, { message: 'Notes cannot exceed 2000 characters' })
  notes?: string | null;
}
