import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import {
  ApiErrorCode,
  ApiErrorResponse,
} from '../contracts/api-response.interface';

interface ExceptionPayload {
  code?: ApiErrorCode;
  message?: string | string[];
  details?: string[] | Record<string, unknown>;
}

@Catch()
export class GlobalHttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalHttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let errorCode: ApiErrorCode = 'INTERNAL_ERROR';
    let message = 'Lỗi hệ thống nội bộ. Vui lòng thử lại sau.';
    let details: string[] | Record<string, unknown> | undefined;

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const rawResponse = exception.getResponse();

      if (typeof rawResponse === 'string') {
        message = rawResponse;
        errorCode = this.mapStatusToErrorCode(statusCode);
      } else if (rawResponse && typeof rawResponse === 'object') {
        const payload = rawResponse as ExceptionPayload;
        errorCode = payload.code ?? this.mapStatusToErrorCode(statusCode);

        if (Array.isArray(payload.message)) {
          message = 'Dữ liệu đầu vào không hợp lệ.';
          details = payload.message;
          errorCode = 'VALIDATION_ERROR';
        } else if (typeof payload.message === 'string') {
          message = payload.message;
        } else {
          message = exception.message || message;
        }

        if (payload.details) {
          details = payload.details;
        }
      }
    } else if (exception instanceof Error) {
      this.logger.error(
        `Unhandled exception on ${request?.method ?? 'UNKNOWN'} ${request?.url ?? ''}: ${exception.message}`,
      );
    } else {
      this.logger.error(
        `Unknown unhandled exception on ${request?.method ?? 'UNKNOWN'} ${request?.url ?? ''}`,
      );
    }

    const body: ApiErrorResponse = {
      success: false,
      error: {
        code: errorCode,
        message,
        ...(details ? { details } : {}),
      },
      serverTime: new Date().toISOString(),
    };

    response.status(statusCode).json(body);
  }

  private mapStatusToErrorCode(status: number): ApiErrorCode {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
      case HttpStatus.UNPROCESSABLE_ENTITY:
        return 'VALIDATION_ERROR';
      case HttpStatus.UNAUTHORIZED:
        return 'UNAUTHORIZED';
      case HttpStatus.FORBIDDEN:
        return 'FORBIDDEN_ROLE';
      case HttpStatus.NOT_FOUND:
        return 'RESOURCE_NOT_FOUND';
      case HttpStatus.CONFLICT:
        return 'CONFLICT_DUPLICATE';
      case HttpStatus.TOO_MANY_REQUESTS:
        return 'RATE_LIMITED';
      default:
        return 'INTERNAL_ERROR';
    }
  }
}
