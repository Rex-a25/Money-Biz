import {
  IsArray,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { InvoiceStatus } from '@prisma/client';

export class CustomInvoiceItemInputDto {
  @IsNotEmpty({ message: 'Item title is required' })
  @IsString({ message: 'Item title must be a string' })
  @MaxLength(150, { message: 'Item title cannot exceed 150 characters' })
  title!: string;

  @IsOptional()
  @IsUUID('4', { message: 'Category ID must be a valid UUID' })
  categoryId?: string;

  @IsNotEmpty({ message: 'Amount is required' })
  @IsNumber({}, { message: 'Amount must be a number' })
  @Min(0.01, { message: 'Amount must be strictly positive (greater than 0)' })
  amount!: number;
}

export class CreateInvoiceDto {
  @IsNotEmpty({ message: 'Student ID is required' })
  @IsUUID('4', { message: 'Student ID must be a valid UUID' })
  studentId!: string;

  @IsNotEmpty({ message: 'Term ID is required' })
  @IsUUID('4', { message: 'Term ID must be a valid UUID' })
  termId!: string;

  @IsOptional()
  @IsUUID('4', { message: 'Fee structure ID must be a valid UUID' })
  feeStructureId?: string;

  @IsOptional()
  @IsArray({ message: 'Custom items must be an array' })
  @ValidateNested({ each: true })
  @Type(() => CustomInvoiceItemInputDto)
  customItems?: CustomInvoiceItemInputDto[];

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
