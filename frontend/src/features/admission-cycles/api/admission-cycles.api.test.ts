import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';

import { getApiErrorMessage } from '@/lib/api-error';

import { admissionCycleErrorMessage } from './admission-cycles.api';

function createAxiosError(data: unknown): AxiosError {
  return new AxiosError(
    'Request failed with status code 409',
    'ERR_BAD_REQUEST',
    { headers: new AxiosHeaders() },
    null,
    {
      config: { headers: new AxiosHeaders() },
      data,
      headers: {},
      status: 409,
      statusText: 'Conflict',
    },
  );
}

describe('admissionCycleErrorMessage', () => {
  it('translates CYCLE_REVIEW_NOT_ACTIVE error code properly', () => {
    const error = createAxiosError({ code: 'CYCLE_REVIEW_NOT_ACTIVE' });
    expect(admissionCycleErrorMessage(error)).toBe(
      'Chỉ có thể thực hiện thẩm định và duyệt khi đợt xét tuyển đang ở trạng thái xét duyệt.',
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
      'Chỉ có thể thực hiện thẩm định và duyệt khi đợt xét tuyển đang ở trạng thái xét duyệt.',
    );
    expect(getApiErrorMessage(createAxiosError({ code: 'APPLICATION_NOT_SUBMITTED' }))).toBe(
      'Hồ sơ chưa được nộp hoặc đã bị hủy, không thể thực hiện xét duyệt.',
    );
  });
});
