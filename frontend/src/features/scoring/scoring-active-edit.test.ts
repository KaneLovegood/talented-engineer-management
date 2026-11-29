import { describe, expect, it } from 'vitest';

import * as activeEditApi from '@/features/scoring/api/scoring-active-edit.api';
import {
  versionStatusLabel,
  versionStatusTone,
} from '@/features/scoring/components/scoring-criteria/views/rule-set-detail/rule-set-detail.types';
import {
  getRuleSetCardStatus,
  ruleSetStatusDotClass,
  ruleSetStatusLabel,
} from '@/features/scoring/components/scoring-criteria/views/ui/scoring-criteria-labels';
import {
  isVersionEditableInPlace,
  type RuleSetVersion,
  type ScoringRuleSet,
} from '@/features/scoring/types/scoring.types';

function makeVersion(overrides: Partial<RuleSetVersion> = {}): RuleSetVersion {
  return {
    id: 'ver-1',
    ruleSetId: 'rs-1',
    versionNumber: 1,
    status: 'PUBLISHED',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    publishedAt: '2026-01-01T00:00:00.000Z',
    archivedAt: null,
    isActive: true,
    editingForActiveCycles: false,
    usage: {
      evaluationCycleCount: 0,
      activeCycleCount: 0,
      endedCycleCount: 0,
      pausedForEditCycleCount: 0,
      applicationCount: 0,
      externalRuleSourceReferenceCount: 0,
      isInUse: false,
    },
    ...overrides,
  };
}

function makeRuleSet(version: RuleSetVersion | null): ScoringRuleSet {
  return {
    id: 'rs-1',
    entryCohortCode: 'K68',
    name: 'Bộ SE',
    description: '',
    isActive: version?.isActive ?? true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    latestVersion: version,
  };
}

describe('Task 6 scoring active edit types, labels, and API exports', () => {
  it('determines in-place editability accurately across version states', () => {
    expect(isVersionEditableInPlace(makeVersion({ status: 'DRAFT' }))).toBe(true);
    expect(
      isVersionEditableInPlace(
        makeVersion({
          status: 'PUBLISHED',
          isActive: true,
          usage: {
            evaluationCycleCount: 0,
            activeCycleCount: 0,
            endedCycleCount: 2,
            pausedForEditCycleCount: 0,
            applicationCount: 0,
            externalRuleSourceReferenceCount: 0,
            isInUse: false,
          },
        }),
      ),
    ).toBe(true);
    expect(
      isVersionEditableInPlace(
        makeVersion({
          status: 'PUBLISHED',
          isActive: false,
          editingForActiveCycles: true,
          usage: {
            evaluationCycleCount: 1,
            activeCycleCount: 1,
            endedCycleCount: 0,
            pausedForEditCycleCount: 1,
            applicationCount: 0,
            externalRuleSourceReferenceCount: 0,
            isInUse: true,
          },
        }),
      ),
    ).toBe(true);
    expect(
      isVersionEditableInPlace(
        makeVersion({
          status: 'PUBLISHED',
          isActive: true,
          editingForActiveCycles: false,
          usage: {
            evaluationCycleCount: 1,
            activeCycleCount: 1,
            endedCycleCount: 0,
            pausedForEditCycleCount: 0,
            applicationCount: 2,
            externalRuleSourceReferenceCount: 0,
            isInUse: true,
          },
        }),
      ),
    ).toBe(false);
  });

  it('maps EDITING_FOR_CYCLE card status and amber detail labels ahead of INACTIVE', () => {
    const editingVersion = makeVersion({
      status: 'PUBLISHED',
      isActive: false,
      editingForActiveCycles: true,
    });
    const ruleSet = makeRuleSet(editingVersion);

    expect(getRuleSetCardStatus(ruleSet)).toBe('EDITING_FOR_CYCLE');
    expect(ruleSetStatusLabel('EDITING_FOR_CYCLE')).toBe('Đang tạm khóa để sửa');
    expect(ruleSetStatusDotClass('EDITING_FOR_CYCLE')).toBe('bg-amber-500');
    expect(versionStatusLabel(editingVersion)).toBe('Đang tạm khóa để sửa');
    expect(versionStatusTone(editingVersion).dotClass).toBe('bg-amber-500');
  });

  it('exposes the 4 active-edit API functions', () => {
    expect(typeof activeEditApi.getActiveEditImpact).toBe('function');
    expect(typeof activeEditApi.unlockForActiveEdit).toBe('function');
    expect(typeof activeEditApi.completeActiveEdit).toBe('function');
    expect(typeof activeEditApi.reopenPausedCycles).toBe('function');
  });
});
