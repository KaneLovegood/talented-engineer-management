import { describe, expect, it } from 'vitest';

import { previewEvidenceStatusCopy } from './preview-evidence-status';

describe('previewEvidenceStatusCopy', () => {
  it.each([
    ['REJECTED', 'Điểm dự kiến — minh chứng hiện không hợp lệ.'],
    ['NEEDS_SUPPLEMENT', 'Điểm dự kiến — cần bổ sung minh chứng để được công nhận.'],
    ['PENDING', 'Điểm dự kiến — đang chờ xác minh minh chứng.'],
    ['APPROVED', 'Điểm dự kiến — minh chứng đã được xác minh.'],
    [null, 'Điểm dự kiến — đang chờ xác minh minh chứng.'],
    [undefined, 'Điểm dự kiến — đang chờ xác minh minh chứng.'],
  ] as const)('describes %s evidence review as provisional', (status, copy) => {
    expect(previewEvidenceStatusCopy(status)).toBe(copy);
  });
});
