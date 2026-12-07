import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

import { DomainError } from '../errors/domain.error';
import { ERROR_DEFINITIONS, ErrorCode } from '../errors/error-code';
import { translateValidationMessage, translateValidationMessages } from './error-translator';

@Catch()
export class DomainExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(DomainExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let code: string = ErrorCode.INTERNAL_ERROR;
    let message = 'Đã xảy ra lỗi nội bộ máy chủ.';
    let details: unknown = undefined;
    let extraFields: Record<string, unknown> = {};

    if (response.headersSent || response.writableEnded) {
      return;
    }

    if (
      exception instanceof Error &&
      (exception.message === 'Request aborted' ||
        (exception as { code?: string }).code === 'ECONNRESET')
    ) {
      this.logger.warn(`Client connection aborted: ${request.method} ${request.url}`);
      return;
    }

    if (exception instanceof DomainError) {
      const def = ERROR_DEFINITIONS[exception.code];
      statusCode = def?.status ?? HttpStatus.BAD_REQUEST;
      code = exception.code;
      message = exception.message || def?.message || 'Lỗi nghiệp vụ.';
      details = exception.details;
    } else if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const res = exception.getResponse();

      if (typeof res === 'string') {
        if (statusCode === HttpStatus.TOO_MANY_REQUESTS) {
          code = 'TOO_MANY_REQUESTS';
          message =
            res.includes('ThrottlerException') || res.includes('Too Many Requests')
              ? 'Thao tác quá nhanh, vui lòng thử lại sau ít phút.'
              : translateValidationMessage(res);
        } else {
          code = `HTTP_${statusCode}`;
          message = translateValidationMessage(res);
        }
      } else if (typeof res === 'object' && res !== null) {
        const resObj = res as Record<string, unknown>;
        const {
          statusCode: _statusCode,
          code: _code,
          message: _message,
          error: _error,
          details: _details,
          path: _path,
          timestamp: _timestamp,
          ...rest
        } = resObj;
        extraFields = rest;
        const rawMessage = resObj.message ?? exception.message;
        const translated = translateValidationMessages(rawMessage);
        message =
          statusCode === HttpStatus.TOO_MANY_REQUESTS &&
          (translated.includes('ThrottlerException') || translated.includes('Too Many Requests'))
            ? 'Thao tác quá nhanh, vui lòng thử lại sau ít phút.'
            : translated;
        details = resObj.error ?? resObj.details;
        code =
          (resObj.code as string) ??
          (statusCode === HttpStatus.TOO_MANY_REQUESTS
            ? 'TOO_MANY_REQUESTS'
            : ((resObj.error as string) ?? `HTTP_${statusCode}`));
      }
    } else if (
      exception &&
      typeof exception === 'object' &&
      'name' in exception &&
      (exception as { name: string }).name === 'CastError'
    ) {
      statusCode = HttpStatus.BAD_REQUEST;
      code = ErrorCode.BAD_REQUEST;
      message = 'Mã định danh hoặc dữ liệu truy vấn không đúng định dạng.';
    } else if (
      exception &&
      typeof exception === 'object' &&
      'code' in exception &&
      (exception as { code: number }).code === 11000
    ) {
      statusCode = HttpStatus.CONFLICT;
      code = ErrorCode.CONFLICT;
      const keyPattern = (exception as { keyPattern?: Record<string, unknown> }).keyPattern;
      const key = keyPattern ? Object.keys(keyPattern)[0] : undefined;
      message = key
        ? `Dữ liệu trường "${key}" đã tồn tại trong hệ thống.`
        : 'Dữ liệu đã tồn tại trong hệ thống.';
    } else if (
      exception &&
      typeof exception === 'object' &&
      'name' in exception &&
      (exception as { name: string }).name === 'ValidationError'
    ) {
      statusCode = HttpStatus.BAD_REQUEST;
      code = ErrorCode.VALIDATION_FAILED;
      message = 'Dữ liệu không đáp ứng yêu cầu cấu trúc của hệ thống.';
    } else if (exception instanceof Error) {
      this.logger.error(`Unhandled Exception: ${exception.message}`, exception.stack);
      message =
        process.env.NODE_ENV === 'production' ? 'Đã xảy ra lỗi nội bộ máy chủ.' : exception.message;
    }

    response.status(statusCode).json({
      ...extraFields,
      statusCode,
      code,
      message,
      details,
      path: request.url,
      timestamp: new Date().toISOString(),
    });
  }
}
