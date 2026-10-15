import { createHash } from 'node:crypto';

/**
 * Revision + fingerprint cho luồng nộp lại có chọn lọc.
 *
 * - `submissionRevision`: tăng đúng một lần khi nộp thành công, không tăng khi
 *   lưu nháp hoặc duyệt.
 * - `reviewRevision`: tăng khi kết quả duyệt thay đổi; dùng chống ghi đè giữa
 *   nhiều giảng viên hoặc khi chốt kết quả.
 * - `draftRevision`: chống tab sinh viên cũ ghi đè bản nháp mới.
 * - `contentFingerprint`: hash dữ liệu khai báo + fileId/checksum đã chuẩn hóa;
 *   bỏ URL tạm, thứ tự file, trạng thái/nhận xét review, timestamp.
 */

export const APPLICATION_SUBMISSION_CHANGED = 'APPLICATION_SUBMISSION_CHANGED';
export const APPLICATION_REVIEW_CHANGED = 'APPLICATION_REVIEW_CHANGED';
export const RESUBMISSION_CONFIRMATION_REQUIRED = 'RESUBMISSION_CONFIRMATION_REQUIRED';
export const APPLICATION_NO_CHANGES = 'APPLICATION_NO_CHANGES';

export interface SubmitApplicationPayload {
  expectedDraftRevision?: number;
  expectedSubmissionRevision?: number;
  resubmitAchievementIds?: string[];
  acknowledgeInvalidation?: boolean;
}

export interface ReviewApplicationPayload {
  expectedSubmissionRevision?: number;
  expectedReviewRevision?: number;
}

interface FingerprintFile {
  fileId?: unknown;
  checksum?: unknown;
}

function normalizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    const normalized = value.map((item) => normalizeValue(item));
    // Thứ tự file/khai báo không làm đổi fingerprint: sort theo JSON.
    const serialized = normalized.map((item) => JSON.stringify(item) ?? '');
    serialized.sort();
    return serialized;
  }
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const result: Record<string, unknown> = {};
    const keys = Object.keys(record)
      .filter(
        (key) =>
          // Bỏ URL tạm, trạng thái/nhận xét review, timestamp khỏi hash.
          !['url', 'reviewStatus', 'reviewerComment', 'createdAt', 'updatedAt'].includes(key),
      )
      .sort();
    for (const key of keys) {
      result[key] = normalizeValue(record[key]);
    }
    return result;
  }
  if (typeof value === 'string') {
    return value.trim();
  }
  return value ?? null;
}

function normalizeFiles(files: unknown): Array<{ checksum: string; fileId: string }> {
  if (!Array.isArray(files)) {
    return [];
  }
  const normalized = (files as FingerprintFile[]).map((file) => ({
    checksum: String(file?.checksum ?? ''),
    fileId: String(file?.fileId ?? ''),
  }));
  normalized.sort((a, b) => `${a.fileId}:${a.checksum}`.localeCompare(`${b.fileId}:${b.checksum}`));
  return normalized;
}

/**
 * Hash nội dung khai báo của một dòng thành tích trong hồ sơ: attributes,
 * numeric/text/level và tập fileId+checksum (không gồm URL tạm, thứ tự file,
 * trạng thái review, timestamp). Cùng sourceAchievementId nhưng file khác nhau
 * vẫn cho fingerprint khác nhau.
 */
export function fingerprintAchievementLine(input: {
  attributes?: Record<string, unknown> | null;
  level?: unknown;
  numericValue?: unknown;
  textValue?: unknown;
  files?: unknown;
  criterionCode?: unknown;
}): string {
  const normalized = {
    attributes: normalizeValue(input.attributes ?? {}),
    criterionCode: String(input.criterionCode ?? '')
      .trim()
      .toUpperCase(),
    files: normalizeFiles(input.files),
    level: normalizeValue(input.level),
    numericValue: normalizeValue(input.numericValue),
    textValue: normalizeValue(input.textValue),
  };
  return createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
}
