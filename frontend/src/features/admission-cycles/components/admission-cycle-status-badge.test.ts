import { describe, expect, it } from 'vitest';

import { getAdmissionCycleStatusOptions } from './admission-cycle-status-badge';

describe('getAdmissionCycleStatusOptions', () => {
  it('returns the current status and only valid next transitions', () => {
    expect(getAdmissionCycleStatusOptions('IN_PROGRESS')).toEqual([
      { label: 'Đang diễn ra', value: 'IN_PROGRESS' },
      { label: 'Đã công bố', value: 'PUBLISHED' },
    ]);
  });
});
