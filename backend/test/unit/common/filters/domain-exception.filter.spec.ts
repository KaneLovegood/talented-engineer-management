import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpStatus,
} from '@nestjs/common';

import { DomainError } from '../../../../src/common/errors/domain.error';
import { ErrorCode } from '../../../../src/common/errors/error-code';
import { DomainExceptionFilter } from '../../../../src/common/filters/domain-exception.filter';
import {
  translateValidationMessage,
  translateValidationMessages,
} from '../../../../src/common/filters/error-translator';

describe('error-translator', () => {
  it('translates common class-validator patterns into Vietnamese', () => {
    expect(translateValidationMessage('email must be an email')).toBe(
      'Địa chỉ email "email" không đúng định dạng.',
    );
    expect(translateValidationMessage('name should not be empty')).toBe(
      'Trường "name" không được để trống.',
    );
    expect(translateValidationMessage('age must be a number')).toBe(
      'Trường "age" phải là số hợp lệ.',
    );
    expect(
      translateValidationMessage('password must be longer than or equal to 8 characters'),
    ).toBe('Độ dài trường "password" tối thiểu 8 ký tự.');
  });

  it('translates standard HTTP messages', () => {
    expect(translateValidationMessage('Forbidden resource')).toBe(
      'Bạn không có quyền thực hiện thao tác hoặc truy cập tài nguyên này.',
    );
    expect(translateValidationMessage('Unauthorized')).toBe(
      'Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.',
    );
  });

  it('translates array of validation messages', () => {
    const msgs = ['email must be an email', 'code should not be empty'];
    expect(translateValidationMessages(msgs)).toBe(
      'Địa chỉ email "email" không đúng định dạng.; Trường "code" không được để trống.',
    );
  });
});

describe('DomainExceptionFilter', () => {
  let filter: DomainExceptionFilter;
  let mockResponse: {
    status: jest.Mock;
    json: jest.Mock;
    headersSent: boolean;
    writableEnded: boolean;
  };
  let mockRequest: { url: string; method: string };
  let mockHost: {
    switchToHttp: () => {
      getResponse: () => typeof mockResponse;
      getRequest: () => typeof mockRequest;
    };
  };

  beforeEach(() => {
    filter = new DomainExceptionFilter();
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
      headersSent: false,
      writableEnded: false,
    };
    mockRequest = { url: '/api/test', method: 'POST' };
    mockHost = {
      switchToHttp: () => ({
        getResponse: () => mockResponse,
        getRequest: () => mockRequest,
      }),
    };
  });

  it('handles DomainError properly', () => {
    const error = new DomainError(ErrorCode.USER_NOT_FOUND);
    filter.catch(error, mockHost as never);

    expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: ErrorCode.USER_NOT_FOUND,
        statusCode: HttpStatus.NOT_FOUND,
      }),
    );
  });

  it('translates class-validator BadRequestException array message', () => {
    const error = new BadRequestException({
      statusCode: 400,
      message: ['email must be an email', 'name should not be empty'],
      error: 'Bad Request',
    });
    filter.catch(error, mockHost as never);

    expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HttpStatus.BAD_REQUEST,
        message: 'Địa chỉ email "email" không đúng định dạng.; Trường "name" không được để trống.',
      }),
    );
  });

  it('translates ForbiddenException default message into Vietnamese', () => {
    const error = new ForbiddenException();
    filter.catch(error, mockHost as never);

    expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.FORBIDDEN);
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HttpStatus.FORBIDDEN,
        message: 'Bạn không có quyền thực hiện thao tác hoặc truy cập tài nguyên này.',
      }),
    );
  });

  it('handles MongoDB CastError as 400 Bad Request', () => {
    const castError = { name: 'CastError', message: 'Cast to ObjectId failed' };
    filter.catch(castError, mockHost as never);

    expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: ErrorCode.BAD_REQUEST,
        message: 'Mã định danh hoặc dữ liệu truy vấn không đúng định dạng.',
      }),
    );
  });

  it('handles MongoDB duplicate key error as 409 Conflict', () => {
    const dupKeyError = {
      code: 11000,
      keyPattern: { email: 1 },
      message: 'E11000 duplicate key error',
    };
    filter.catch(dupKeyError, mockHost as never);

    expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        code: ErrorCode.CONFLICT,
        message: 'Dữ liệu trường "email" đã tồn tại trong hệ thống.',
      }),
    );
  });

  it('preserves structured references and blockers from ConflictException payloads', () => {
    const references = [
      {
        cycleId: 'cycle-1',
        cycleName: 'Đợt 1',
        cycleStatus: 'IN_PROGRESS',
        programId: 'program-1',
        programName: 'Kỹ thuật phần mềm K21',
        linkType: 'CURRENT',
        isDeleted: false,
        applicationCount: 3,
      },
    ];
    const blockers = {
      evaluationCycleCount: 1,
      programCycleCount: 1,
      applicationCount: 3,
      externalRuleSourceReferenceCount: 0,
    };
    const error = new ConflictException({
      statusCode: 409,
      code: 'SCORING_RULE_SET_VERSION_DELETE_BLOCKED',
      message: 'Phiên bản không thể xóa vĩnh viễn do đã có dữ liệu liên kết.',
      references,
      externalReferences: [],
      unlinkedApplicationCount: 0,
      blockers,
    });

    filter.catch(error, mockHost as never);

    expect(mockResponse.status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: HttpStatus.CONFLICT,
        code: 'SCORING_RULE_SET_VERSION_DELETE_BLOCKED',
        message: 'Phiên bản không thể xóa vĩnh viễn do đã có dữ liệu liên kết.',
        references,
        externalReferences: [],
        unlinkedApplicationCount: 0,
        blockers,
      }),
    );
  });
});
