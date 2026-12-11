import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SchoolRole } from '@prisma/client';
import {
  Permission,
  ROLE_PERMISSIONS,
} from '../constants/permissions.constant';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const requiredPermissions = this.reflector.getAllAndOverride<Permission[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    // If no permissions are specified on route, pass through
    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const membership = request.membership;

    if (!membership || !membership.role) {
      if (request.isPlatformSupport) {
        throw new ForbiddenException(
          'Platform support access does not grant tenant-level permissions.',
        );
      }
      throw new ForbiddenException(
        'Access denied: Active school membership context is required for permission verification.',
      );
    }

    const role = membership.role as SchoolRole;
    const grantedPermissions = ROLE_PERMISSIONS[role] || [];
    const missingPermissions = requiredPermissions.filter(
      (perm) => !grantedPermissions.includes(perm),
    );

    if (missingPermissions.length > 0) {
      throw new ForbiddenException(
        `Access denied: Missing required permission(s): [${missingPermissions.join(', ')}]`,
      );
    }

    return true;
  }
}
