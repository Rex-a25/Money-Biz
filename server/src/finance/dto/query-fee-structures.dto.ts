import { IsOptional, IsUUID } from 'class-validator';

export class QueryFeeStructuresDto {
  @IsOptional()
  @IsUUID('4')
  classId?: string;

  @IsOptional()
  @IsUUID('4')
  termId?: string;
}
