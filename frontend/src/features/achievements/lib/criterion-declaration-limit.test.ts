import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getCriterionDeclarationBlock } from './criterion-declaration-limit';

const { getMyApplication } = vi.hoisted(() => ({ getMyApplication: vi.fn() }));
vi.mock('@/features/achievements/api/achievements.api', () => ({ getMyApplication }));

describe('criterion declaration permissions', () => {
  beforeEach(() => vi.resetAllMocks());

  it.each(['PENDING', 'NEEDS_SUPPLEMENT', 'REJECTED'])(
    'allows replacement of an unapproved %s declaration',
    async (reviewStatus) => {
      getMyApplication.mockResolvedValue({
        status: 'NEEDS_SUPPLEMENT',
        selections: [{ criterionCode: 'ENG', achievementIds: ['old'], items: [{ reviewStatus }] }],
      });
      expect(await getCriterionDeclarationBlock('cycle', 'ENG')).toBeNull();
    },
  );

  it('allows a new criterion while other criteria have approved evidence', async () => {
    getMyApplication.mockResolvedValue({
      status: 'NEEDS_SUPPLEMENT',
      selections: [
        {
          criterionCode: 'GPA',
          achievementIds: ['approved'],
          items: [{ reviewStatus: 'APPROVED' }],
        },
      ],
    });
    expect(await getCriterionDeclarationBlock('cycle', 'ENG')).toBeNull();
  });

  it('blocks approved evidence even if a draft removed its selection', async () => {
    getMyApplication.mockResolvedValue({
      status: 'NEEDS_SUPPLEMENT',
      selections: [
        {
          criterionCode: 'ENG',
          achievementIds: ['approved'],
          items: [{ reviewStatus: 'APPROVED' }],
        },
      ],
      draft: { selections: [{ criterionCode: 'ENG', achievementIds: [] }] },
    });
    expect(await getCriterionDeclarationBlock('cycle', 'eng')).toMatch(/đã duyệt/);
  });
});
