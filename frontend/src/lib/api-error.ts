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

export const ERROR_CODE = {
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  BAD_REQUEST: 'BAD_REQUEST',
  VALIDATION_FAILED: 'VALIDATION_FAILED',
  NOT_FOUND: 'NOT_FOUND',
  FORBIDDEN_ACTION: 'FORBIDDEN_ACTION',
  UNAUTHORIZED: 'UNAUTHORIZED',
  CONFLICT: 'CONFLICT',

  USER_NOT_FOUND: 'USER_NOT_FOUND',
  USER_NOT_ACTIVE: 'USER_NOT_ACTIVE',
  USER_ALREADY_EXISTS: 'USER_ALREADY_EXISTS',
  EMAIL_ALREADY_EXISTS: 'EMAIL_ALREADY_EXISTS',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  STUDENT_NOT_VERIFIED: 'STUDENT_NOT_VERIFIED',
  STUDENT_REGISTRATION_FAILED: 'STUDENT_REGISTRATION_FAILED',

  ROLE_NOT_FOUND: 'ROLE_NOT_FOUND',
  ROLE_ALREADY_EXISTS: 'ROLE_ALREADY_EXISTS',
  PERMISSION_DENIED: 'PERMISSION_DENIED',

  PROGRAM_NOT_FOUND: 'PROGRAM_NOT_FOUND',
  PROGRAM_VERSION_NOT_FOUND: 'PROGRAM_VERSION_NOT_FOUND',
  PROGRAM_CLASS_NOT_FOUND: 'PROGRAM_CLASS_NOT_FOUND',
  FACULTY_NOT_FOUND: 'FACULTY_NOT_FOUND',
  MAJOR_NOT_FOUND: 'MAJOR_NOT_FOUND',
  CLASS_CAPACITY_EXCEEDED: 'CLASS_CAPACITY_EXCEEDED',
  PROGRAM_SCOPE_VIOLATION: 'PROGRAM_SCOPE_VIOLATION',

  CYCLE_NOT_FOUND: 'CYCLE_NOT_FOUND',
  CYCLE_ALREADY_EXISTS: 'CYCLE_ALREADY_EXISTS',
  CYCLE_ROUND_INVALID: 'CYCLE_ROUND_INVALID',
  CYCLE_NOT_OPEN: 'CYCLE_NOT_OPEN',

  SCORING_RULE_SET_NOT_FOUND: 'SCORING_RULE_SET_NOT_FOUND',
  CRITERION_NOT_FOUND: 'CRITERION_NOT_FOUND',
  CRITERION_TEMPLATE_NOT_FOUND: 'CRITERION_TEMPLATE_NOT_FOUND',
  SCORING_RULE_SET_LOCKED: 'SCORING_RULE_SET_LOCKED',
  INVALID_SCORE_RANGE: 'INVALID_SCORE_RANGE',
  CRITERION_VALIDATION_FAILED: 'CRITERION_VALIDATION_FAILED',

  APPLICATION_NOT_FOUND: 'APPLICATION_NOT_FOUND',
  ACHIEVEMENT_NOT_FOUND: 'ACHIEVEMENT_NOT_FOUND',
  ACHIEVEMENT_TYPE_NOT_FOUND: 'ACHIEVEMENT_TYPE_NOT_FOUND',
  APPLICATION_ALREADY_SUBMITTED: 'APPLICATION_ALREADY_SUBMITTED',
  APPLICATION_LOCKED: 'APPLICATION_LOCKED',

  EXTRACTION_JOB_NOT_FOUND: 'EXTRACTION_JOB_NOT_FOUND',
  FILE_NOT_FOUND: 'FILE_NOT_FOUND',
} as const;

export type ErrorCode = (typeof ERROR_CODE)[keyof typeof ERROR_CODE];

const ERROR_MESSAGES: Record<string, string> = {
  INTERNAL_ERROR: 'Lỗi hệ thống nội bộ. Vui lòng thử lại sau.',
  BAD_REQUEST: 'Yêu cầu không hợp lệ.',
  VALIDATION_FAILED: 'Dữ liệu không đáp ứng yêu cầu xác thực.',
  NOT_FOUND: 'Không tìm thấy tài nguyên yêu cầu.',
  FORBIDDEN_ACTION: 'Bạn không có quyền thực hiện hành động này.',
  UNAUTHORIZED: 'Vui lòng đăng nhập để tiếp tục.',
  CONFLICT: 'Dữ liệu bị xung đột với trạng thái hiện tại.',
  USER_NOT_FOUND: 'Không tìm thấy tài khoản người dùng.',
  USER_ALREADY_EXISTS: 'Tài khoản người dùng đã tồn tại trên hệ thống.',
  PERMISSION_DENIED: 'Bạn không có quyền truy cập dữ liệu hoặc thao tác này.',
  PROGRAM_NOT_FOUND: 'Không tìm thấy chương trình đào tạo.',
  PROGRAM_SCOPE_VIOLATION: 'Chương trình hoặc tài nguyên ngoài phạm vi phân quyền của bạn.',
  CYCLE_NOT_FOUND: 'Không tìm thấy đợt xét duyệt.',
  CYCLE_NOT_OPEN: 'Đợt xét duyệt hiện không mở nhận hồ sơ.',
  SCORING_RULE_SET_NOT_FOUND: 'Không tìm thấy bộ tiêu chí đánh giá.',
  APPLICATION_NOT_FOUND: 'Không tìm thấy hồ sơ xét tuyển.',
  ACHIEVEMENT_LOCKED: 'Thành tích đang được sử dụng trong hồ sơ nên không thể thay đổi.',
  APPLICATION_ALREADY_EXISTS_IN_PROGRAM:
    'Bạn đã nộp một hồ sơ xét duyệt trong chương trình này ở một đợt đang mở.',
  APPLICATION_ALREADY_SUBMITTED: 'Hồ sơ đã được nộp và không thể chỉnh sửa.',
  APPLICATION_NOT_SUBMITTED: 'Hồ sơ chưa được nộp hoặc đã bị hủy, không thể thực hiện xét duyệt.',
  AUTH_INVALID_CREDENTIALS: 'Thông tin đăng nhập không chính xác.',
  INVALID_CREDENTIALS: 'Thông tin đăng nhập không chính xác.',
  AUTH_SESSION_EXPIRED: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  CYCLE_REVIEW_NOT_ACTIVE:
    'Chỉ có thể thực hiện thẩm định và duyệt khi đợt xét duyệt đang ở trạng thái xét duyệt.',
  CYCLE_CRITERIA_VERSION_CONFLICT:
    'Trạng thái hoặc bộ tiêu chí của đợt đã thay đổi. Vui lòng tải lại dữ liệu.',
  CYCLE_CRITERIA_LOCKED:
    'Không thể đổi bộ tiêu chí vì đợt đã hoạt động. Bạn có thể dừng đợt và tạo lại với bộ tiêu chí mới.',
  FILE_TOO_LARGE: 'Tệp tải lên vượt quá dung lượng cho phép.',
  NETWORK_ERROR: 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng.',
  PROGRAM_CODE_EXISTS: 'Mã chương trình đã tồn tại.',
  SCORING_RULE_SET_DELETE_BLOCKED:
    'Bộ tiêu chí đã được gắn cho chương trình, đợt xét duyệt hoặc có dữ liệu liên kết nên không thể xóa vĩnh viễn.',
  SCORING_RULE_SET_DEACTIVATE_BLOCKED: 'Bộ tiêu chí còn được dùng bởi đợt xét duyệt chưa kết thúc.',
  SCORING_RULE_SET_NOT_ACTIVE:
    'Bộ tiêu chí đã dừng hoạt động và không thể gán mới vào chương trình hay đợt tuyển.',
  SCORING_RULE_SET_VERSION_DELETE_BLOCKED:
    'Phiên bản đã có dữ liệu liên kết nên không thể xóa vĩnh viễn.',
  SCORING_RULE_SET_VERSION_DEACTIVATE_BLOCKED:
    'Phiên bản còn được dùng bởi đợt xét duyệt chưa kết thúc.',
  SCORING_RULE_SET_VERSION_EDIT_BLOCKED:
    'Bộ tiêu chí đã được gắn cho chương trình hoặc đợt xét duyệt. Hãy tạo phiên bản mới để chỉnh sửa.',
  SCORING_RULE_SET_VERSION_ARCHIVE_BLOCKED:
    'Phiên bản đã được công bố hoặc có dữ liệu liên kết nên không thể lưu trữ.',
  SCORING_RULE_SET_VERSION_NOT_ACTIVE:
    'Phiên bản bộ tiêu chí đã dừng hoạt động và không thể áp dụng cho đợt mới.',
  INVALID_CONFIRMATION_PASSWORD: 'Mật khẩu xác nhận không chính xác.',
  PROGRAM_DELETE_BLOCKED:
    'Chương trình đang có dữ liệu ràng buộc (đợt xét duyệt, lớp học, hồ sơ...) nên không thể xóa.',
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
  DRAFT: 'Nháp',
  IN_PROGRESS: 'Đang diễn ra',
  ENDED: 'Đã kết thúc',
  PUBLISHED: 'Đã kết thúc',
};

export function formatCycleDeleteBlockedMessage(
  _payload?: Record<string, unknown>,
  _fallbackMessage?: string,
): string {
  return 'Đợt đã phát sinh lịch sử và không thể xóa riêng. Muốn xóa lịch sử này cần xóa chương trình chứa đợt.';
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
  const cycleTotal =
    payload?.cycleCounts &&
    typeof (payload.cycleCounts as Record<string, unknown>).total === 'number'
      ? ((payload.cycleCounts as Record<string, unknown>).total as number)
      : 0;
  const applicationCount =
    typeof payload?.applicationCount === 'number' ? payload.applicationCount : 0;
  const progressionHistoryCount =
    typeof payload?.progressionHistoryCount === 'number' ? payload.progressionHistoryCount : 0;

  const reasons: string[] = [];
  if (blockingCycleStatuses.length > 0) {
    const statusNames = blockingCycleStatuses.map((s) => CYCLE_STATUS_LABELS[s] ?? s).join(', ');
    reasons.push(`đợt xét duyệt ở trạng thái (${statusNames})`);
  } else if (cycleTotal > 0) {
    reasons.push(`${cycleTotal} đợt xét tuyển`);
  }
  if (enrollmentCount > 0) {
    reasons.push(`${enrollmentCount} sinh viên đã trúng tuyển/nhập học`);
  }
  if (applicationCount > 0) {
    reasons.push(`${applicationCount} hồ sơ`);
  }
  if (progressionHistoryCount > 0) {
    reasons.push(`${progressionHistoryCount} bản ghi tiến độ`);
  }

  if (reasons.length > 0) {
    return `Không thể xóa chương trình vì còn ${reasons.join(' và ')}.`;
  }

  return (
    fallbackMessage ||
    'Không thể xóa chương trình vì còn dữ liệu lịch sử hoặc đợt xét duyệt đang chặn.'
  );
}

export function formatScoringVersionDeleteBlockedMessage(
  payload?: Record<string, unknown>,
  fallbackMessage?: string,
): string {
  const references = Array.isArray(payload?.references) ? (payload.references as any[]) : [];
  if (!references.length) {
    return fallbackMessage || 'Phiên bản đã có dữ liệu liên kết nên không thể xóa vĩnh viễn.';
  }

  const byProgram = new Map<string, Array<{ cycleName: string; cycleStatus?: string }>>();
  for (const ref of references) {
    const programName = String(ref.programName || ref.programId || 'Chương trình');
    if (!byProgram.has(programName)) {
      byProgram.set(programName, []);
    }
    byProgram.get(programName)!.push({
      cycleName: String(ref.cycleName || ref.cycleId || 'Đợt xét tuyển'),
      cycleStatus: ref.cycleStatus
        ? (CYCLE_STATUS_LABELS[ref.cycleStatus] ?? String(ref.cycleStatus))
        : undefined,
    });
  }

  const lines: string[] = ['Không thể xóa phiên bản vì đang được sử dụng bởi:'];
  for (const [pName, cycles] of byProgram.entries()) {
    lines.push(`${pName}`);
    for (const c of cycles) {
      lines.push(`├── ${c.cycleName}${c.cycleStatus ? ` - ${c.cycleStatus}` : ''}`);
    }
  }
  return lines.join('\n');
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

const GENERIC_HTTP_MESSAGES = new Set([
  'bad request',
  'unauthorized',
  'forbidden',
  'not found',
  'method not allowed',
  'not acceptable',
  'request timeout',
  'conflict',
  'gone',
  'length required',
  'precondition failed',
  'payload too large',
  'uri too long',
  'unsupported media type',
  'range not satisfiable',
  'expectation failed',
  'unprocessable entity',
  'too many requests',
  'internal server error',
  'not implemented',
  'bad gateway',
  'service unavailable',
  'gateway timeout',
  'http exception',
  'network error',
  'error',
]);

function isGenericErrorMessage(message?: string, code?: string): boolean {
  if (!message) {
    return true;
  }
  const trimmed = message
    .trim()
    .toLowerCase()
    .replace(/[.!?,]+$/, '');
  if (!trimmed || GENERIC_HTTP_MESSAGES.has(trimmed)) {
    return true;
  }
  if (code) {
    const normalizedCode = code.trim().toLowerCase();
    if (trimmed === normalizedCode || trimmed === normalizedCode.replace(/_/g, ' ')) {
      return true;
    }
  }
  if (/^http[_\s]?\d{3}/i.test(trimmed)) {
    return true;
  }
  if (/^request failed with status code/i.test(trimmed)) {
    return true;
  }
  // Chuỗi lỗi hạ tầng thô (driver S3/socket/DNS) không bao giờ được render ra UI.
  if (
    /econnrefused|enotfound|etimedout|econnreset|econnaborted|eai_again|socket hang up|connection refused|failed to fetch|timed out/i.test(
      trimmed,
    )
  ) {
    return true;
  }
  if (trimmed.startsWith('axioserror:')) {
    return true;
  }
  return false;
}

export function getApiErrorMessage(error: unknown, options: ApiErrorMessageOptions = {}): string {
  const apiError = normalizeApiError(error);

  if (apiError.code === 'CYCLE_DELETE_REQUIRES_PROGRAM_DELETE') {
    return formatCycleDeleteBlockedMessage(apiError.payload, apiError.message);
  }

  if (apiError.code === 'PROGRAM_DELETE_BLOCKED') {
    return formatProgramDeleteBlockedMessage(apiError.payload, apiError.message);
  }

  if (apiError.code === 'SCORING_RULE_SET_VERSION_DELETE_BLOCKED') {
    return formatScoringVersionDeleteBlockedMessage(apiError.payload, apiError.message);
  }

  if (apiError.message && !isGenericErrorMessage(apiError.message, apiError.code)) {
    return apiError.message;
  }

  const codeMessage = ERROR_MESSAGES[apiError.code];

  if (codeMessage) {
    return codeMessage;
  }

  // Chuỗi chung chung/infra thô rơi tiếp xuống nhánh theo status để nhận
  // thông báo tiếng Việt, thay vì trả nguyên văn chuỗi kỹ thuật ra UI.
  if (apiError.message && !isGenericErrorMessage(apiError.message, apiError.code)) {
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
