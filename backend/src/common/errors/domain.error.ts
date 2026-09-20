import { ERROR_DEFINITIONS, ErrorCode } from './error-code';

export class DomainError extends Error {
  public readonly code: ErrorCode;
  public readonly details?: unknown;

  constructor(code: ErrorCode, message?: string, details?: unknown) {
    super(message ?? ERROR_DEFINITIONS[code]?.message ?? 'Lỗi nghiệp vụ.');
    this.name = this.constructor.name;
    this.code = code;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class NotFoundDomainError extends DomainError {
  constructor(code: ErrorCode = ErrorCode.NOT_FOUND, message?: string, details?: unknown) {
    super(code, message, details);
  }
}

export class ValidationDomainError extends DomainError {
  constructor(code: ErrorCode = ErrorCode.VALIDATION_FAILED, message?: string, details?: unknown) {
    super(code, message, details);
  }
}

export class ForbiddenDomainError extends DomainError {
  constructor(code: ErrorCode = ErrorCode.FORBIDDEN_ACTION, message?: string, details?: unknown) {
    super(code, message, details);
  }
}

export class ConflictDomainError extends DomainError {
  constructor(code: ErrorCode = ErrorCode.CONFLICT, message?: string, details?: unknown) {
    super(code, message, details);
  }
}

export class UnauthorizedDomainError extends DomainError {
  constructor(code: ErrorCode = ErrorCode.UNAUTHORIZED, message?: string, details?: unknown) {
    super(code, message, details);
  }
}
