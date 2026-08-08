---
name: nextjs-nestjs-sonner-notification
description: >
  Guidelines for designing, implementing, reviewing, and refactoring
  notifications/toasts in applications using Next.js, NestJS, and Sonner
  from shadcn/ui. Use this skill whenever adding API error handling,
  success/error notifications, form validation feedback, Axios/fetch
  interceptors, mutations, uploads, CRUD operations, or notification helpers.
---

# Next.js + NestJS + Sonner Notification Skill

## Purpose

Apply consistent notification and error-handling patterns for applications using:

- Next.js / React
- NestJS
- Sonner from shadcn/ui
- Axios or Fetch
- React Hook Form or similar form libraries

The primary goals are:

- Avoid duplicate notifications
- Prevent technical backend messages from leaking into the UI
- Separate backend responsibilities from frontend presentation
- Avoid excessive toast usage
- Make notifications easy to maintain and internationalize
- Keep validation errors close to the affected fields
- Make async/loading notifications reliable

---

# Core Principles

## 1. Toast is temporary UI feedback

Use toast only for short-lived feedback about actions or system state.

Good use cases:

- Create succeeded
- Update failed
- Delete succeeded
- Upload completed
- Import/export completed
- Network connection failed
- Session expired
- Background operation completed

Avoid toast for:

- Individual field validation
- Long content
- Information users need to reference later
- Confirmation dialogs
- Serious errors requiring explicit action
- Normal navigation or data-loading events

Example of bad validation:

```tsx
if (!email) {
  toast.error("Email không được để trống");
}
```

Prefer inline validation:

```tsx
<Input {...register("email")} />

{errors.email && (
  <p className="text-sm text-destructive">
    {errors.email.message}
  </p>
)}
```

---

# Backend Responsibilities

## 2. NestJS must not decide how the frontend displays notifications

The backend must not return UI-specific properties such as:

```json
{
  "success": true,
  "showToast": true,
  "toastType": "success",
  "toastMessage": "Tạo người dùng thành công"
}
```

Avoid fields such as:

- `showToast`
- `toastMessage`
- `toastType`
- `notification`
- `notificationType`

unless notification configuration is genuinely part of the domain.

The backend should return domain/API information.

Example:

```json
{
  "data": {
    "id": 123
  }
}
```

The frontend decides whether feedback is necessary:

```tsx
await createUser(data);

toast.success("Tạo người dùng thành công");
```

---

## 3. Backend errors should expose stable error codes

Do not make the frontend depend primarily on human-readable backend messages.

Avoid:

```ts
throw new ConflictException("Email already exists");
```

combined with:

```tsx
toast.error(error.response.data.message);
```

This creates unnecessary coupling between backend wording and frontend UX.

Prefer a stable error code:

```ts
throw new ConflictException({
  code: "EMAIL_ALREADY_EXISTS",
  message: "Email already exists",
});
```

Recommended API error shape:

```ts
interface ApiErrorResponse {
  statusCode: number;
  code?: string;
  message?: string | string[];
  timestamp?: string;
  path?: string;
}
```

Responsibilities:

```text
statusCode → HTTP semantics
code       → application/business semantics
message    → developer/debugging context
```

The frontend should derive user-facing text from `code`.

---

# Frontend Error Mapping

## 4. Never rely entirely on backend `message`

Avoid:

```tsx
toast.error(error.response.data.message);
```

Problems:

- Backend wording changes UI behavior
- Difficult to internationalize
- Technical information may leak
- Backend messages may be written for developers
- Validation messages may be arrays
- Different endpoints may use inconsistent wording

Prefer:

```ts
export const ERROR_MESSAGES: Record<string, string> = {
  EMAIL_ALREADY_EXISTS: "Email này đã được sử dụng",
  USER_NOT_FOUND: "Không tìm thấy người dùng",
  INVALID_AMOUNT: "Số tiền phải lớn hơn 0",
  UNAUTHORIZED: "Phiên đăng nhập đã hết hạn",
};
```

Then:

```ts
export function getErrorMessage(error: ApiError) {
  return (
    ERROR_MESSAGES[error.code] ??
    "Đã xảy ra lỗi. Vui lòng thử lại."
  );
}
```

Usage:

```tsx
try {
  await createUser(data);

  toast.success("Tạo người dùng thành công");
} catch (error) {
  toast.error(getErrorMessage(error));
}
```

---

## 5. Do not use HTTP status alone for business notifications

Avoid:

```tsx
if (status === 400) {
  toast.error("Dữ liệu không hợp lệ");
}
```

A `400` response can represent many different domain errors:

```text
INVALID_EMAIL
INVALID_DATE
INVALID_AMOUNT
INVALID_PASSWORD
INVALID_FILE
INVALID_STATE
```

Use both:

```text
HTTP status
+
business error code
```

Example backend:

```ts
throw new BadRequestException({
  code: "INVALID_AMOUNT",
  message: "Amount must be greater than zero",
});
```

Frontend:

```tsx
switch (error.code) {
  case "INVALID_AMOUNT":
    toast.error("Số tiền phải lớn hơn 0");
    break;

  default:
    toast.error("Dữ liệu không hợp lệ");
}
```

HTTP status should mainly classify the error.

Business codes should determine application-specific behavior.

---

# Prevent Duplicate Toasts

## 6. Every error should have one notification owner

One of the most common mistakes is handling the same error at multiple layers.

Bad:

```tsx
try {
  await createUser();
} catch {
  toast.error("Có lỗi xảy ra");
}
```

while an Axios interceptor also does:

```ts
axios.interceptors.response.use(
  response => response,
  error => {
    toast.error("Có lỗi xảy ra");

    return Promise.reject(error);
  },
);
```

Result:

```text
Có lỗi xảy ra
Có lỗi xảy ra
```

Define ownership explicitly.

Recommended rule:

```text
Interceptor
    ↓
System / infrastructure errors

Component / Hook / Mutation
    ↓
Business / feature errors
```

Example interceptor:

```ts
axios.interceptors.response.use(
  response => response,
  error => {
    if (!error.response) {
      toast.error("Không thể kết nối đến máy chủ");
    }

    return Promise.reject(error);
  },
);
```

Feature:

```tsx
try {
  await createUser(data);
} catch (error) {
  if (isApiError(error) && error.status === 409) {
    toast.error("Email đã tồn tại");
  }
}
```

Do not display the same error at both layers.

---

# React / Next.js Rules

## 7. Never call toast during render

Bad:

```tsx
if (error) {
  toast.error("Có lỗi xảy ra");
}
```

Rendering must remain free of notification side effects.

A rerender may cause repeated toasts.

Prefer event handlers:

```tsx
const handleSubmit = async () => {
  try {
    await submit();
  } catch {
    toast.error("Có lỗi xảy ra");
  }
};
```

If notification genuinely depends on state:

```tsx
useEffect(() => {
  if (!error) {
    return;
  }

  toast.error("Có lỗi xảy ra");
}, [error]);
```

Before using `useEffect`, check whether the toast can instead be triggered where the operation occurs.

---

## 8. Be careful with React Strict Mode and repeated effects

Development mode may expose duplicate side effects more easily.

Do not solve duplicated toast issues by blindly disabling React Strict Mode.

Instead inspect:

- Toast called during render
- `useEffect` dependencies
- Mutation callbacks
- Interceptors
- Parent and child components both handling errors
- Server action and client component both showing feedback
- Query/mutation global callbacks
- Repeated event registration

Fix ownership and side effects at the source.

---

# Async Operations

## 9. Prefer one toast lifecycle per async action

Avoid:

```tsx
toast("Đang upload...");
toast("Upload 50%");
toast("Upload 80%");
toast.success("Upload thành công");
```

Unless progress notifications are genuinely useful, do not create multiple independent toasts for one operation.

Prefer Sonner's promise API:

```tsx
toast.promise(uploadFile(file), {
  loading: "Đang tải lên...",
  success: "Tải lên thành công",
  error: "Tải lên thất bại",
});
```

This keeps the notification lifecycle attached to the operation.

---

## 10. Never leave loading toasts unresolved

Bad:

```tsx
toast.loading("Đang xử lý...");

await api();
```

If the operation fails unexpectedly, the loading toast may remain indefinitely.

If manual control is required:

```tsx
const toastId = toast.loading("Đang xử lý...");

try {
  await api();

  toast.success("Hoàn tất", {
    id: toastId,
  });
} catch (error) {
  toast.error("Thất bại", {
    id: toastId,
  });
}
```

Prefer:

```tsx
toast.promise(api(), {
  loading: "Đang xử lý...",
  success: "Hoàn tất",
  error: "Thất bại",
});
```

when custom lifecycle behavior is unnecessary.

---

# Technical Error Handling

## 11. Never expose raw technical errors directly to users

Avoid:

```tsx
toast.error(error.message);
```

Possible UI output:

```text
Request failed with status code 500
```

or:

```text
Cannot read properties of undefined
```

Instead show user-oriented feedback:

```tsx
toast.error(
  "Không thể thực hiện thao tác. Vui lòng thử lại.",
);
```

Log technical details separately:

```ts
console.error(error);
```

In production, errors may be sent to:

- Sentry
- OpenTelemetry
- Datadog
- LogRocket
- Application logging infrastructure

User-facing messages and developer diagnostics are separate concerns.

---

# Validation

## 12. Field validation errors belong to the form

NestJS with `class-validator` may return:

```json
{
  "statusCode": 400,
  "message": [
    "email must be an email",
    "password must be longer than or equal to 8 characters"
  ],
  "error": "Bad Request"
}
```

Never do:

```tsx
error.response.data.message.forEach(message => {
  toast.error(message);
});
```

This can generate many notifications simultaneously.

Prefer mapping field-specific errors into the form.

Example:

```tsx
setError("email", {
  type: "server",
  message: "Email không hợp lệ",
});
```

```tsx
setError("password", {
  type: "server",
  message: "Mật khẩu phải có ít nhất 8 ký tự",
});
```

An optional summary toast may be used:

```tsx
toast.error("Vui lòng kiểm tra lại thông tin");
```

but often it is unnecessary when the form clearly displays the errors.

---

# Toast Frequency

## 13. Do not toast successful normal UI interactions

Avoid notifications such as:

```text
Tải dữ liệu thành công
Tìm kiếm thành công
Lọc thành công
Chuyển trang thành công
Đã tải danh sách
Đã mở trang
```

These actions normally provide visible feedback through the UI itself.

Default recommendations:

```text
Create      → toast
Update      → toast
Delete      → toast
Import      → toast
Upload      → toast
Export      → optional toast
Login       → depends on UX

Fetch list  → no toast
Search      → no toast
Pagination  → no toast
Filter      → no toast
Sort        → no toast
Navigation  → no toast
```

Use a success toast primarily when:

- Data was changed
- The operation was asynchronous
- Completion is otherwise not obvious
- Confirmation improves user confidence

---

# Confirmation Is Not a Toast

## 14. Never use toast as destructive-action confirmation

Bad pattern:

```tsx
toast("Bạn có chắc muốn xóa?");
```

Confirmation requires explicit user interaction.

Use:

- AlertDialog
- Dialog
- Confirmation modal

Example flow:

```text
Click Delete
    ↓
AlertDialog
    ↓
User confirms
    ↓
DELETE request
    ↓
toast.success("Đã xóa")
```

---

# Recommended Architecture

Use the following separation:

```text
┌────────────────────────────┐
│           NestJS           │
│                            │
│ HTTP status                │
│ Business error code        │
│ Developer message          │
└─────────────┬──────────────┘
              │
              ▼
┌────────────────────────────┐
│      HTTP Client Layer     │
│     Axios / Fetch          │
│                            │
│ Normalize transport errors │
└─────────────┬──────────────┘
              │
              ▼
┌────────────────────────────┐
│       Error Mapper         │
│                            │
│ code → UI/i18n message     │
└─────────────┬──────────────┘
              │
              ▼
┌────────────────────────────┐
│ Component / Hook / Mutation│
│                            │
│ Determines notification    │
└─────────────┬──────────────┘
              │
              ▼
┌────────────────────────────┐
│           Sonner           │
│                            │
│ toast.success/error/...    │
└────────────────────────────┘
```

---

# Recommended Error Model

Frontend:

```ts
export interface ApiError {
  status: number;
  code?: string;
  message?: string;
  fieldErrors?: Record<string, string>;
}
```

Normalize Axios errors in one place:

```ts
import axios from "axios";

export function normalizeApiError(error: unknown): ApiError {
  if (!axios.isAxiosError(error)) {
    return {
      status: 0,
      code: "UNKNOWN_ERROR",
    };
  }

  const response = error.response;

  if (!response) {
    return {
      status: 0,
      code: "NETWORK_ERROR",
    };
  }

  return {
    status: response.status,
    code: response.data?.code,
    message: response.data?.message,
    fieldErrors: response.data?.fieldErrors,
  };
}
```

---

# Error Message Mapper

Centralize business error messages.

```ts
export const ERROR_MESSAGES = {
  EMAIL_ALREADY_EXISTS: "Email này đã được sử dụng",
  USER_NOT_FOUND: "Không tìm thấy người dùng",
  INVALID_AMOUNT: "Số tiền phải lớn hơn 0",
  NETWORK_ERROR: "Không thể kết nối đến máy chủ",
  UNAUTHORIZED: "Phiên đăng nhập đã hết hạn",
} satisfies Record<string, string>;
```

Helper:

```ts
export function getApiErrorMessage(error: ApiError): string {
  if (error.code && ERROR_MESSAGES[error.code]) {
    return ERROR_MESSAGES[error.code];
  }

  switch (error.status) {
    case 401:
      return "Phiên đăng nhập đã hết hạn";

    case 403:
      return "Bạn không có quyền thực hiện thao tác này";

    case 404:
      return "Không tìm thấy dữ liệu";

    case 500:
      return "Máy chủ đang gặp sự cố. Vui lòng thử lại sau";

    default:
      return "Đã xảy ra lỗi. Vui lòng thử lại";
  }
}
```

Error code should take precedence over generic HTTP-status wording.

---

# Notification Abstraction

## 15. Avoid scattering raw Sonner calls throughout a large codebase

For small applications, direct usage is acceptable:

```tsx
toast.success("Tạo thành công");
```

For medium or large applications, introduce a notification abstraction.

Example:

```ts
import { toast } from "sonner";

export const notification = {
  success(message: string) {
    toast.success(message);
  },

  error(message: string) {
    toast.error(message);
  },

  info(message: string) {
    toast.info(message);
  },

  warning(message: string) {
    toast.warning(message);
  },
};
```

Then:

```tsx
notification.success("Tạo người dùng thành công");
```

This makes it easier to later change:

- Sonner
- Default duration
- Position
- Styling
- i18n
- Logging
- Accessibility behavior

Do not create an abstraction that simply adds unnecessary indirection in a small project.

---

# API Error Notification Helper

For repetitive API errors:

```ts
export function notifyApiError(error: unknown) {
  const apiError = normalizeApiError(error);

  notification.error(
    getApiErrorMessage(apiError),
  );
}
```

Usage:

```tsx
try {
  await updateUser(data);

  notification.success(
    "Cập nhật người dùng thành công",
  );
} catch (error) {
  notifyApiError(error);
}
```

Do not use this generic helper when a feature requires special error behavior.

Example:

```tsx
try {
  await createUser(data);
} catch (error) {
  const apiError = normalizeApiError(error);

  if (apiError.code === "EMAIL_ALREADY_EXISTS") {
    form.setError("email", {
      type: "server",
      message: "Email này đã được sử dụng",
    });

    return;
  }

  notifyApiError(apiError);
}
```

Field-specific errors should remain field-specific.

---

# Interceptor Rules

Axios interceptors should focus on cross-cutting infrastructure behavior.

Reasonable interceptor responsibilities:

- Normalize token expiration
- Refresh authentication
- Detect network failure
- Global maintenance state
- Log unexpected 5xx errors
- Attach headers
- Normalize API errors

Avoid using interceptors for every business error.

Bad:

```ts
if (error.response?.status === 409) {
  toast.error("Dữ liệu đã tồn tại");
}
```

A `409` could mean:

- Email already exists
- Username already exists
- Version conflict
- Duplicate request
- Resource state conflict

The feature layer usually has more context.

---

# Recommended Ownership Matrix

| Situation | Owner |
|---|---|
| Network unavailable | HTTP/client layer |
| Server unreachable | HTTP/client layer |
| Token expired | Auth layer |
| Forbidden action | Feature or auth layer |
| Email already exists | Form/feature |
| Invalid field | Form |
| Create succeeded | Feature |
| Update succeeded | Feature |
| Delete succeeded | Feature |
| Upload progress | Upload feature |
| Unexpected frontend error | Error boundary/logging |
| 500 API error | Feature or centralized fallback |

The same error should have only one user-facing owner.

---

# CRUD Guidelines

## Create

Usually show success feedback.

```tsx
await createUser(data);

toast.success("Tạo người dùng thành công");
```

## Update

Usually show success feedback when the change is not otherwise obvious.

```tsx
await updateUser(id, data);

toast.success("Cập nhật thành công");
```

## Delete

Require confirmation first.

```text
Confirm
→ Delete
→ Success toast
```

## Read/List

Normally no success toast.

Bad:

```tsx
await getUsers();

toast.success("Tải danh sách thành công");
```

## Search / Filter / Sort

Do not toast successful operations.

Use:

- loading state
- skeleton
- empty state
- result count
- disabled state

instead.

---

# Sonner Patterns

## Simple success

```tsx
toast.success("Lưu thành công");
```

## Simple failure

```tsx
toast.error("Không thể lưu dữ liệu");
```

## Promise lifecycle

```tsx
toast.promise(saveData(), {
  loading: "Đang lưu...",
  success: "Lưu thành công",
  error: "Không thể lưu dữ liệu",
});
```

## Replace existing loading toast

```tsx
const id = toast.loading("Đang xử lý...");

try {
  await process();

  toast.success("Hoàn tất", {
    id,
  });
} catch {
  toast.error("Xử lý thất bại", {
    id,
  });
}
```

Prefer replacement over stacking multiple notifications for one operation.

---

# Accessibility and UX

Notifications should:

- Be short
- Describe the result clearly
- Avoid unnecessary technical terminology
- Not contain critical information that disappears permanently
- Avoid excessive durations
- Avoid displaying several notifications simultaneously
- Use consistent wording

Prefer:

```text
Không thể xóa người dùng.
```

over:

```text
Error!
```

Prefer:

```text
Email này đã được sử dụng.
```

over:

```text
409 Conflict.
```

---

# Internationalization

Do not embed backend English messages directly into the UI.

Prefer error codes:

```text
EMAIL_ALREADY_EXISTS
```

and map them through the frontend translation layer:

```ts
t(`errors.${error.code}`)
```

Example locale:

```json
{
  "errors": {
    "EMAIL_ALREADY_EXISTS": "Email này đã được sử dụng",
    "USER_NOT_FOUND": "Không tìm thấy người dùng",
    "UNKNOWN_ERROR": "Đã xảy ra lỗi"
  }
}
```

This allows backend error semantics to remain stable while UI wording varies by locale.

---

# Agent Review Checklist

When reviewing code containing notifications, verify:

- Toast is not called during render
- Field validation is displayed near the field
- Backend does not control toast presentation
- Frontend does not expose raw backend messages
- Business errors use stable error codes
- HTTP status is not the only source of notification logic
- Interceptors do not duplicate component notifications
- A single operation does not produce unnecessary multiple toasts
- Loading toast always resolves or gets dismissed
- `toast.promise()` is considered for async operations
- Technical errors are logged instead of shown directly
- Fetch/search/filter/pagination do not show success toasts
- Delete confirmation uses a dialog instead of toast
- Notification wording is user-oriented
- Notification responsibilities have a clear owner
- Repetitive mappings/helpers are centralized where appropriate
- i18n compatibility is preserved

---

# Agent Refactoring Rules

When encountering code such as:

```tsx
toast.error(error.response.data.message);
```

prefer refactoring toward:

```tsx
const apiError = normalizeApiError(error);

toast.error(
  getApiErrorMessage(apiError),
);
```

When encountering:

```tsx
messages.forEach(message => {
  toast.error(message);
});
```

prefer:

```tsx
applyServerValidationErrors(messages);
```

or a single summary message when field mapping is impossible.

When encountering both interceptor and component notifications for the same request, remove one based on responsibility.

When encountering:

```tsx
if (error) {
  toast.error(...);
}
```

inside the component body, move the side effect into:

- the triggering event
- mutation callbacks
- or a properly controlled effect

When encountering several toast calls representing one async lifecycle, consider replacing them with:

```tsx
toast.promise(...)
```

or one toast updated through a stable `id`.

---

# Decision Tree

Before adding a toast, ask:

```text
Did an action occur?
        │
        ├── No
        │    └── Usually no toast
        │
        └── Yes
             │
             ▼
Does the user already see the result clearly?
             │
             ├── Yes
             │    └── Usually no toast
             │
             └── No
                  │
                  ▼
Is this field-specific validation?
                  │
                  ├── Yes
                  │    └── Inline error
                  │
                  └── No
                       │
                       ▼
Does the user need to act on it?
                       │
                       ├── Yes
                       │    └── Persistent UI/Dialog
                       │
                       └── No
                            │
                            ▼
                           Toast
```

---

# Default Agent Behavior

When generating new code:

1. Keep NestJS responses UI-agnostic.
2. Add business `code` values for domain errors.
3. Normalize API errors in the frontend.
4. Map error codes to frontend/i18n messages.
5. Keep validation errors inline.
6. Use toast only for transient action feedback.
7. Prefer one notification per operation.
8. Prefer `toast.promise()` for simple asynchronous lifecycles.
9. Never display raw technical exceptions.
10. Ensure each notification has exactly one ownership layer.

When modifying an existing project, follow its established architecture unless it violates these rules or introduces duplicate/unsafe notification behavior.

Do not introduce a notification abstraction solely for architectural purity. Add abstractions when they reduce duplication, improve consistency, or support future requirements such as i18n.