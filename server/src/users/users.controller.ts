import {
  Controller,
  Patch,
  Get,
  Body,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { UpdateThemeDto } from './dto/update-theme.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  /**
   * Updates the authenticated user's personal theme preference (LIGHT or DARK).
   * Users can only update their own preference.
   */
  @Patch('me/theme')
  @HttpCode(HttpStatus.OK)
  async updateMyTheme(
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateThemeDto,
  ) {
    return this.usersService.updateThemePreference(userId, dto.theme);
  }

  /**
   * Retrieves the authenticated user's own profile.
   */
  @Get('me')
  @HttpCode(HttpStatus.OK)
  async getMyProfile(@CurrentUser('id') userId: string) {
    return this.usersService.findById(userId);
  }
}
