import axios, { AxiosError } from 'axios';

import { ERROR_CODE, ERROR_MESSAGES, type ErrorCode } from './errors/error-codes';
import {
  CYCLE_STATUS_LABELS,
  formatClassCapacityExceededMessage,
  formatCycleDeleteBlockedMessage,
  formatProgramDeleteBlockedMessage,
  formatScoringVersionDeleteBlockedMessage,
} from './errors/error-formatters';
import { isVietnameseText, translateEnglishServerMessage } from './errors/error-translator';

export {
  CYCLE_STATUS_LABELS,
  ERROR_CODE,
  ERROR_MESSAGES,
  formatClassCapacityExceededMessage,
  formatCycleDeleteBlockedMessage,
  formatProgramDeleteBlockedMessage,
  formatScoringVersionDeleteBlockedMessage,
  isVietnameseText,
  translateEnglishServerMessage,
};
export type { ErrorCode };

interface ApiErrorPayload {
  blockingCycleStatuses?: unknown;
  code?: unknown;
  enrollmentCount?: unknown;
  fieldErrors?: unknown;
  message?: unknown;
  progressionCount?: unknown;
  status?: unknown;
  [key: string]: unknown;
}

export interface ApiError {
  code: string;
  fieldErrors?: Record<string, string>;
  payload?: Record<string, unknown>;
  retryAfterSeconds?: number;
  status: number;
  message?: string;
}

export interface ApiErrorMessageOptions {
  fallback?: string;
  statusMessages?: Partial<Record<number, string>>;
}

function parseFieldErrors(value: unknown): Record<string, string> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return undefined;
  }

  const entries = Object.entries(value).filter(
    (entry): entry is [string, string] => typeof entry[1] === 'string',
  );

  return entries.length ? Object.fromEntries(entries) : undefined;
}

function parseRetryAfter(value: unknown): number | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') {
    return undefined;
  }

  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.ceil(seconds);
  }

  if (typeof value === 'string') {
    const retryAt = Date.parse(value);
    if (!Number.isNaN(retryAt)) {
      return Math.max(0, Math.ceil((retryAt - Date.now()) / 1_000));
    }
  }

  return undefined;
}

export function normalizeApiError(error: unknown): ApiError {
  if (!axios.isAxiosError<ApiErrorPayload>(error)) {
    return { code: 'UNKNOWN_ERROR', status: 0 };
  }

  if (!error.response || error.code === AxiosError.ERR_NETWORK) {
    return { code: 'NETWORK_ERROR', status: 0 };
  }

  const payload = error.response.data;
  const code =
    payload && typeof payload.code === 'string' && payload.code.trim()
      ? payload.code.trim().toUpperCase()
      : `HTTP_${error.response.status}`;

  const resolvedMessage =
    payload && typeof payload.message === 'string'
      ? payload.message
      : Array.isArray(payload?.message)
        ? payload.message.filter((m: unknown) => typeof m === 'string').join('; ')
        : typeof payload?.error === 'string'
          ? payload.error
          : undefined;

  return {
    code,
    fieldErrors: parseFieldErrors(payload?.fieldErrors),
    payload:
      payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : undefined,
    retryAfterSeconds: parseRetryAfter(error.response.headers['retry-after']),
    status: error.response.status,
    message: resolvedMessage,
  };
}

export function getApiErrorMessage(error: unknown, options: ApiErrorMessageOptions = {}): string {
  const apiError = normalizeApiError(error);

  // 1. Payload-aware custom formatters
  if (apiError.code === 'CYCLE_DELETE_REQUIRES_PROGRAM_DELETE') {
    return formatCycleDeleteBlockedMessage(apiError.payload, apiError.message);
  }

  if (apiError.code === 'PROGRAM_DELETE_BLOCKED') {
    return formatProgramDeleteBlockedMessage(apiError.payload, apiError.message);
  }

  if (apiError.code === 'SCORING_RULE_SET_VERSION_DELETE_BLOCKED') {
    return formatScoringVersionDeleteBlockedMessage(apiError.payload, apiError.message);
  }

  if (apiError.code === 'PROGRAM_CLASS_CAPACITY_EXCEEDED') {
    return formatClassCapacityExceededMessage(apiError.payload, apiError.message);
  }

  // 2. Known Domain Error Code Lookup
  const codeMessage = ERROR_MESSAGES[apiError.code];
  if (codeMessage) {
    // If backend provided a custom Vietnamese message that differs from generic code
    if (apiError.message && isVietnameseText(apiError.message)) {
      return apiError.message;
    }
    return codeMessage;
  }

  // 3. Message Translation & Custom Messages
  if (apiError.message) {
    if (isVietnameseText(apiError.message)) {
      return apiError.message;
    }
    const translated = translateEnglishServerMessage(apiError.message);
    if (translated) {
      return translated;
    }
  }

  // 4. Custom status-specific messages override
  const customStatusMessage = options.statusMessages?.[apiError.status];
  if (customStatusMessage) {
    return customStatusMessage;
  }

  // 5. HTTP status code fallbacks
  if (apiError.status === 429) {
    return apiError.retryAfterSeconds === undefined
      ? 'Bạn thao tác quá thường xuyên. Vui lòng thử lại sau ít phút.'
      : `Bạn thao tác quá thường xuyên. Vui lòng thử lại sau ${apiError.retryAfterSeconds} giây.`;
  }

  switch (apiError.status) {
    case 400:
    case 422:
      return options.fallback ?? 'Dữ liệu chưa hợp lệ. Vui lòng kiểm tra lại.';
    case 401:
      return 'Thông tin đăng nhập hoặc phiên làm việc không còn hợp lệ.';
    case 403:
      return 'Bạn không có quyền thực hiện thao tác này.';
    case 404:
      return options.fallback ?? 'Không tìm thấy dữ liệu cần xử lý.';
    case 409:
      return options.fallback ?? 'Dữ liệu đã thay đổi hoặc đang bị xung đột.';
    case 413:
      return 'Tệp tải lên vượt quá dung lượng cho phép.';
    case 415:
      return 'Định dạng tệp không được hỗ trợ.';
    default:
      if (apiError.status >= 500) {
        return 'Máy chủ đang gặp sự cố. Vui lòng thử lại sau.';
      }
      return options.fallback ?? ERROR_MESSAGES.UNKNOWN_ERROR;
  }
}
