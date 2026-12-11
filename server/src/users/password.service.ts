import { Injectable, BadRequestException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';

export const MIN_PASSWORD_CODE_POINTS = 12;
export const MAX_PASSWORD_BYTES = 72;

@Injectable()
export class PasswordService {
  readonly saltRounds = 12;
  readonly minCodePoints = MIN_PASSWORD_CODE_POINTS;
  readonly maxBytes = MAX_PASSWORD_BYTES;

  /**
   * Validates password against the approved policy:
   * - Minimum 12 Unicode code points (evaluated via Array.from(password).length).
   * - Maximum 72 UTF-8 bytes (evaluated via Buffer.byteLength(password, 'utf8')).
   * Throws BadRequestException if policy is violated. Never silently truncates passwords.
   */
  validatePassword(password: string): void {
    if (typeof password !== 'string') {
      throw new BadRequestException('Password must be a string');
    }

    const codePoints = Array.from(password).length;
    if (codePoints < this.minCodePoints) {
      throw new BadRequestException(
        `Password must be at least ${this.minCodePoints} Unicode code points long (received ${codePoints})`,
      );
    }

    const byteLength = Buffer.byteLength(password, 'utf8');
    if (byteLength > this.maxBytes) {
      throw new BadRequestException(
        `Password must not exceed ${this.maxBytes} UTF-8 bytes (received ${byteLength} bytes)`,
      );
    }
  }

  /**
   * Hashes a password using bcrypt with 12 salt rounds after verifying password policy.
   * Rejects passwords exceeding policy before invoking bcrypt.
   */
  async hashPassword(password: string): Promise<string> {
    this.validatePassword(password);
    return bcrypt.hash(password, this.saltRounds);
  }

  /**
   * Compares a plaintext password against a bcrypt hash.
   */
  async comparePassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }
}
