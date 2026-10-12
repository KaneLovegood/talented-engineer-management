import { ConflictException } from '@nestjs/common';

import {
  APPLICATION_REVIEW_CHANGED,
  APPLICATION_SUBMISSION_CHANGED,
} from '../application-submission';
import { isConfirmedApplicationStatus, isCycleOpenForStaff } from '../application-transitions';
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
