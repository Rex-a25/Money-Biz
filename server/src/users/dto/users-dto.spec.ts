import { describe, it, expect } from '@jest/globals';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateUserDto } from './create-user.dto';
import { UpdateUserProfileDto } from './update-user-profile.dto';
import { ChangePasswordDto } from './change-password.dto';

describe('Users DTOs Validation', () => {
  describe('CreateUserDto', () => {
    it('should validate a correct payload with valid password policy and transform email', async () => {
      const plain = {
        email: '  JohN.Doe@ExAmPle.COM  ',
        password: 'ValidPassword123!',
        fullName: 'John Doe',
        phone: '+2348012345678',
        avatarUrl: 'https://example.com/avatar.png',
      };

      const dto = plainToInstance(CreateUserDto, plain);
      const errors = await validate(dto);

      expect(errors.length).toBe(0);
      expect(dto.email).toBe('john.doe@example.com');
    });

    it('should fail on invalid email', async () => {
      const plain = {
        email: 'not-an-email',
        password: 'ValidPassword123!',
        fullName: 'John Doe',
      };

      const dto = plainToInstance(CreateUserDto, plain);
      const errors = await validate(dto);

      expect(errors.length).toBeGreaterThan(0);
      expect(errors.some((e) => e.property === 'email')).toBe(true);
    });

    it('should reject 11 ASCII characters in password', async () => {
      const plain = {
        email: 'john@example.com',
        password: '12345678901', // 11 chars
        fullName: 'John Doe',
      };

      const dto = plainToInstance(CreateUserDto, plain);
      const errors = await validate(dto);

      expect(errors.length).toBeGreaterThan(0);
      const passwordError = errors.find((e) => e.property === 'password');
      expect(passwordError).toBeDefined();
      expect(passwordError?.constraints?.isMinCodePoints).toBeDefined();
    });

    it('should accept 12 ASCII characters in password', async () => {
      const plain = {
        email: 'john@example.com',
        password: '123456789012',
        fullName: 'John Doe',
      };

      const dto = plainToInstance(CreateUserDto, plain);
      const errors = await validate(dto);

      expect(errors.length).toBe(0);
    });

    it('should reject 11 emoji (even though string.length is 22 UTF-16 units)', async () => {
      const plain = {
        email: 'john@example.com',
        password: '😀'.repeat(11), // 11 code points, 22 utf-16 length
        fullName: 'John Doe',
      };

      const dto = plainToInstance(CreateUserDto, plain);
      const errors = await validate(dto);

      expect(errors.length).toBeGreaterThan(0);
      const passwordError = errors.find((e) => e.property === 'password');
      expect(passwordError).toBeDefined();
      expect(passwordError?.constraints?.isMinCodePoints).toBeDefined();
    });

    it('should accept 12 emoji in password (48 UTF-8 bytes <= 72 bytes)', async () => {
      const plain = {
        email: 'john@example.com',
        password: '😀'.repeat(12), // 12 code points, 48 bytes
        fullName: 'John Doe',
      };

      const dto = plainToInstance(CreateUserDto, plain);
      const errors = await validate(dto);

      expect(errors.length).toBe(0);
    });

    it('should accept 12 mixed Unicode code points within 72 UTF-8 bytes', async () => {
      const plain = {
        email: 'john@example.com',
        password: 'A1b2é3ü4中5🔑6', // 12 code points, 19 bytes
        fullName: 'John Doe',
      };

      const dto = plainToInstance(CreateUserDto, plain);
      const errors = await validate(dto);

      expect(errors.length).toBe(0);
    });

    it('should fail on ASCII password exceeding 72 bytes (73 chars)', async () => {
      const plain = {
        email: 'john@example.com',
        password: 'x'.repeat(73),
        fullName: 'John Doe',
      };

      const dto = plainToInstance(CreateUserDto, plain);
      const errors = await validate(dto);

      expect(errors.length).toBeGreaterThan(0);
      const passwordError = errors.find((e) => e.property === 'password');
      expect(passwordError).toBeDefined();
      expect(passwordError?.constraints?.isMaxUtf8Bytes).toBeDefined();
    });

    it('should fail on multibyte password exceeding 72 bytes despite code points < 72', async () => {
      // 19 emojis = 19 code points, but 19 * 4 = 76 UTF-8 bytes
      const plain = {
        email: 'john@example.com',
        password: '🔑'.repeat(19),
        fullName: 'John Doe',
      };

      const dto = plainToInstance(CreateUserDto, plain);
      const errors = await validate(dto);

      expect(errors.length).toBeGreaterThan(0);
      const passwordError = errors.find((e) => e.property === 'password');
      expect(passwordError).toBeDefined();
      expect(passwordError?.constraints?.isMaxUtf8Bytes).toBeDefined();
    });

    it('should fail on missing fullName', async () => {
      const plain = {
        email: 'john@example.com',
        password: 'ValidPassword123!',
      };

      const dto = plainToInstance(CreateUserDto, plain);
      const errors = await validate(dto);

      expect(errors.length).toBeGreaterThan(0);
      expect(errors.some((e) => e.property === 'fullName')).toBe(true);
    });
  });

  describe('UpdateUserProfileDto', () => {
    it('should validate valid profile update fields', async () => {
      const plain = {
        fullName: 'Jane Doe',
        phone: '+2348000000000',
        avatarUrl: 'https://example.com/new.png',
      };

      const dto = plainToInstance(UpdateUserProfileDto, plain);
      const errors = await validate(dto);

      expect(errors.length).toBe(0);
    });

    it('should fail if fullName is fewer than 2 characters', async () => {
      const plain = {
        fullName: 'A',
      };

      const dto = plainToInstance(UpdateUserProfileDto, plain);
      const errors = await validate(dto);

      expect(errors.length).toBeGreaterThan(0);
      expect(errors.some((e) => e.property === 'fullName')).toBe(true);
    });
  });

  describe('ChangePasswordDto', () => {
    it('should validate a valid change password payload meeting policy', async () => {
      const plain = {
        currentPassword: 'OldPassword123!',
        newPassword: 'NewValidPassword123!',
      };

      const dto = plainToInstance(ChangePasswordDto, plain);
      const errors = await validate(dto);

      expect(errors.length).toBe(0);
    });

    it('should fail if currentPassword is missing or empty', async () => {
      const plain = {
        currentPassword: '',
        newPassword: 'NewValidPassword123!',
      };

      const dto = plainToInstance(ChangePasswordDto, plain);
      const errors = await validate(dto);

      expect(errors.length).toBeGreaterThan(0);
      expect(errors.some((e) => e.property === 'currentPassword')).toBe(true);
    });

    it('should reject 11 emoji in newPassword', async () => {
      const plain = {
        currentPassword: 'OldPassword123!',
        newPassword: '😀'.repeat(11), // 11 code points
      };

      const dto = plainToInstance(ChangePasswordDto, plain);
      const errors = await validate(dto);

      expect(errors.length).toBeGreaterThan(0);
      const passwordError = errors.find((e) => e.property === 'newPassword');
      expect(passwordError).toBeDefined();
      expect(passwordError?.constraints?.isMinCodePoints).toBeDefined();
    });

    it('should accept 12 emoji in newPassword', async () => {
      const plain = {
        currentPassword: 'OldPassword123!',
        newPassword: '😀'.repeat(12), // 12 code points, 48 bytes
      };

      const dto = plainToInstance(ChangePasswordDto, plain);
      const errors = await validate(dto);

      expect(errors.length).toBe(0);
    });

    it('should fail if newPassword exceeds 72 UTF-8 bytes', async () => {
      const plain = {
        currentPassword: 'OldPassword123!',
        newPassword: 'z'.repeat(73),
      };

      const dto = plainToInstance(ChangePasswordDto, plain);
      const errors = await validate(dto);

      expect(errors.length).toBeGreaterThan(0);
      const passwordError = errors.find((e) => e.property === 'newPassword');
      expect(passwordError).toBeDefined();
      expect(passwordError?.constraints?.isMaxUtf8Bytes).toBeDefined();
    });
  });
});
