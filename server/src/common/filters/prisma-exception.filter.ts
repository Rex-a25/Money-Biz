import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response, Request } from 'express';

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    // Log the internal error details server-side for diagnostics
    this.logger.error(
      `Prisma Exception [${exception.code}] on ${request.method} ${request.url}: ${exception.message}`,
      exception.stack,
    );

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'An unexpected database error occurred.';
    let errorType = 'Internal Server Error';

    switch (exception.code) {
      case 'P2002': {
        status = HttpStatus.CONFLICT;
        errorType = 'Conflict';
        const target =
          (exception.meta?.target as string[] | string) || 'unique field';
        const fieldName = Array.isArray(target) ? target.join(', ') : target;
        message = `A record with this ${fieldName} already exists.`;
        break;
      }
      case 'P2025': {
        status = HttpStatus.NOT_FOUND;
        errorType = 'Not Found';
        message =
          (exception.meta?.cause as string) ||
          'The requested record was not found.';
        break;
      }
      case 'P2003': {
        status = HttpStatus.BAD_REQUEST;
        errorType = 'Bad Request';
        message = 'Invalid reference: a related record was not found.';
        break;
      }
      case 'P2014': {
        status = HttpStatus.BAD_REQUEST;
        errorType = 'Bad Request';
        message =
          'The change would violate a required relationship constraint.';
        break;
      }
      default:
        status = HttpStatus.INTERNAL_SERVER_ERROR;
        errorType = 'Database Error';
        message = 'A database error occurred while processing the request.';
        break;
    }

    // Secure response: Sanitized, no raw SQL, no credentials, no internal stack traces
    response.status(status).json({
      statusCode: status,
      error: errorType,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
