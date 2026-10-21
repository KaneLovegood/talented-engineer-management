/**
 * Intelligent error translator and generic-message detector for Frontend.
 * Intercepts technical or English server messages and translates them into friendly Vietnamese.
 */

const VIETNAMESE_REGEX = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

const ENGLISH_VALIDATION_RULES: Array<{ pattern: RegExp; replace: (...args: string[]) => string }> =
  [
    {
      pattern: /^([a-zA-Z0-9_.]+) should not be empty$/i,
      replace: (_, f) => `Trường "${f}" không được để trống.`,
    },
    {
      pattern: /^([a-zA-Z0-9_.]+) must be an email$/i,
      replace: (_, f) => `Địa chỉ email "${f}" không đúng định dạng.`,
    },
    {
      pattern: /^([a-zA-Z0-9_.]+) must be a string$/i,
      replace: (_, f) => `Trường "${f}" phải là chuỗi văn bản.`,
    },
    {
      pattern: /^([a-zA-Z0-9_.]+) must be a number(?: conforming to the specified constraints)?$/i,
      replace: (_, f) => `Trường "${f}" phải là số hợp lệ.`,
    },
    {
      pattern: /^([a-zA-Z0-9_.]+) must be an integer number$/i,
      replace: (_, f) => `Trường "${f}" phải là số nguyên hợp lệ.`,
    },
    {
      pattern: /^([a-zA-Z0-9_.]+) must be a boolean value$/i,
      replace: (_, f) => `Trường "${f}" phải là giá trị đúng/sai (boolean).`,
    },
    {
      pattern: /^([a-zA-Z0-9_.]+) must be longer than or equal to (\d+) characters$/i,
      replace: (_, f, min) => `Độ dài trường "${f}" tối thiểu ${min} ký tự.`,
    },
    {
      pattern: /^([a-zA-Z0-9_.]+) must be shorter than or equal to (\d+) characters$/i,
      replace: (_, f, max) => `Độ dài trường "${f}" tối đa ${max} ký tự.`,
    },
    {
      pattern: /^([a-zA-Z0-9_.]+) must be a valid ISO 8601 date string$/i,
      replace: (_, f) => `Thời gian trường "${f}" không đúng định dạng ngày tháng (ISO 8601).`,
    },
    {
      pattern: /^property ([a-zA-Z0-9_.]+) should not exist$/i,
      replace: (_, f) => `Thuộc tính "${f}" không được phép gửi lên.`,
    },
    {
      pattern: /^each value in ([a-zA-Z0-9_.]+) must be (.+)$/i,
      replace: (_, f, cond) => `Mỗi giá trị trong danh sách "${f}" phải hợp lệ (${cond}).`,
    },
  ];

const ENGLISH_SERVER_MESSAGES: Record<string, string> = {
  'forbidden resource': 'Bạn không có quyền thực hiện thao tác hoặc truy cập tài nguyên này.',
  forbidden: 'Bạn không có quyền thực hiện thao tác này.',
  unauthorized: 'Vui lòng đăng nhập lại để tiếp tục.',
  'bad request': 'Yêu cầu không hợp lệ. Vui lòng kiểm tra lại.',
  'not found': 'Không tìm thấy tài nguyên yêu cầu.',
  'internal server error': 'Máy chủ đang gặp sự cố. Vui lòng thử lại sau.',
  'invalid credentials': 'Thông tin đăng nhập không chính xác.',
  'user not found': 'Không tìm thấy tài khoản người dùng.',
  'email already exists': 'Địa chỉ email đã được sử dụng.',
  'token expired': 'Mã xác thực hoặc phiên đăng nhập đã hết hạn.',
  'network error': 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng.',
  'request timeout': 'Hết thời gian chờ phản hồi từ máy chủ.',
  'service unavailable': 'Dịch vụ tạm thời không khả dụng. Vui lòng thử lại sau.',
};

export function isVietnameseText(text?: string): boolean {
  if (!text) {
    return false;
  }
  return VIETNAMESE_REGEX.test(text);
}

export function translateSingleEnglishMessage(trimmed: string): string | undefined {
  if (isVietnameseText(trimmed)) {
    return trimmed;
  }

  const lower = trimmed.toLowerCase().replace(/[.!?,]+$/, '');
  if (ENGLISH_SERVER_MESSAGES[lower]) {
    return ENGLISH_SERVER_MESSAGES[lower];
  }

  // Kiểm tra chuỗi validation class-validator
  for (const { pattern, replace } of ENGLISH_VALIDATION_RULES) {
    const match = trimmed.match(pattern);
    if (match) {
      return replace(...match);
    }
  }

  // Kiểm tra lỗi hạ tầng kĩ thuật
  if (
    /econnrefused|enotfound|etimedout|econnreset|econnaborted|eai_again|socket hang up|connection refused|failed to fetch/i.test(
      trimmed,
    )
  ) {
    return 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra mạng hoặc thử lại sau.';
  }

  if (/^cannot (get|post|put|patch|delete) /i.test(trimmed)) {
    return 'Đường dẫn yêu cầu không tồn tại trên hệ thống.';
  }

  return undefined;
}

export function translateEnglishServerMessage(message?: string): string | undefined {
  if (!message || typeof message !== 'string') {
    return undefined;
  }

  const trimmed = message.trim();
  if (!trimmed) {
    return undefined;
  }

  // Nếu chuỗi chứa nhiều thông điệp ghép nối bằng dấu chấm phẩy
  if (trimmed.includes(';')) {
    const parts = trimmed
      .split(';')
      .map((p) => p.trim())
      .filter(Boolean);
    const translatedParts = parts.map((part) => translateSingleEnglishMessage(part) ?? part);
    return translatedParts.join('; ');
  }

  return translateSingleEnglishMessage(trimmed);
}
