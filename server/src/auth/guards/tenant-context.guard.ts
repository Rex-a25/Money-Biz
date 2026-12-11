import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
  BadRequestException,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SchoolStatus, MembershipStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogService } from '../../audit/audit-log.service';
import {
  TENANT_SCOPED_KEY,
  TenantScopedOptions,
} from '../decorators/tenant-scoped.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@Injectable()
export class TenantContextGuard implements CanActivate {
  private readonly logger = new Logger(TenantContextGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    private readonly auditLogService: AuditLogService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const tenantOptions = this.reflector.getAllAndOverride<TenantScopedOptions>(
      TENANT_SCOPED_KEY,
      [context.getHandler(), context.getClass()],
    );

    const request = context.switchToHttp().getRequest();

    // 1. Verify user is authenticated
    const user = request.user;
    if (!user || !user.id) {
      throw new UnauthorizedException('Authentication required');
    }

    // 2. Verify user account is active
    if (!user.isActive) {
      throw new UnauthorizedException('User account is disabled');
    }

    // 3. Resolve school ID from route parameters or headers
    const rawSchoolId =
      request.params?.schoolId ||
      (request.params?.id && UUID_REGEX.test(request.params.id)
        ? request.params.id
        : undefined) ||
      request.headers['x-school-id'];

    if (!rawSchoolId || typeof rawSchoolId !== 'string') {
      // If endpoint is not tenant-scoped and no school ID was passed, allow downstream
      if (!tenantOptions) {
        return true;
      }
      throw new BadRequestException(
        'School context required. Please provide a valid school ID via route parameter or x-school-id header.',
      );
    }

    const schoolId = rawSchoolId.trim();
    if (!UUID_REGEX.test(schoolId)) {
      throw new BadRequestException('Invalid School ID format. Must be a valid UUID.');
    }

    // 4. Verify target school exists
    const school = await this.prisma.school.findUnique({
      where: { id: schoolId },
    });

    if (!school) {
      throw new NotFoundException('Target school not found');
    }

    // 5. Verify school operational status
    if (school.status === SchoolStatus.SUSPENDED) {
      throw new ForbiddenException(
        'School account is suspended. Contact system administration.',
      );
    }

    if (school.status === SchoolStatus.INACTIVE) {
      throw new ForbiddenException(
        'School account is inactive.',
      );
    }

    // 6. Handle Platform Administrator Access Boundaries
    // Platform admins cannot silently bypass tenant checks unless:
    // a) allowPlatformSupport is explicitly permitted by @TenantScoped, AND
    // b) explicit support reason is supplied in x-platform-support-reason header.
    if (user.isPlatformAdmin) {
      const supportReason = request.headers['x-platform-support-reason'];
      if (tenantOptions?.allowPlatformSupport && supportReason) {
        const reason = String(supportReason).trim();
        if (reason.length < 5) {
          throw new BadRequestException(
            'Platform support reason must be at least 5 characters long.',
          );
        }

        // Mandatory immutable audit log for cross-tenant support access
        await this.auditLogService.logSupportAccess({
          schoolId: school.id,
          actorUserId: user.id,
          reason,
          ipAddress: request.ip,
          userAgent: request.headers['user-agent'],
        });

        request.school = school;
        request.membership = null;
        request.isPlatformSupport = true;

        // Remove redundant or forged schoolId from body; school scope is derived from verified context
        if (request.body && typeof request.body === 'object' && 'schoolId' in request.body) {
          if (request.body.schoolId && request.body.schoolId !== school.id) {
            throw new BadRequestException(
              'Cross-tenant payload tampering detected: schoolId in payload does not match verified school context',
            );
          }
          delete request.body.schoolId;
        }

        return true;
      }
      // If no valid support authorization, platform admin falls through to normal membership check
    }

    // 7. Verify user has a membership in that school
    const membership = await this.prisma.schoolMembership.findUnique({
      where: {
        userId_schoolId: {
          userId: user.id,
          schoolId: school.id,
        },
      },
    });

    if (!membership) {
      throw new ForbiddenException(
        'Access denied: You do not hold an active membership in this school.',
      );
    }

    // 8. Verify membership status
    if (membership.status === MembershipStatus.SUSPENDED) {
      throw new ForbiddenException(
        'Access denied: Your membership in this school has been suspended.',
      );
    }

    if (membership.status === MembershipStatus.DEACTIVATED) {
      throw new ForbiddenException(
        'Access denied: Your membership in this school is deactivated.',
      );
    }

    if (membership.status === MembershipStatus.INVITED) {
      throw new ForbiddenException(
        'Access denied: Your invitation to this school is pending acceptance.',
      );
    }

    if (membership.status !== MembershipStatus.ACTIVE) {
      throw new ForbiddenException(
        'Access denied: Active school membership is required.',
      );
    }

    // 9. Attach verified tenant context to request for downstream handlers
    request.school = school;
    request.membership = membership;
    request.isPlatformSupport = false;

    // 10. Enforce payload isolation: remove redundant or forged schoolId from body
    // Never trust client-supplied schoolId; school scope is derived strictly from verified tenant context.
    if (request.body && typeof request.body === 'object' && 'schoolId' in request.body) {
      if (request.body.schoolId && request.body.schoolId !== school.id) {
        throw new BadRequestException(
          'Cross-tenant payload tampering detected: schoolId in payload does not match verified school context',
        );
      }
      delete request.body.schoolId;
    }

    return true;
  }
}
