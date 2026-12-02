import { BadRequestException, ConflictException } from '@nestjs/common';

import { fromDecimal128 } from '../../scoring/decimal-score.util';
import {
  APPLICATION_REVIEW_CHANGED,
  APPLICATION_SUBMISSION_CHANGED,
} from '../application-submission';
import { isConfirmedApplicationStatus, isCycleOpenForStaff } from '../application-transitions';
import type { ApplicationReviewDecision } from '../dto/update-application-decision.dto';
import type { ApplicationDocument } from '../schemas/application.schema';
import type { EvaluationCycleDocument } from '../schemas/program-cycle.schema';

export function assertReviewRevisionMatch(
  application: Record<string, any>,
  expected: { expectedReviewRevision?: number; expectedSubmissionRevision?: number },
): void {
  const submissionRevision = application.submissionRevision ?? 0;
  const reviewRevision = application.reviewRevision ?? 0;
  if (
    expected.expectedSubmissionRevision !== undefined &&
    expected.expectedSubmissionRevision !== submissionRevision
  ) {
    throw new ConflictException({
      code: APPLICATION_SUBMISSION_CHANGED,
      message: 'Sinh viên đã cập nhật hồ sơ. Vui lòng tải bản mới trước khi tiếp tục duyệt.',
    });
  }
  if (
    expected.expectedReviewRevision !== undefined &&
    expected.expectedReviewRevision !== reviewRevision
  ) {
    throw new ConflictException({
      code: APPLICATION_REVIEW_CHANGED,
      message: 'Kết quả duyệt vừa thay đổi. Vui lòng tải bản mới trước khi tiếp tục.',
    });
  }
}

/**
 * Guard cho cán bộ: đợt chưa mở (DRAFT hoặc chưa tới ngày nhận hồ sơ) thì
 * không được xử lý; hết hạn hoặc ENDED không chặn duyệt, xác nhận, hoàn tác.
 */
export function assertReviewCanProceed(
  application: ApplicationDocument,
  cycle: EvaluationCycleDocument,
  allowFinalDecision = false,
): void {
  if (!isCycleOpenForStaff(cycle)) {
    throw new ConflictException({ code: 'CYCLE_REVIEW_NOT_ACTIVE' });
  }
  if (application.status === 'DRAFT') {
    throw new ConflictException({ code: 'APPLICATION_NOT_SUBMITTED' });
  }
  if (
    !allowFinalDecision &&
    (application.status === 'APPROVED' ||
      application.status === 'REJECTED' ||
      isConfirmedApplicationStatus(application.status))
  ) {
    throw new ConflictException({ code: 'APPLICATION_DECISION_ALREADY_FINAL' });
  }
}

export function readCycleMinimumScore(cycle: EvaluationCycleDocument): number | null {
  if (cycle.minimumRequiredScore === null || cycle.minimumRequiredScore === undefined) {
    return null;
  }
  const parsed = fromDecimal128(cycle.minimumRequiredScore as never);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Chỉ chốt sớm Không đạt khi có tiêu chí bắt buộc bị từ chối và chưa có yêu cầu bổ sung. */
export function assertReviewCompletionForDecision(input: {
  achievements: any[];
  decision: ApplicationReviewDecision;
  mandatoryCriterionCodes?: ReadonlySet<string>;
}): void {
  const { achievements, decision, mandatoryCriterionCodes } = input;
  if (!achievements.some((achievement) => achievement.reviewStatus === 'PENDING')) {
    return;
  }
  const hasResubmissionRequest = achievements.some(
    (achievement) => achievement.reviewStatus === 'NEEDS_SUPPLEMENT',
  );
  const hasMandatoryRejection = achievements.some(
    (achievement) =>
      achievement.reviewStatus === 'REJECTED' &&
      Boolean(mandatoryCriterionCodes?.has(achievement.criterionCode)),
  );
  const canDecideEarly =
    decision === 'REJECTED' && hasMandatoryRejection && !hasResubmissionRequest;
  if (!canDecideEarly) {
    throw new ConflictException({
      code: 'APPLICATION_REVIEW_INCOMPLETE',
      message: 'Còn thành tích chưa được thẩm định.',
    });
  }
}

export function assertMandatoryAndScoreDecision(input: {
  achievements: any[];
  asConflict?: boolean;
  mandatoryCriteria: Array<{ code: string; name?: string }>;
  minScore: number | null;
  score: number | null;
  status: ApplicationReviewDecision;
}): void {
  const { achievements, asConflict, mandatoryCriteria, minScore, score, status } = input;
  if (status === 'APPROVED') {
    for (const crit of mandatoryCriteria) {
      const matched = achievements.find((a) => a.criterionCode === crit.code);
      if (!matched || matched.reviewStatus !== 'APPROVED') {
        if (asConflict) {
          throw new ConflictException({
            code: 'MANDATORY_CRITERION_NOT_APPROVED',
            criterionCode: crit.code,
          });
        }
        const detail = !matched
          ? `Tiêu chí bắt buộc "${crit.name}" chưa nộp minh chứng.`
          : matched.reviewStatus === 'REJECTED'
            ? `do tiêu chí bắt buộc "${crit.name}" không đạt.`
            : matched.reviewStatus === 'NEEDS_SUPPLEMENT'
              ? `do tiêu chí bắt buộc "${crit.name}" cần bổ sung minh chứng.`
              : `Tiêu chí bắt buộc "${crit.name}" chưa được thẩm định đạt.`;
        const sep = !matched || matched.reviewStatus === 'PENDING' ? ': ' : ' ';
        throw new BadRequestException(`Không thể duyệt đạt hồ sơ${sep}${detail}`);
      }
    }
    if (minScore !== null && score !== null && score < minScore) {
      throw new BadRequestException({
        code: 'APPLICATION_BELOW_MINIMUM_SCORE',
        message: `Điểm hồ sơ (${score.toFixed(2)}) chưa đạt mức điểm tối thiểu (${minScore}) của đợt xét tuyển.`,
      });
    }
    return;
  }
  if (status === 'REJECTED' && mandatoryCriteria.length > 0) {
    const hasMandatoryFailure = mandatoryCriteria.some((crit) => {
      const matched = achievements.find((a) => a.criterionCode === crit.code);
      return !matched || matched.reviewStatus !== 'APPROVED';
    });
    const belowMinimum = minScore !== null && score !== null && score < minScore;
    if (!hasMandatoryFailure && !belowMinimum) {
      const payload = {
        code: 'REJECTED_REQUIRES_MANDATORY_FAILURE',
        message:
          'Chỉ được từ chối hồ sơ khi có tiêu chí bắt buộc không đạt hoặc điểm chưa đạt mức tối thiểu. Tiêu chí tùy chọn không đạt chỉ bị trừ điểm.',
      };
      throw asConflict ? new ConflictException(payload) : new BadRequestException(payload);
    }
  }
}
