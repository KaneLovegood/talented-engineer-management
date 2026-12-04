import { BadRequestException, ConflictException } from '@nestjs/common';

import {
  APPLICATION_NO_CHANGES,
  fingerprintAchievementLine,
  RESUBMISSION_CONFIRMATION_REQUIRED,
} from '../application-submission';

export interface ResubmissionLine {
  achievementSnapshot?: Record<string, unknown>;
  contentFingerprint: string;
  criterionCode: string;
  sourceAchievementId: string;
}

export interface AffectedAchievementDetail {
  criterionCode: string;
  lineId: string | null;
  previousReviewStatus: string | null;
  sourceAchievementId: string | null;
}

export interface ResubmissionDiff {
  affectedDetails: AffectedAchievementDetail[];
  affectedKeys: Set<string>;
  changedKeys: Set<string>;
  explicitKeys: Set<string>;
  nextRevision: number;
  previousByKey: Map<string, any>;
  removedLinks: any[];
}

export function submissionLineKey(criterionCode: string, sourceAchievementId: string): string {
  return `${criterionCode}::${sourceAchievementId}`;
}

export function fingerprintOfPreviousLink(link: Record<string, any>): string | null {
  if (typeof link.contentFingerprint === 'string' && link.contentFingerprint) {
    return link.contentFingerprint;
  }
  // Dữ liệu trước revision chưa có fingerprint: dựng lại từ snapshot
  // đã lưu để không reset nhầm dòng không đổi.
  const snapshot = (link.achievementSnapshot ?? {}) as Record<string, any>;
  if (!snapshot || typeof snapshot !== 'object') {
    return null;
  }
  try {
    return fingerprintAchievementLine({
      attributes: (snapshot.attributes ?? {}) as Record<string, unknown>,
      criterionCode: link.criterionCode,
      files: snapshot.files,
      level: snapshot.level,
      numericValue: snapshot.numericValue,
      textValue: snapshot.textValue,
    });
  } catch {
    return null;
  }
}

/**
 * Nộp lại có chọn lọc theo từng thành tích.
 * - Dòng không đổi giữ ID, kết quả và nhận xét.
 * - Dòng mới là PENDING; dòng bị thay đổi nội dung/minh chứng hoặc được
 *   chủ động chọn duyệt lại là PENDING với nhãn Nộp lại.
 * - Kết quả cũ mất hiệu lực trong bản mới nhưng còn lịch sử
 *   (application_submissions); dòng bị bỏ khỏi hồ sơ không tính điểm
 *   bản mới. Hủy hiệu lực chỉ xảy ra khi transaction này commit.
 */
export function computeResubmissionDiff(input: {
  acknowledgeInvalidation?: boolean;
  currentLinks: any[];
  currentRevision: number;
  lockedAlreadySubmitted: boolean;
  lockedApplicationStatus: string;
  resubmitAchievementIds?: string[];
  submissionLines: ResubmissionLine[];
}): ResubmissionDiff {
  const {
    acknowledgeInvalidation,
    currentLinks,
    currentRevision,
    lockedAlreadySubmitted,
    lockedApplicationStatus,
    resubmitAchievementIds,
    submissionLines,
  } = input;
  const nextRevision = currentRevision + 1;
  const previousByKey = new Map(
    currentLinks.map((link) => [
      submissionLineKey(link.criterionCode, link.sourceAchievementId),
      link,
    ]),
  );
  const newKeys = new Set(
    submissionLines.map((line) => submissionLineKey(line.criterionCode, line.sourceAchievementId)),
  );
  const removedLinks = currentLinks.filter(
    (link) => !newKeys.has(submissionLineKey(link.criterionCode, link.sourceAchievementId)),
  );
  const changedKeys = new Set<string>();
  for (const line of submissionLines) {
    const key = submissionLineKey(line.criterionCode, line.sourceAchievementId);
    const previous = previousByKey.get(key);
    if (!previous) {
      changedKeys.add(key);
      continue;
    }
    const previousFingerprint = fingerprintOfPreviousLink(previous);
    if (!previousFingerprint || previousFingerprint !== line.contentFingerprint) {
      changedKeys.add(key);
    }
  }
  // ID chủ động yêu cầu duyệt lại phải thuộc hồ sơ; server không tin
  // danh sách ảnh hưởng do client tính.
  const explicitKeys = new Set<string>();
  for (const rawId of resubmitAchievementIds ?? []) {
    const target =
      currentLinks.find((link) => String(link._id) === rawId) ??
      currentLinks.find((link) => link.sourceAchievementId === rawId);
    if (!target) {
      const inNewSubmission = submissionLines.some((line) => line.sourceAchievementId === rawId);
      if (!inNewSubmission) {
        throw new BadRequestException({
          code: 'RESUBMIT_ACHIEVEMENT_NOT_FOUND',
          message: 'Thành tích yêu cầu duyệt lại không thuộc hồ sơ này.',
        });
      }
      continue;
    }
    const key = submissionLineKey(target.criterionCode, target.sourceAchievementId);
    if (newKeys.has(key)) {
      explicitKeys.add(key);
    }
  }
  const affectedKeys = new Set([...changedKeys, ...explicitKeys]);
  const approvedChanged = [
    ...affectedKeys,
    ...removedLinks.map((link) => submissionLineKey(link.criterionCode, link.sourceAchievementId)),
  ].some((key) => previousByKey.get(key)?.reviewStatus === 'APPROVED');
  if (approvedChanged) {
    throw new ConflictException({
      code: 'APPROVED_ACHIEVEMENT_IMMUTABLE',
      message: 'Thành tích đã duyệt đạt không thể chỉnh sửa hoặc nộp lại.',
    });
  }

  if (lockedAlreadySubmitted && lockedApplicationStatus === 'NEEDS_SUPPLEMENT') {
    const returnedLinks = currentLinks.filter((link) => link.reviewStatus === 'NEEDS_SUPPLEMENT');
    const unchanged = submissionLines.find((line) =>
      returnedLinks.some((link) => {
        if (link.criterionCode !== line.criterionCode) {
          return false;
        }
        const previousFingerprint = fingerprintOfPreviousLink(link);
        return previousFingerprint
          ? previousFingerprint === line.contentFingerprint
          : link.sourceAchievementId === line.sourceAchievementId;
      }),
    );
    if (unchanged) {
      throw new BadRequestException({
        code: 'RETURNED_CRITERION_UNCHANGED',
        criterionCode: unchanged.criterionCode,
        message:
          'Minh chứng bị trả về chưa thay đổi. Hãy nộp minh chứng đã bổ sung hoặc bỏ tiêu chí nếu tiêu chí đó là tùy chọn.',
      });
    }
  }

  const affectedDetails = [
    ...[...affectedKeys].map((key) => {
      const previous = previousByKey.get(key);
      const [criterionCode] = key.split('::');
      return {
        criterionCode,
        lineId: previous ? String(previous._id) : null,
        previousReviewStatus: previous ? previous.reviewStatus : null,
        sourceAchievementId: previous ? previous.sourceAchievementId : null,
      };
    }),
    ...removedLinks.map((link) => ({
      criterionCode: link.criterionCode,
      lineId: String(link._id),
      previousReviewStatus: link.reviewStatus,
      sourceAchievementId: link.sourceAchievementId,
    })),
  ];
  const invalidatedDetails = affectedDetails.filter(
    (item) => item.previousReviewStatus && item.previousReviewStatus !== 'PENDING',
  );
  const invalidatesApplicationDecision =
    lockedAlreadySubmitted &&
    ['APPROVED', 'NEEDS_SUPPLEMENT', 'REJECTED'].includes(lockedApplicationStatus);
  if (
    lockedAlreadySubmitted &&
    (invalidatedDetails.length > 0 || invalidatesApplicationDecision) &&
    !acknowledgeInvalidation
  ) {
    throw new ConflictException({
      affectedAchievements: invalidatedDetails,
      code: RESUBMISSION_CONFIRMATION_REQUIRED,
      message:
        'Kết quả duyệt trước của các thành tích này sẽ không còn hiệu lực sau khi nộp lại. Vui lòng xác nhận để tiếp tục.',
    });
  }
  // Nộp lại không đổi dữ liệu và không chọn duyệt lại: không reset hồ
  // sơ, không tăng revision/count, không gửi thông báo.
  if (lockedAlreadySubmitted && affectedKeys.size === 0 && removedLinks.length === 0) {
    throw new ConflictException({
      code: APPLICATION_NO_CHANGES,
      message: 'Hồ sơ không có thay đổi so với bản đã nộp. Không cần nộp lại.',
    });
  }
  return {
    affectedDetails,
    affectedKeys,
    changedKeys,
    explicitKeys,
    nextRevision,
    previousByKey,
    removedLinks,
  };
}
