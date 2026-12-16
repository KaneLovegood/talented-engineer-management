import { HttpStatus } from '@nestjs/common';

import {
  DomainError,
  NotFoundDomainError,
  ValidationDomainError,
} from '../../../../src/common/errors/domain.error';
import { ERROR_DEFINITIONS, ErrorCode } from '../../../../src/common/errors/error-code';

describe('DomainError and ErrorCode', () => {
  it('instantiates DomainError with correct default message and code', () => {
    const error = new DomainError(ErrorCode.USER_NOT_FOUND);
    expect(error.code).toBe(ErrorCode.USER_NOT_FOUND);
    expect(error.message).toBe(ERROR_DEFINITIONS[ErrorCode.USER_NOT_FOUND].message);
    expect(ERROR_DEFINITIONS[ErrorCode.USER_NOT_FOUND].status).toBe(HttpStatus.NOT_FOUND);
  });

  it('allows custom message and details', () => {
    const error = new ValidationDomainError(
      ErrorCode.VALIDATION_FAILED,
      'Custom validation message',
      {
        field: 'email',
      },
    );
    expect(error.code).toBe(ErrorCode.VALIDATION_FAILED);
    expect(error.message).toBe('Custom validation message');
    expect(error.details).toEqual({ field: 'email' });
  });

  it('correctly maps NotFoundDomainError', () => {
    const error = new NotFoundDomainError(ErrorCode.PROGRAM_NOT_FOUND);
    expect(error.code).toBe(ErrorCode.PROGRAM_NOT_FOUND);
    expect(error.message).toBe(ERROR_DEFINITIONS[ErrorCode.PROGRAM_NOT_FOUND].message);
    expect(ERROR_DEFINITIONS[ErrorCode.PROGRAM_NOT_FOUND].status).toBe(HttpStatus.NOT_FOUND);
  });
});
