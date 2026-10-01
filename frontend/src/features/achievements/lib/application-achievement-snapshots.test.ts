import { describe, expect, it } from 'vitest';

import { preferApplicationAchievementSnapshots } from '@/features/achievements/lib/application-achievement-snapshots';

describe('preferApplicationAchievementSnapshots', () => {
  it('replaces mutable raw achievements with the frozen historical snapshot', () => {
    const result = preferApplicationAchievementSnapshots({
      fromSnapshot: (id, item) => ({ id, title: String(item.snapshotTitle) }),
      items: [{ snapshotTitle: 'Minh chứng ở lần 1', sourceAchievementId: 'achievement-1' }],
      rawAchievements: [{ id: 'achievement-1', title: 'Minh chứng đã sửa ở lần 2' }],
    });

    expect(result).toEqual([{ id: 'achievement-1', title: 'Minh chứng ở lần 1' }]);
  });

  it('keeps unrelated raw achievements and appends deleted selected snapshots', () => {
    const result = preferApplicationAchievementSnapshots({
      fromSnapshot: (id, item) => ({ id, title: String(item.snapshotTitle) }),
      items: [{ snapshotTitle: 'Đã xóa', sourceAchievementId: 'achievement-deleted' }],
      rawAchievements: [{ id: 'achievement-other', title: 'Khác' }],
    });

    expect(result).toEqual([
      { id: 'achievement-other', title: 'Khác' },
      { id: 'achievement-deleted', title: 'Đã xóa' },
    ]);
  });
});
