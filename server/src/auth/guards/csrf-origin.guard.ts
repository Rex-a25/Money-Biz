import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';

@Injectable()
export class CsrfOriginGuard implements CanActivate {
  private readonly allowedOrigins: string[];

  constructor(private readonly configService: ConfigService) {
    const frontendUrl =
      this.configService.get<string>('FRONTEND_URL') || 'http://localhost:5173';
    this.allowedOrigins = frontendUrl
      .split(',')
      .map((url) => url.trim().replace(/\/$/, ''));
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const method = request.method.toUpperCase();

    // Only inspect state-changing requests
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      return true;
    }

    const origin = request.headers['origin'] as string | undefined;
    const referer = request.headers['referer'] as string | undefined;

    // Check Origin header first
    if (origin) {
      const normalizedOrigin = origin.trim().replace(/\/$/, '');
      if (this.allowedOrigins.includes(normalizedOrigin)) {
        return true;
      }
      throw new ForbiddenException(
        `Cross-site origin ${origin} is not allowed`,
      );
    }

    // Check Referer header if Origin is not supplied
    if (referer) {
      const matches = this.allowedOrigins.some((allowed) =>
        referer.startsWith(allowed),
      );
      if (matches) {
        return true;
      }
      throw new ForbiddenException(
        `Cross-site referer ${referer} is not allowed`,
      );
    }

    // Server-to-server or non-browser testing clients without Origin/Referer must include custom header
    const requestedWith = request.headers['x-requested-with'];
    const contentType = request.headers['content-type'];
    if (
      requestedWith ||
      (contentType && contentType.includes('application/json'))
    ) {
      return true;
    }

    throw new ForbiddenException(
      'Missing origin or anti-CSRF request validation header',
    );
  }
}
