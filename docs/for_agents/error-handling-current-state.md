# Error Handling Architecture

This document specifies the system-wide conventions for managing, propagating, and presenting API error codes between the NestJS backend and React frontend.

---

## 1. Backend (NestJS)

The backend handles exceptions using NestJS built-in exceptions combined with structured business-specific error codes.

### A. Standard HTTP Exceptions
For generic HTTP errors where no specific frontend business logic or specific error message mapping is required, throw standard NestJS exceptions directly:
* **Example:**
  ```typescript
  throw new NotFoundException('Không tìm thấy tài khoản người dùng.');
  ```
  *(Source Reference: [`users.service.ts`](file:///d:/HOC/NAM4/KHOA-LUAN/talented-engineer-management/backend/src/users/users.service.ts#L111))*

### B. Structured Business Exceptions
For business-specific errors that need custom messaging or custom handling on the frontend, throw a structured NestJS exception (typically `ConflictException` or `BadRequestException`) containing a payload with a `code` (uppercase snake_case string) and a `message` (fallback human-readable string):
* **HTTP Response Payload Structure:**
  ```json
  {
    "statusCode": 409,
    "code": "ACHIEVEMENT_LOCKED",
    "message": "Thành tích không còn ở trạng thái có thể chỉnh sửa."
  }
  ```
* **Implementation Pattern:**
  ```typescript
  throw new ConflictException({
    code: 'YOUR_BUSINESS_CODE',
    message: 'Fallback error message here.',
  });
  ```
  *(Source Reference: [`achievement-edit-policy.service.ts`](file:///d:/HOC/NAM4/KHOA-LUAN/talented-engineer-management/backend/src/achievements/services/achievement-edit-policy.service.ts#L43-L46))*

---

## 2. Frontend (React)

The React frontend uses Axios for API requests and processes errors through centralized helpers in [`api-error.ts`](file:///d:/HOC/NAM4/KHOA-LUAN/talented-engineer-management/frontend/src/lib/api-error.ts).

### A. Normalizing API Errors (`normalizeApiError`)
The `normalizeApiError` function transforms Axios/network errors into a standard `ApiError` interface:
```typescript
export interface ApiError {
  code: string;
  fieldErrors?: Record<string, string>;
  retryAfterSeconds?: number;
  status: number;
}
```
* **Parsing Flow:**
  1. Non-Axios errors map to code `'UNKNOWN_ERROR'`.
  2. Network-level errors or empty responses map to code `'NETWORK_ERROR'`.
  3. If the backend response contains a custom `code` field, it is used (case-normalized to uppercase).
  4. If no custom `code` is present, it generates a code based on the HTTP status code (e.g. `'HTTP_404'`).

### B. Business Error Translation (`ERROR_MESSAGES`)
Known business codes are mapped to localized Vietnamese messages in the `ERROR_MESSAGES` map:
```typescript
const ERROR_MESSAGES: Record<string, string> = {
  ACHIEVEMENT_LOCKED: 'Thành tích đang được sử dụng trong hồ sơ nên không thể thay đổi.',
  APPLICATION_ALREADY_SUBMITTED: 'Hồ sơ đã được nộp và không thể chỉnh sửa.',
  AUTH_INVALID_CREDENTIALS: 'Thông tin đăng nhập không chính xác.',
  AUTH_SESSION_EXPIRED: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  FILE_TOO_LARGE: 'Tệp tải lên vượt quá dung lượng cho phép.',
  NETWORK_ERROR: 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng.',
  PROGRAM_CODE_EXISTS: 'Mã chương trình đã tồn tại.',
  SCORING_RULE_SET_DELETE_BLOCKED: 'Bộ tiêu chí đã từng được công bố hoặc có dữ liệu liên kết nên không thể xóa vĩnh viễn.',
  UNKNOWN_ERROR: 'Đã xảy ra lỗi. Vui lòng thử lại.',
};
```

### C. Displaying User-friendly Errors (`getApiErrorMessage`)
To get the UI-safe display message from an error, invoke `getApiErrorMessage(error, options)`:
1. Returns the mapped message from `ERROR_MESSAGES` if matching the error `code`.
2. Falls back to matching the HTTP status code from `options.statusMessages`.
3. Handles `429 Too Many Requests` dynamically by extracting wait time from `retry-after` header.
4. Falls back to static defaults based on HTTP Status Codes:
   * **400 / 422**: `"Dữ liệu chưa hợp lệ. Vui lòng kiểm tra lại."`
   * **401**: `"Thông tin đăng nhập hoặc phiên làm việc không còn hợp lệ."`
   * **403**: `"Bạn không có quyền thực hiện thao tác này."`
   * **404**: `"Không tìm thấy dữ liệu cần xử lý."`
   * **409**: `"Dữ liệu đã thay đổi hoặc đang bị xung đột."`
   * **500+**: `"Máy chủ đang gặp sự cố. Vui lòng thử lại sau."`

---

## 3. Workflow for Adding New Error Codes

When introducing new domain errors:

1. **Backend Integration:**
   * Determine the appropriate NestJS exception.
   * Throw the exception with a structured payload:
     ```typescript
     throw new ConflictException({
       code: 'YOUR_NEW_ERROR_CODE',
       message: 'Technical/fallback message'
     });
     ```

2. **Frontend Integration:**
   * Open [`api-error.ts`](file:///d:/HOC/NAM4/KHOA-LUAN/talented-engineer-management/frontend/src/lib/api-error.ts).
   * Register the new code in `ERROR_MESSAGES` with its localized Vietnamese description:
     ```typescript
     YOUR_NEW_ERROR_CODE: 'Vietnamese user-friendly translation here.',
     ```
   * Catch the error and pass it to `getApiErrorMessage(error)` in the component/toast handler.
