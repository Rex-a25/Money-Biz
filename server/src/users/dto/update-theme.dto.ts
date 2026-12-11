import { IsEnum } from 'class-validator';
import { ThemePreference } from '@prisma/client';

export class UpdateThemeDto {
  @IsEnum(ThemePreference, {
    message: 'theme must be either LIGHT or DARK',
  })
  theme!: ThemePreference;
}
