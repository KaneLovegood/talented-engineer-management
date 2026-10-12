/** Các trạng thái đã có quyết định (tab "Đã duyệt"), đồng bộ với frontend. */
export const DECIDED_APPLICATION_STATUSES = [
  'NEEDS_SUPPLEMENT',
  'APPROVED',
  'REJECTED',
  'CLASS_ASSIGNED',
  'CONTINUED',
  'COMPLETED',
];

/**
 * Trạng thái minh chứng của một tiêu chí trong bộ lọc server-side, đồng bộ
 * với frontend. NOT_SUBMITTED = hồ sơ chưa nộp minh chứng cho tiêu chí đó.
 */
export const CRITERION_REVIEW_STATUSES = [
  'PENDING',
  'APPROVED',
  'REJECTED',
  'NEEDS_SUPPLEMENT',
  'NOT_SUBMITTED',
];

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function encodePageCursor(payload: { v: unknown; id: string }): string {
  return Buffer.from(JSON.stringify(payload)).toString('base64url');
}

export function decodePageCursor(cursor: string): { v: unknown; id: string } | null {
  try {
    const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as {
      v?: unknown;
      id?: unknown;
    };
    if (!parsed || typeof parsed.id !== 'string' || !('v' in parsed)) {
      return null;
    }
    return { v: parsed.v, id: parsed.id };
  } catch {
    return null;
  }
}

/**
 * Chuẩn hóa mã tiêu chí từ query: uppercase + whitelist ký tự để không bao
 * giờ lọt regex/NoSQL injection xuống MongoDB. Không hợp lệ thì bỏ lọc.
 */
export function normalizeCriterionCode(value: unknown): string | null {
  const raw = typeof value === 'string' ? value.trim().toUpperCase() : '';
  return /^[A-Z0-9_-]{1,64}$/.test(raw) ? raw : null;
}
