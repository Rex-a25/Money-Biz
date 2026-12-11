import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { ThemePreference } from '@prisma/client';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

describe('UsersController', () => {
  let controller: UsersController;
  let usersService: {
    updateThemePreference: ReturnType<typeof jest.fn>;
    findById: ReturnType<typeof jest.fn>;
  };

  const userId = '123e4567-e89b-12d3-a456-426614174000';

  beforeEach(() => {
    usersService = {
      updateThemePreference: jest.fn<any>().mockResolvedValue({
        id: userId,
        email: 'user@school.com',
        fullName: 'Test User',
        themePreference: ThemePreference.DARK,
      }),
      findById: jest.fn<any>().mockResolvedValue({
        id: userId,
        email: 'user@school.com',
        fullName: 'Test User',
        themePreference: ThemePreference.DARK,
      }),
    };

    controller = new UsersController(usersService as unknown as UsersService);
  });

  describe('updateMyTheme', () => {
    it('should update authenticated user theme preference', async () => {
      const res = await controller.updateMyTheme(userId, {
        theme: ThemePreference.DARK,
      });

      expect(usersService.updateThemePreference).toHaveBeenCalledWith(
        userId,
        ThemePreference.DARK,
      );
      expect(res.themePreference).toBe(ThemePreference.DARK);
    });
  });

  describe('getMyProfile', () => {
    it('should return authenticated user profile including theme preference', async () => {
      const res = await controller.getMyProfile(userId);

      expect(usersService.findById).toHaveBeenCalledWith(userId);
      expect(res?.id).toBe(userId);
      expect(res?.themePreference).toBe(ThemePreference.DARK);
    });
  });
});
