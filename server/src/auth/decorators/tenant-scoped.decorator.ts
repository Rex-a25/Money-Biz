import { SetMetadata } from '@nestjs/common';

export const TENANT_SCOPED_KEY = 'tenant_scoped';

export interface TenantScopedOptions {
  /**
   * If true, platform administrators can access this tenant-scoped endpoint
   * in support mode by providing the explicit `x-platform-support-reason` header.
   * All such access is automatically logged to AuditLog.
   * Default: false.
   */
  allowPlatformSupport?: boolean;
}

export const TenantScoped = (options: TenantScopedOptions = {}) =>
  SetMetadata(TENANT_SCOPED_KEY, options);
