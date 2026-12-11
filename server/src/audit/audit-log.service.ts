import { Injectable, Logger, InternalServerErrorException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface AuditLogParams {
  schoolId?: string | null;
  actorUserId?: string | null;
  actorMembershipId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, any> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface AuditLogOptions {
  /**
   * If true, failures to persist the audit log record will NOT be swallowed.
   * Instead, an InternalServerErrorException will be thrown to fail closed
   * (e.g. for privileged platform support access).
   */
  mandatory?: boolean;
  /**
   * Optional active Prisma transaction client. If provided, the audit log
   * is written within this transaction and any error will trigger a rollback.
   */
  tx?: Prisma.TransactionClient;
}

const REDACTED_KEYS = new Set([
  'password',
  'passwordhash',
  'refreshtoken',
  'token',
  'secret',
  'authorization',
  'cookie',
  'accesstoken',
  'creditcard',
  'cvv',
]);

@Injectable()
export class AuditLogService {
  private readonly logger = new Logger(AuditLogService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Sanitizes metadata objects by recursively scrubbing credentials, secrets, and sensitive tokens.
   */
  sanitizeMetadata(data: any): any {
    if (data === null || data === undefined) {
      return data;
    }

    if (typeof data !== 'object') {
      return data;
    }

    if (Array.isArray(data)) {
      return data.map((item) => this.sanitizeMetadata(item));
    }

    const sanitized: Record<string, any> = {};
    for (const [key, value] of Object.entries(data)) {
      const lowerKey = key.toLowerCase();
      if (REDACTED_KEYS.has(lowerKey)) {
        sanitized[key] = '[REDACTED]';
      } else if (typeof value === 'object' && value !== null) {
        sanitized[key] = this.sanitizeMetadata(value);
      } else {
        sanitized[key] = value;
      }
    }
    return sanitized;
  }

  /**
   * Creates an immutable audit record in the database.
   * For ordinary actions, errors are logged and absorbed to prevent crashing the transaction.
   * For mandatory actions (e.g. privileged support access) or transactional actions, failure throws an exception (fails closed).
   */
  async log(
    params: AuditLogParams,
    options?: AuditLogOptions,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const client: any = tx || options?.tx || this.prisma;
    try {
      const sanitizedMeta = params.metadata
        ? this.sanitizeMetadata(params.metadata)
        : undefined;

      await client.auditLog.create({
        data: {
          schoolId: params.schoolId ?? null,
          actorUserId: params.actorUserId ?? null,
          actorMembershipId: params.actorMembershipId ?? null,
          action: params.action,
          entityType: params.entityType,
          entityId: params.entityId,
          metadata: sanitizedMeta ?? undefined,
          ipAddress: params.ipAddress ?? null,
          userAgent: params.userAgent ?? null,
        },
      });
    } catch (error: any) {
      this.logger.error(
        `Failed to record audit log for action "${params.action}" on ${params.entityType}:${params.entityId}`,
        error?.stack || error,
      );

      if (options?.mandatory) {
        throw new InternalServerErrorException(
          `Mandatory audit log persistence failed for ${params.action}. Operation aborted.`,
        );
      }

      if (tx || options?.tx) {
        throw new InternalServerErrorException(
          `Transactional audit log persistence failed for ${params.action}. Operation aborted.`,
        );
      }
    }
  }

  /**
   * Records platform-level administrative actions (cross-tenant or global settings).
   */
  async logPlatformAction(params: {
    actorUserId: string;
    action: string;
    entityType: string;
    entityId: string;
    metadata?: Record<string, any>;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<void> {
    await this.log({
      schoolId: null,
      actorUserId: params.actorUserId,
      actorMembershipId: null,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId,
      metadata: params.metadata,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });
  }

  /**
   * Records audited platform support access into a school tenant.
   * Privileged support access is MANDATORY and fails closed if database persistence fails.
   */
  async logSupportAccess(params: {
    schoolId: string;
    actorUserId: string;
    reason: string;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<void> {
    await this.log(
      {
        schoolId: params.schoolId,
        actorUserId: params.actorUserId,
        actorMembershipId: null,
        action: 'PLATFORM_SUPPORT_ACCESS',
        entityType: 'School',
        entityId: params.schoolId,
        metadata: {
          reason: params.reason,
          timestamp: new Date().toISOString(),
        },
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      },
      { mandatory: true },
    );
  }

  /**
   * Records school membership modifications (e.g. role changes, suspensions, deactivations).
   */
  async logMembershipChange(params: {
    schoolId: string;
    actorUserId: string;
    actorMembershipId: string;
    targetMembershipId: string;
    action: string;
    metadata?: Record<string, any>;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<void> {
    await this.log({
      schoolId: params.schoolId,
      actorUserId: params.actorUserId,
      actorMembershipId: params.actorMembershipId,
      action: params.action,
      entityType: 'SchoolMembership',
      entityId: params.targetMembershipId,
      metadata: params.metadata,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });
  }

  /**
   * Records staff invitation creation or revocation.
   */
  async logStaffInvitation(params: {
    schoolId: string;
    actorUserId: string;
    actorMembershipId: string;
    invitedEmail: string;
    role: string;
    membershipId: string;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<void> {
    await this.log({
      schoolId: params.schoolId,
      actorUserId: params.actorUserId,
      actorMembershipId: params.actorMembershipId,
      action: 'STAFF_INVITED',
      entityType: 'SchoolMembership',
      entityId: params.membershipId,
      metadata: {
        invitedEmail: params.invitedEmail,
        role: params.role,
      },
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });
  }
}
