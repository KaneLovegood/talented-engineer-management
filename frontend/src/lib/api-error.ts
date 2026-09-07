import axios, { AxiosError } from 'axios';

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

const ERROR_MESSAGES: Record<string, string> = {
  ACHIEVEMENT_LOCKED: 'Thành tích đang được sử dụng trong hồ sơ nên không thể thay đổi.',
  APPLICATION_ALREADY_EXISTS_IN_PROGRAM:
    'Bạn đã nộp một hồ sơ xét tuyển trong chương trình này ở một đợt đang mở.',
  APPLICATION_ALREADY_SUBMITTED: 'Hồ sơ đã được nộp và không thể chỉnh sửa.',
  APPLICATION_NOT_SUBMITTED: 'Hồ sơ chưa được nộp hoặc đã bị hủy, không thể thực hiện xét duyệt.',
  AUTH_INVALID_CREDENTIALS: 'Thông tin đăng nhập không chính xác.',
  AUTH_SESSION_EXPIRED: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  CYCLE_REVIEW_NOT_ACTIVE:
    'Chỉ có thể thực hiện thẩm định và duyệt khi đợt xét tuyển đang ở trạng thái xét duyệt.',
  CYCLE_CRITERIA_VERSION_CONFLICT:
    'Trạng thái hoặc bộ tiêu chí của đợt đã thay đổi. Vui lòng tải lại dữ liệu.',
  CYCLE_CRITERIA_REPLACEMENT_REQUIRES_APPLICATION_RESET:
    'Đợt đã có hồ sơ. Phải xác nhận yêu cầu các hồ sơ nộp lại theo bộ tiêu chí mới.',
  FILE_TOO_LARGE: 'Tệp tải lên vượt quá dung lượng cho phép.',
  NETWORK_ERROR: 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng.',
  PROGRAM_CODE_EXISTS: 'Mã chương trình đã tồn tại.',
  SCORING_RULE_SET_DELETE_BLOCKED:
    'Bộ tiêu chí đã được gắn cho chương trình, đợt xét tuyển hoặc có dữ liệu liên kết nên không thể xóa vĩnh viễn.',
  SCORING_RULE_SET_DEACTIVATE_BLOCKED:
    'Bộ tiêu chí còn được dùng bởi đợt xét tuyển chưa kết thúc.',
  SCORING_RULE_SET_NOT_ACTIVE:
    'Bộ tiêu chí đã dừng hoạt động và không thể gán mới vào chương trình hay đợt tuyển.',
  SCORING_RULE_SET_VERSION_DELETE_BLOCKED:
    'Phiên bản đã có dữ liệu liên kết nên không thể xóa vĩnh viễn.',
  SCORING_RULE_SET_VERSION_DEACTIVATE_BLOCKED:
    'Phiên bản còn được dùng bởi đợt xét tuyển chưa kết thúc.',
  SCORING_RULE_SET_VERSION_EDIT_BLOCKED:
    'Bộ tiêu chí đã được gắn cho chương trình hoặc đợt xét tuyển. Hãy tạo phiên bản mới để chỉnh sửa.',
  SCORING_RULE_SET_VERSION_ARCHIVE_BLOCKED:
    'Phiên bản đã được công bố hoặc có dữ liệu liên kết nên không thể lưu trữ.',
  SCORING_RULE_SET_VERSION_NOT_ACTIVE:
    'Phiên bản bộ tiêu chí đã dừng hoạt động và không thể áp dụng cho đợt mới.',
  SCORING_VERSION_CONFLICT: 'Phiên bản đã thay đổi. Vui lòng tải lại dữ liệu trước khi tiếp tục.',
  UNSUPPORTED_FILE_TYPE: 'Định dạng tệp không được hỗ trợ.',
  UNKNOWN_ERROR: 'Đã xảy ra lỗi. Vui lòng thử lại.',
};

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

export const CYCLE_STATUS_LABELS: Record<string, string> = {
  CANCELLED: 'Đã hủy',
  CLOSED: 'Đã kết thúc nhận hồ sơ',
  DRAFT: 'Bản nháp',
  OPEN: 'Đang nhận hồ sơ',
  PUBLISHED: 'Đã công bố kết quả',
  RESULT_READY: 'Đã có kết quả',
  SCHEDULED: 'Đã lên lịch',
  UNDER_REVIEW: 'Đang xét duyệt',
};

export function formatCycleDeleteBlockedMessage(
  payload?: Record<string, unknown>,
  fallbackMessage?: string,
): string {
  const enrollmentCount =
    typeof payload?.enrollmentCount === 'number' ? payload.enrollmentCount : 0;
  const progressionCount =
    typeof payload?.progressionCount === 'number' ? payload.progressionCount : 0;
  const status = typeof payload?.status === 'string' ? payload.status : undefined;

  const historyReasons: string[] = [];
  if (enrollmentCount > 0) {
    historyReasons.push(`${enrollmentCount} sinh viên trúng tuyển/nhập học`);
  }
  if (progressionCount > 0) {
    historyReasons.push(`${progressionCount} bản ghi chuyển giai đoạn`);
  }

  if (historyReasons.length > 0) {
    return `Không thể xóa đợt xét tuyển vì đã có dữ liệu lịch sử (${historyReasons.join(', ')}).`;
  }

  if (status && !['DRAFT', 'CLOSED', 'CANCELLED'].includes(status)) {
    const statusLabel = CYCLE_STATUS_LABELS[status] ?? status;
    return `Không thể xóa đợt xét tuyển ở trạng thái "${statusLabel}". Chỉ có thể xóa đợt ở trạng thái bản nháp, đã đóng hoặc đã hủy.`;
  }

  return (
    fallbackMessage || 'Không thể xóa đợt xét tuyển do trạng thái hoặc dữ liệu lịch sử đang chặn.'
  );
}

export function formatProgramDeleteBlockedMessage(
  payload?: Record<string, unknown>,
  fallbackMessage?: string,
): string {
  const enrollmentCount =
    typeof payload?.enrollmentCount === 'number' ? payload.enrollmentCount : 0;
  const blockingCycleStatuses = Array.isArray(payload?.blockingCycleStatuses)
    ? (payload.blockingCycleStatuses as string[])
    : [];

  const reasons: string[] = [];
  if (blockingCycleStatuses.length > 0) {
    const statusNames = blockingCycleStatuses.map((s) => CYCLE_STATUS_LABELS[s] ?? s).join(', ');
    reasons.push(`đợt xét tuyển ở trạng thái (${statusNames})`);
  }
  if (enrollmentCount > 0) {
    reasons.push(`${enrollmentCount} sinh viên đã trúng tuyển/nhập học`);
  }

  if (reasons.length > 0) {
    return `Không thể xóa chương trình vì còn ${reasons.join(' và ')}.`;
  }

  return (
    fallbackMessage ||
    'Không thể xóa chương trình vì còn dữ liệu lịch sử hoặc đợt xét tuyển đang chặn.'
  );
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

  if (apiError.code === 'CYCLE_DELETE_BLOCKED') {
    return formatCycleDeleteBlockedMessage(apiError.payload, apiError.message);
  }

  if (apiError.code === 'PROGRAM_DELETE_BLOCKED') {
    return formatProgramDeleteBlockedMessage(apiError.payload, apiError.message);
  }

  const codeMessage = ERROR_MESSAGES[apiError.code];

  if (codeMessage) {
    return codeMessage;
  }

  if (apiError.message) {
    return apiError.message;
  }

  const customStatusMessage = options.statusMessages?.[apiError.status];
  if (customStatusMessage) {
    return customStatusMessage;
  }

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
