import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';

import { getApiErrorMessage } from '@/lib/api-error';

import { admissionCycleErrorMessage } from './admission-cycles.api';

function createAxiosError(data: unknown, status = 409): AxiosError {
  return new AxiosError(
    `Request failed with status code ${status}`,
    'ERR_BAD_REQUEST',
    { headers: new AxiosHeaders() },
    null,
    {
      config: { headers: new AxiosHeaders() },
      data,
      headers: {},
      status,
      statusText: status === 401 ? 'Unauthorized' : 'Conflict',
    },
  );
}

describe('admissionCycleErrorMessage', () => {
  it('translates CYCLE_REVIEW_NOT_ACTIVE error code properly', () => {
    const error = createAxiosError({ code: 'CYCLE_REVIEW_NOT_ACTIVE' });
    expect(admissionCycleErrorMessage(error)).toBe(
      'Chỉ có thể thực hiện thẩm định và duyệt khi đợt xét duyệt đang ở trạng thái xét duyệt.',
    );
  });

  it('translates APPLICATION_NOT_SUBMITTED error code properly', () => {
    const error = createAxiosError({ code: 'APPLICATION_NOT_SUBMITTED' });
    expect(admissionCycleErrorMessage(error)).toBe(
      'Hồ sơ chưa được nộp hoặc đã bị hủy, không thể thực hiện xét duyệt.',
    );
  });
});

describe('getApiErrorMessage for review conflicts', () => {
  it('translates CYCLE_REVIEW_NOT_ACTIVE and APPLICATION_NOT_SUBMITTED via ERROR_MESSAGES', () => {
    expect(getApiErrorMessage(createAxiosError({ code: 'CYCLE_REVIEW_NOT_ACTIVE' }))).toBe(
      'Chỉ có thể thực hiện thẩm định và duyệt khi đợt xét duyệt đang ở trạng thái xét duyệt.',
    );
    expect(getApiErrorMessage(createAxiosError({ code: 'APPLICATION_NOT_SUBMITTED' }))).toBe(
      'Hồ sơ chưa được nộp hoặc đã bị hủy, không thể thực hiện xét duyệt.',
    );
  });

  it('prioritizes custom backend message over generic code message on 401', () => {
    const error = createAxiosError(
      {
        statusCode: 401,
        code: 'Unauthorized',
        message: 'Thông tin đăng nhập không chính xác.',
      },
      401,
    );
    expect(getApiErrorMessage(error)).toBe('Thông tin đăng nhập không chính xác.');
  });

  it('falls back to translated message when backend message is generic Unauthorized', () => {
    const error = createAxiosError(
      {
        statusCode: 401,
        code: 'Unauthorized',
        message: 'Unauthorized',
      },
      401,
    );
    expect(getApiErrorMessage(error)).toBe('Vui lòng đăng nhập để tiếp tục.');
  });
});
