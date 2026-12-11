import { IsString, MinLength } from 'class-validator';

export class AcceptInvitationDto {
  @IsString()
  @MinLength(10, { message: 'A valid invitation token is required' })
  token!: string;
}
