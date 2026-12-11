import { IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CalculateResultsDto {
  @IsUUID('4')
  @IsNotEmpty()
  classId!: string;

  @IsUUID('4')
  @IsNotEmpty()
  subjectId!: string;

  @IsUUID('4')
  @IsNotEmpty()
  sessionId!: string;

  @IsOptional()
  @IsUUID('4')
  termId?: string;
}

export class GenerateReportCardsDto {
  @IsUUID('4')
  @IsNotEmpty()
  classId!: string;

  @IsUUID('4')
  @IsNotEmpty()
  sessionId!: string;

  @IsUUID('4')
  @IsNotEmpty()
  termId!: string;
}

export class PublishReportCardsDto {
  @IsOptional()
  @IsUUID('4')
  classId?: string;

  @IsOptional()
  @IsUUID('4', { each: true })
  reportCardIds?: string[];
}

export class UpdateReportCardRemarksDto {
  @IsOptional()
  teacherRemarks?: string;

  @IsOptional()
  principalRemarks?: string;
}

export class RecallReportCardDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(5)
  @MaxLength(500)
  reason!: string;
}

export class LinkClassSubjectSchemeDto {
  @IsUUID('4')
  @IsNotEmpty()
  classId!: string;

  @IsUUID('4')
  @IsNotEmpty()
  subjectId!: string;

  @IsUUID('4')
  @IsNotEmpty()
  sessionId!: string;

  @IsUUID('4')
  @IsNotEmpty()
  schemeId!: string;
}
