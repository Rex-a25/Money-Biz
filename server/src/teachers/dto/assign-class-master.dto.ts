import { IsNotEmpty, IsUUID } from 'class-validator';

export class AssignClassMasterDto {
  @IsUUID('4', { message: 'A valid teacher membership ID is required' })
  @IsNotEmpty()
  teacherMembershipId!: string;

  @IsUUID('4', { message: 'A valid class ID is required' })
  @IsNotEmpty()
  classId!: string;

  @IsUUID('4', { message: 'A valid academic session ID is required' })
  @IsNotEmpty()
  sessionId!: string;
}
