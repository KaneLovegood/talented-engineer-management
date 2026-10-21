/**
 * Centralized error translator for backend exceptions.
 * Converts class-validator, NestJS, and Mongo English error messages into accurate, user-friendly Vietnamese.
 */

const VALIDATION_PATTERNS: Array<{ pattern: RegExp; replace: (...args: string[]) => string }> = [
  {
    pattern: /^([a-zA-Z0-9_.]+) should not be empty$/i,
    replace: (_, field) => `Trường "${field}" không được để trống.`,
  },
  {
    pattern: /^([a-zA-Z0-9_.]+) must be an email$/i,
    replace: (_, field) => `Địa chỉ email "${field}" không đúng định dạng.`,
  },
  {
    pattern: /^([a-zA-Z0-9_.]+) must be a string$/i,
    replace: (_, field) => `Trường "${field}" phải là chuỗi văn bản.`,
  },
  {
    pattern: /^([a-zA-Z0-9_.]+) must be a number(?: conforming to the specified constraints)?$/i,
    replace: (_, field) => `Trường "${field}" phải là số hợp lệ.`,
  },
  {
    pattern: /^([a-zA-Z0-9_.]+) must be an integer number$/i,
    replace: (_, field) => `Trường "${field}" phải là số nguyên hợp lệ.`,
  },
  {
    pattern: /^([a-zA-Z0-9_.]+) must be a boolean value$/i,
    replace: (_, field) => `Trường "${field}" phải là giá trị đúng/sai (boolean).`,
  },
  {
    pattern: /^([a-zA-Z0-9_.]+) must be longer than or equal to (\d+) characters$/i,
    replace: (_, field, min) => `Độ dài trường "${field}" tối thiểu ${min} ký tự.`,
  },
  {
    pattern: /^([a-zA-Z0-9_.]+) must be shorter than or equal to (\d+) characters$/i,
    replace: (_, field, max) => `Độ dài trường "${field}" tối đa ${max} ký tự.`,
  },
  {
    pattern: /^([a-zA-Z0-9_.]+) must be a valid ISO 8601 date string$/i,
    replace: (_, field) =>
      `Thời gian trường "${field}" không đúng định dạng ngày tháng (ISO 8601).`,
  },
  {
    pattern: /^([a-zA-Z0-9_.]+) must match (.+) regular expression$/i,
    replace: (_, field) => `Trường "${field}" không đúng định dạng theo quy định.`,
  },
  {
    pattern: /^([a-zA-Z0-9_.]+) must be one of the following values: (.+)$/i,
    replace: (_, field, values) => `Trường "${field}" phải là một trong các giá trị: ${values}.`,
  },
  {
    pattern: /^property ([a-zA-Z0-9_.]+) should not exist$/i,
    replace: (_, field) => `Thuộc tính "${field}" không được phép gửi lên.`,
  },
  {
    pattern: /^each value in ([a-zA-Z0-9_.]+) must be (.+)$/i,
    replace: (_, field, cond) => `Mỗi giá trị trong danh sách "${field}" phải hợp lệ (${cond}).`,
  },
];

const STANDARD_HTTP_MESSAGES: Record<string, string> = {
  forbidden: 'Bạn không có quyền thực hiện thao tác hoặc truy cập tài nguyên này.',
  'forbidden resource': 'Bạn không có quyền thực hiện thao tác hoặc truy cập tài nguyên này.',
  unauthorized: 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.',
  'bad request': 'Yêu cầu không hợp lệ. Vui lòng kiểm tra lại thông tin gửi lên.',
  'not found': 'Không tìm thấy tài nguyên yêu cầu trên máy chủ.',
  conflict: 'Dữ liệu bị xung đột hoặc đã tồn tại trong hệ thống.',
  'payload too large': 'Dung lượng tệp hoặc dữ liệu gửi lên vượt quá giới hạn cho phép.',
  'unsupported media type': 'Định dạng tệp hoặc dữ liệu không được hỗ trợ.',
  'too many requests': 'Bạn thao tác quá thường xuyên. Vui lòng thử lại sau ít phút.',
  'internal server error': 'Đã xảy ra lỗi nội bộ hệ thống máy chủ.',
};

export function translateValidationMessage(msg: string): string {
  if (!msg || typeof msg !== 'string') {
    return 'Dữ liệu cung cấp không hợp lệ.';
  }

  const trimmed = msg.trim();
  for (const { pattern, replace } of VALIDATION_PATTERNS) {
    const match = trimmed.match(pattern);
    if (match) {
      return replace(...match);
    }
  }

  const lower = trimmed.toLowerCase();
  if (STANDARD_HTTP_MESSAGES[lower]) {
    return STANDARD_HTTP_MESSAGES[lower];
  }

  if (/^cannot (get|post|put|patch|delete) /i.test(trimmed)) {
    return `Đường dẫn API hoặc tài nguyên không tồn tại (${trimmed}).`;
  }

  return trimmed;
}

export function translateValidationMessages(messages: unknown): string {
  if (Array.isArray(messages)) {
    return messages
      .filter((m): m is string => typeof m === 'string')
      .map(translateValidationMessage)
      .join('; ');
  }

  if (typeof messages === 'string') {
    return translateValidationMessage(messages);
  }

  return 'Yêu cầu không hợp lệ hoặc dữ liệu không đáp ứng quy chuẩn.';
}
