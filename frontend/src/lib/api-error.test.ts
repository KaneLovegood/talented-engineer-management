import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';

import { ERROR_CODE, ERROR_MESSAGES, getApiErrorMessage, normalizeApiError } from './api-error';
import { notification } from './notification';

function createAxiosError(
  data: unknown,
  status = 400,
  headers: Record<string, string> = {},
): AxiosError {
  return new AxiosError(
    `Request failed with status code ${status}`,
    'ERR_BAD_REQUEST',
    { headers: new AxiosHeaders() },
    null,
    {
      config: { headers: new AxiosHeaders() },
      data,
      headers,
      status,
      statusText: status === 401 ? 'Unauthorized' : 'Bad Request',
    },
  );
}

describe('Centralized Error Handling (api-error)', () => {
  describe('normalizeApiError', () => {
    it('handles non-Axios error as UNKNOWN_ERROR', () => {
      const result = normalizeApiError(new Error('Random runtime crash'));
      expect(result.code).toBe('UNKNOWN_ERROR');
      expect(result.status).toBe(0);
    });

    it('identifies network error when response is missing', () => {
      const err = new AxiosError('Network Error', AxiosError.ERR_NETWORK);
      const result = normalizeApiError(err);
      expect(result.code).toBe('NETWORK_ERROR');
      expect(getApiErrorMessage(err)).toBe(ERROR_MESSAGES.NETWORK_ERROR);
    });

    it('parses retry-after header properly', () => {
      const err = createAxiosError({}, 429, { 'retry-after': '30' });
      const result = normalizeApiError(err);
      expect(result.retryAfterSeconds).toBe(30);
      expect(getApiErrorMessage(err)).toBe(
        'Bạn thao tác quá thường xuyên. Vui lòng thử lại sau 30 giây.',
      );
    });
  });

  describe('getApiErrorMessage - Domain Error Code mapping', () => {
    it('maps USER_NOT_FOUND to friendly Vietnamese message', () => {
      const err = createAxiosError({ code: ERROR_CODE.USER_NOT_FOUND });
      expect(getApiErrorMessage(err)).toBe('Không tìm thấy tài khoản người dùng.');
    });

    it('maps CYCLE_NOT_OPEN to friendly Vietnamese message', () => {
      const err = createAxiosError({ code: ERROR_CODE.CYCLE_NOT_OPEN });
      expect(getApiErrorMessage(err)).toBe('Đợt xét duyệt hiện không mở nhận hồ sơ.');
    });

    it('maps CYCLE_DEADLINE_PASSED properly', () => {
      const err = createAxiosError({ code: 'CYCLE_DEADLINE_PASSED' });
      expect(getApiErrorMessage(err)).toBe('Đợt xét duyệt đã hết hạn nhận hồ sơ.');
    });

    it('prioritizes Vietnamese custom message from server', () => {
      const err = createAxiosError({
        code: 'BAD_REQUEST',
        message: 'Mã hồ sơ đã bị trùng với một đợt khác trong năm học.',
      });
      expect(getApiErrorMessage(err)).toBe('Mã hồ sơ đã bị trùng với một đợt khác trong năm học.');
    });
  });

  describe('getApiErrorMessage - English message translation', () => {
    it('translates class-validator "should not be empty" message', () => {
      const err = createAxiosError({
        statusCode: 400,
        message: 'code should not be empty',
      });
      expect(getApiErrorMessage(err)).toBe('Trường "code" không được để trống.');
    });

    it('translates class-validator "must be an email" message', () => {
      const err = createAxiosError({
        statusCode: 400,
        message: 'contactEmail must be an email',
      });
      expect(getApiErrorMessage(err)).toBe('Địa chỉ email "contactEmail" không đúng định dạng.');
    });

    it('translates class-validator array of validation errors', () => {
      const err = createAxiosError({
        statusCode: 400,
        message: ['title must be a string', 'age must be a number'],
      });
      expect(getApiErrorMessage(err)).toBe(
        'Trường "title" phải là chuỗi văn bản.; Trường "age" phải là số hợp lệ.',
      );
    });

    it('translates NestJS default "Forbidden resource" message', () => {
      const err = createAxiosError(
        {
          statusCode: 403,
          message: 'Forbidden resource',
        },
        403,
      );
      expect(getApiErrorMessage(err)).toBe(
        'Bạn không có quyền thực hiện thao tác hoặc truy cập tài nguyên này.',
      );
    });

    it('translates raw socket/connection error into friendly Vietnamese', () => {
      const err = createAxiosError({
        message: 'connect ECONNREFUSED 127.0.0.1:3000',
      });
      expect(getApiErrorMessage(err)).toBe(
        'Không thể kết nối đến máy chủ. Vui lòng kiểm tra mạng hoặc thử lại sau.',
      );
    });
  });

  describe('Notification Messages & Actions', () => {
    it('exposes standardized notification messages catalog', () => {
      expect(notification.messages.AUTH.LOGIN_SUCCESS).toBe(
        'Đăng nhập thành công. Chào mừng bạn quay trở lại!',
      );
      expect(notification.messages.APPLICATION.SUBMITTED).toBe(
        'Hồ sơ xét tuyển đã được nộp thành công. Vui lòng theo dõi kết quả thẩm định.',
      );
      expect(notification.messages.CYCLE.CREATED).toBe('Đã tạo đợt xét tuyển mới thành công.');
    });

    it('generates consistent action success messages', () => {
      let toastCalledWith = '';
      const originalSuccess = notification.success;
      notification.success = (msg: string) => {
        toastCalledWith = msg;
        return '' as never;
      };

      try {
        notification.actionSuccess('create', 'đợt xét tuyển');
        expect(toastCalledWith).toBe('Tạo mới đợt xét tuyển thành công.');

        notification.actionSuccess('delete', 'thành tích');
        expect(toastCalledWith).toBe('Đã xóa thành tích thành công.');

        notification.actionSuccess('save', 'cấu hình hệ thống');
        expect(toastCalledWith).toBe('Đã lưu cấu hình hệ thống thành công.');
      } finally {
        notification.success = originalSuccess;
      }
    });
  });
});
