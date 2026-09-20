import { describe, expect, it } from 'vitest';

import { getAdmissionCycleStatusOptions } from './admission-cycle-status-badge';

describe('getAdmissionCycleStatusOptions', () => {
  it('returns the current status and only valid next transitions', () => {
    expect(getAdmissionCycleStatusOptions('UNDER_REVIEW')).toEqual([
      { label: 'Đang xét duyệt', value: 'UNDER_REVIEW' },
      { label: 'Đã có kết quả', value: 'RESULT_READY' },
    ]);
  });
});
