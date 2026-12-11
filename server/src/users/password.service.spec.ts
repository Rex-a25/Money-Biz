import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { PasswordService } from './password.service';
import * as bcrypt from 'bcrypt';

describe('PasswordService', () => {
  let service: PasswordService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PasswordService],
    }).compile();

    service = module.get<PasswordService>(PasswordService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should configure 12 salt rounds, 12 min code points, and 72 max bytes', () => {
    expect(service.saltRounds).toBe(12);
    expect(service.minCodePoints).toBe(12);
    expect(service.maxBytes).toBe(72);
  });

  describe('validatePassword', () => {
    it('should throw BadRequestException if password is not a string', () => {
      expect(() => service.validatePassword(123456789012 as any)).toThrow(
        BadRequestException,
      );
    });

    it('should reject 11 ASCII characters', () => {
      const password11 = '12345678901';
      expect(Array.from(password11).length).toBe(11);
      expect(() => service.validatePassword(password11)).toThrow(
        /at least 12 Unicode code points/,
      );
    });

    it('should accept 12 ASCII characters', () => {
      const password12 = '123456789012';
      expect(Array.from(password12).length).toBe(12);
      expect(Buffer.byteLength(password12, 'utf8')).toBe(12);
      expect(() => service.validatePassword(password12)).not.toThrow();
    });

    it('should reject 11 emoji (even though string.length is 22 UTF-16 code units)', () => {
      const emoji11 = '😀'.repeat(11);
      expect(emoji11.length).toBe(22); // UTF-16 units
      expect(Array.from(emoji11).length).toBe(11); // Unicode code points
      expect(() => service.validatePassword(emoji11)).toThrow(
        /at least 12 Unicode code points/,
      );
    });

    it('should accept 12 emoji (48 UTF-8 bytes <= 72 bytes)', () => {
      const emoji12 = '😀'.repeat(12);
      expect(Array.from(emoji12).length).toBe(12); // Unicode code points
      expect(Buffer.byteLength(emoji12, 'utf8')).toBe(48); // 12 * 4 bytes
      expect(() => service.validatePassword(emoji12)).not.toThrow();
    });

    it('should accept 12 mixed Unicode code points within 72 UTF-8 bytes', () => {
      // 12 mixed code points: ASCII, umlaut, CJK, emoji, symbol
      const mixed = 'A1b2é3ü4中5🔑6';
      expect(Array.from(mixed).length).toBe(12);
      const bytes = Buffer.byteLength(mixed, 'utf8');
      expect(bytes).toBeLessThanOrEqual(72);
      expect(() => service.validatePassword(mixed)).not.toThrow();
    });

    it('should accept ASCII passwords up to 72 characters (72 bytes)', () => {
      const password72 = 'a'.repeat(72);
      expect(Array.from(password72).length).toBe(72);
      expect(Buffer.byteLength(password72, 'utf8')).toBe(72);
      expect(() => service.validatePassword(password72)).not.toThrow();
    });

    it('should reject any password exceeding 72 UTF-8 bytes', () => {
      const password73 = 'a'.repeat(73);
      expect(Buffer.byteLength(password73, 'utf8')).toBe(73);
      expect(() => service.validatePassword(password73)).toThrow(
        /not exceed 72 UTF-8 bytes/,
      );

      // 19 emojis = 19 * 4 = 76 UTF-8 bytes
      const emoji19 = '🔑'.repeat(19);
      expect(Buffer.byteLength(emoji19, 'utf8')).toBe(76);
      expect(() => service.validatePassword(emoji19)).toThrow(
        /not exceed 72 UTF-8 bytes/,
      );
    });
  });

  describe('hashPassword', () => {
    it('should hash a valid password with cost factor 12', async () => {
      const plaintext = 'CorrectHorseBatteryStaple12!';
      const hash = await service.hashPassword(plaintext);

      expect(hash).toBeDefined();
      expect(hash).not.toEqual(plaintext);
      expect(hash).toMatch(/^\$2[ab]\$12\$/);

      const isValid = await bcrypt.compare(plaintext, hash);
      expect(isValid).toBe(true);
    });

    it('should confirm rejection happens via validatePassword before bcrypt hashing (no silent truncation)', async () => {
      const validateSpy = jest.spyOn(service, 'validatePassword');
      const oversizedPassword = 'x'.repeat(73);

      await expect(service.hashPassword(oversizedPassword)).rejects.toThrow(
        BadRequestException,
      );
      expect(validateSpy).toHaveBeenCalledWith(oversizedPassword);

      const shortPassword = 'Short123!';
      await expect(service.hashPassword(shortPassword)).rejects.toThrow(
        BadRequestException,
      );
      expect(validateSpy).toHaveBeenCalledWith(shortPassword);

      validateSpy.mockRestore();
    });

    it('should generate distinct hashes for identical plaintexts (unique salts)', async () => {
      const plaintext = 'CorrectHorseBatteryStaple12!';
      const hash1 = await service.hashPassword(plaintext);
      const hash2 = await service.hashPassword(plaintext);

      expect(hash1).not.toEqual(hash2);
    });
  });

  describe('comparePassword', () => {
    it('should return true for a matching plaintext password', async () => {
      const plaintext = 'ValidP@ssword123';
      const hash = await bcrypt.hash(plaintext, 10);

      const isMatch = await service.comparePassword(plaintext, hash);
      expect(isMatch).toBe(true);
    });

    it('should return false for a non-matching plaintext password', async () => {
      const plaintext = 'ValidP@ssword123';
      const hash = await bcrypt.hash(plaintext, 10);

      const isMatch = await service.comparePassword('WrongPassword123', hash);
      expect(isMatch).toBe(false);
    });
  });
});
