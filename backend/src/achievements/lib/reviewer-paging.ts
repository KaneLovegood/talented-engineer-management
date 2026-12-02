/**
 * Các trạng thái đã có quyết định từ lần duyệt hiện tại (tab "Đã duyệt").
 * NEEDS_SUPPLEMENT chuyển sang tab "Đã duyệt" với nhãn "Cần bổ sung" sau khi
 * giảng viên bấm Duyệt xong và tự quay lại "Chưa duyệt" (PENDING) khi sinh viên
 * nộp lại. Đóng đợt vẫn dùng riêng PENDING_SUBMITTED_APPLICATION_STATUSES.
 */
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

/**
 * Mã trường thuộc tính trong sortBy `attr:<key>`: giữ nguyên hoa/thường
 * (khác mã tiêu chí), chỉ whitelist ký tự. Không hợp lệ thì bỏ sort.
 */
export function normalizeAttrKey(value: unknown): string | null {
  const raw = typeof value === 'string' ? value.trim() : '';
  return /^[A-Za-z0-9_.-]{1,64}$/.test(raw) ? raw : null;
}

/**
 * Lấy giá trị thuộc tính để sort: khớp đúng mã trước, rơi về khớp không phân
 * biệt hoa/thường (đồng bộ với cách dòng bảng hiển thị). Thiếu thì null.
 */
export function attrSortValueOf(
  attributes: Record<string, unknown> | undefined | null,
  key: string,
): unknown {
  if (!attributes || typeof attributes !== 'object') {
    return null;
  }
  if (Object.prototype.hasOwnProperty.call(attributes, key)) {
    return (attributes as Record<string, unknown>)[key] ?? null;
  }
  const lowerKey = key.toLowerCase();
  for (const attrKey of Object.keys(attributes)) {
    if (attrKey.toLowerCase() === lowerKey) {
      return (attributes as Record<string, unknown>)[attrKey] ?? null;
    }
  }
  return null;
}

function toAttrNumber(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isNaN(value) ? null : value;
  }
  if (typeof value === 'string' && value.trim() !== '' && !Number.isNaN(Number(value))) {
    return Number(value);
  }
  return null;
}

/**
 * So sánh 2 giá trị sort (điểm số hoặc chuỗi): số so với số, còn lại chuỗi
 * theo tiếng Việt; giá trị thiếu xếp cuối mọi hướng; _id làm khóa phụ theo
 * hướng. Dùng chung cho sort điểm tiêu chí (toàn số) và sort thuộc tính.
 */
export function compareSortValues(
  a: { id: string; sortValue: unknown },
  b: { id: string; sortValue: unknown },
  order: 'asc' | 'desc',
): number {
  const aMissing = a.sortValue === null || a.sortValue === undefined || a.sortValue === '';
  const bMissing = b.sortValue === null || b.sortValue === undefined || b.sortValue === '';
  if (aMissing && bMissing) {
    return order === 'asc' ? a.id.localeCompare(b.id) : b.id.localeCompare(a.id);
  }
  if (aMissing) {
    return 1;
  }
  if (bMissing) {
    return -1;
  }
  const aNum = toAttrNumber(a.sortValue);
  const bNum = toAttrNumber(b.sortValue);
  let result: number;
  if (aNum !== null && bNum !== null) {
    result = aNum - bNum;
  } else {
    result = String(a.sortValue).localeCompare(String(b.sortValue), 'vi');
  }
  if (result !== 0) {
    return order === 'asc' ? result : -result;
  }
  return order === 'asc' ? a.id.localeCompare(b.id) : b.id.localeCompare(a.id);
}

/**
 * So sánh điểm số xét tuyển (toàn số): điểm thiếu hoặc <= 0 luôn xếp cuối
 * mọi hướng sắp xếp; _id làm khóa phụ theo hướng.
 */
export function compareScoreSortValues(
  a: { id: string; sortValue: unknown },
  b: { id: string; sortValue: unknown },
  order: 'asc' | 'desc',
): number {
  const aNum = toAttrNumber(a.sortValue);
  const bNum = toAttrNumber(b.sortValue);
  const aMissing = aNum === null || aNum <= 0;
  const bMissing = bNum === null || bNum <= 0;
  if (aMissing && bMissing) {
    return order === 'asc' ? a.id.localeCompare(b.id) : b.id.localeCompare(a.id);
  }
  if (aMissing) {
    return 1;
  }
  if (bMissing) {
    return -1;
  }
  const diff = (aNum ?? 0) - (bNum ?? 0);
  if (diff !== 0) {
    return order === 'asc' ? diff : -diff;
  }
  return order === 'asc' ? a.id.localeCompare(b.id) : b.id.localeCompare(a.id);
}

/**
 * Cắt lát trang từ danh sách candidate đã sort in-memory và nạp lại full doc
 * theo _id để trả về controller/client mà không load thừa cả collection.
 */
export async function sliceAndHydratePage<T extends { id: string }>(
  model: { find: (filter: any) => { lean: () => { exec: () => Promise<any[]> } } },
  sorted: T[],
  options: {
    paginated: boolean;
    limit: number;
    start: number;
    cursorValue?: (item: T) => unknown;
  },
): Promise<{
  applications: any[];
  pagination: { nextCursor: string | null; hasMore: boolean; total: number } | null;
}> {
  const { paginated, limit, start, cursorValue } = options;
  const total = sorted.length;
  const window = paginated ? sorted.slice(start, start + limit + 1) : sorted.slice(start);
  const hasMore = paginated && window.length > limit;
  const pageSlice = hasMore ? window.slice(0, limit) : window;
  const pageIds = pageSlice.map((item) => item.id);
  const docs =
    pageIds.length > 0
      ? await model
          .find({ _id: { $in: pageIds } })
          .lean()
          .exec()
      : [];
  const docById = new Map(docs.map((doc: any) => [String(doc._id), doc]));
  const applications = pageIds
    .map((id: string) => docById.get(String(id)))
    .filter((doc): doc is Record<string, unknown> => Boolean(doc));
  const last = pageSlice.length > 0 ? pageSlice[pageSlice.length - 1] : null;
  const pagination = paginated
    ? {
        hasMore,
        nextCursor:
          hasMore && last
            ? encodePageCursor({
                id: last.id,
                v: cursorValue ? cursorValue(last) : (last as any).sortValue,
              })
            : null,
        total,
      }
    : null;
  return { applications, pagination };
}
