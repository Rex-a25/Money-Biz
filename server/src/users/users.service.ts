import {
  Injectable,
  NotFoundException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { User, ThemePreference } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PasswordService } from './password.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserProfileDto } from './dto/update-user-profile.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { SafeUser, toSafeUser } from './entities/safe-user.entity';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
  ) {}

  /**
   * Normalizes an email address by trimming whitespace and converting to lowercase.
   */
  normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  /**
   * Asserts that a user account is active, throwing UnauthorizedException if disabled.
   */
  checkUserIsActive(user: { isActive: boolean }): boolean {
    if (!user.isActive) {
      throw new UnauthorizedException('Account is disabled');
    }
    return true;
  }

  /**
   * Safely retrieves a user by ID without revealing passwordHash.
   */
  async findById(id: string): Promise<SafeUser | null> {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });
    return user ? toSafeUser(user) : null;
  }

  /**
   * Safely retrieves a user by email case-insensitively without revealing passwordHash.
   */
  async findByEmail(email: string): Promise<SafeUser | null> {
    const normalizedEmail = this.normalizeEmail(email);
    const user = await this.prisma.user.findFirst({
      where: {
        email: {
          equals: normalizedEmail,
          mode: 'insensitive',
        },
      },
    });
    return user ? toSafeUser(user) : null;
  }

  /**
   * Internal auth method: retrieves raw User including passwordHash for credential validation.
   * Performs a case-insensitive search so existing or legacy records match regardless of case.
   * Strictly intended for authentication services (Phase 3).
   */
  async findAuthUserByEmail(email: string): Promise<User | null> {
    const normalizedEmail = this.normalizeEmail(email);
    return this.prisma.user.findFirst({
      where: {
        email: {
          equals: normalizedEmail,
          mode: 'insensitive',
        },
      },
    });
  }

  /**
   * Safely creates a new user:
   * - Normalizes email
   * - Enforces uniqueness (case-insensitive check)
   * - Hashes password using bcrypt with 12 salt rounds after verifying policy (12 code points, <= 72 bytes)
   * - Strictly sets isPlatformAdmin: false (preventing privilege escalation)
   * - Handles concurrent race conditions catching Prisma P2002
   * - Returns SafeUser (stripping passwordHash)
   */
  async create(createUserDto: CreateUserDto): Promise<SafeUser> {
    const normalizedEmail = this.normalizeEmail(createUserDto.email);

    const existingUser = await this.prisma.user.findFirst({
      where: {
        email: {
          equals: normalizedEmail,
          mode: 'insensitive',
        },
      },
    });

    if (existingUser) {
      throw new ConflictException(
        'A user with this email address already exists',
      );
    }

    const passwordHash = await this.passwordService.hashPassword(
      createUserDto.password,
    );

    try {
      const createdUser = await this.prisma.user.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          fullName: createUserDto.fullName,
          phone: createUserDto.phone ?? null,
          avatarUrl: createUserDto.avatarUrl ?? null,
          isActive: true,
          isPlatformAdmin: false,
        },
      });

      return toSafeUser(createdUser);
    } catch (error: any) {
      if (error?.code === 'P2002') {
        throw new ConflictException(
          'A user with this email address already exists',
        );
      }
      throw error;
    }
  }

  /**
   * Updates only permitted profile fields (fullName, phone, avatarUrl).
   * Strictly disallows updating email, passwordHash, isPlatformAdmin, or id.
   */
  async updateProfile(
    id: string,
    updateProfileDto: UpdateUserProfileDto,
  ): Promise<SafeUser> {
    const existingUser = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!existingUser) {
      throw new NotFoundException('User not found');
    }

    this.checkUserIsActive(existingUser);

    // Defense-in-depth: whitelist only allowed fields
    const dataToUpdate: {
      fullName?: string;
      phone?: string | null;
      avatarUrl?: string | null;
    } = {};

    if (updateProfileDto.fullName !== undefined) {
      dataToUpdate.fullName = updateProfileDto.fullName;
    }
    if (updateProfileDto.phone !== undefined) {
      dataToUpdate.phone = updateProfileDto.phone;
    }
    if (updateProfileDto.avatarUrl !== undefined) {
      dataToUpdate.avatarUrl = updateProfileDto.avatarUrl;
    }

    const updatedUser = await this.prisma.user.update({
      where: { id },
      data: dataToUpdate,
    });

    return toSafeUser(updatedUser);
  }

  /**
   * Updates the user's global UI theme preference (LIGHT or DARK).
   */
  async updateThemePreference(
    userId: string,
    theme: ThemePreference,
  ): Promise<SafeUser> {
    const existingUser = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!existingUser) {
      throw new NotFoundException('User not found');
    }

    this.checkUserIsActive(existingUser);

    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      data: {
        themePreference: theme,
      },
    });

    return toSafeUser(updatedUser);
  }

  /**
   * Dedicated password update:
   * - Verifies existing user exists and is active
   * - Validates current password against stored hash
   * - Hashes new password with 12 salt rounds (enforcing 12 code points, <= 72 bytes)
   * - Atomically updates passwordHash and invalidates all existing sessions
   */
  async updatePassword(
    id: string,
    changePasswordDto: ChangePasswordDto,
  ): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    this.checkUserIsActive(user);

    const isCurrentPasswordValid = await this.passwordService.comparePassword(
      changePasswordDto.currentPassword,
      user.passwordHash,
    );

    if (!isCurrentPasswordValid) {
      throw new UnauthorizedException('Invalid current password');
    }

    const newPasswordHash = await this.passwordService.hashPassword(
      changePasswordDto.newPassword,
    );

    // Transactionally update password and revoke all existing sessions
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id },
        data: {
          passwordHash: newPasswordHash,
        },
      }),
      this.prisma.session.updateMany({
        where: {
          userId: id,
          isRevoked: false,
        },
        data: {
          isRevoked: true,
          revokedAt: new Date(),
        },
      }),
    ]);
  }

  /**
   * Updates account active status (disabling or reactivating accounts).
   * When deactivating an account, all active sessions are transactionally revoked.
   */
  async setActiveStatus(id: string, isActive: boolean): Promise<SafeUser> {
    const user = await this.prisma.user.findUnique({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (!isActive) {
      // Transactionally disable user and revoke all active sessions
      const [updatedUser] = await this.prisma.$transaction([
        this.prisma.user.update({
          where: { id },
          data: { isActive: false },
        }),
        this.prisma.session.updateMany({
          where: {
            userId: id,
            isRevoked: false,
          },
          data: {
            isRevoked: true,
            revokedAt: new Date(),
          },
        }),
      ]);

      return toSafeUser(updatedUser);
    }

    const updatedUser = await this.prisma.user.update({
      where: { id },
      data: { isActive: true },
    });

    return toSafeUser(updatedUser);
  }
}
