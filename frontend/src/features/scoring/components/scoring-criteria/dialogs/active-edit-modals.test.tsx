import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  ActiveEditImpactResponse,
  PausedCycleReopenCandidate,
  ScoringRuleSet,
} from '@/features/scoring/types/scoring.types';

import { RuleSetRowActions } from '../views/ui/rule-set-row-actions';
import { ActiveEditCompleteModal } from './active-edit-complete-modal';
import { ActiveEditUnlockModal } from './active-edit-unlock-modal';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

describe('Active edit dialogs and row actions', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('shows hard blocker fallback to clone when impact.canUnlock is false', async () => {
    const onFallbackClone = vi.fn();
    const onConfirmUnlock = vi.fn();
    const blockedImpact: ActiveEditImpactResponse = {
      affectedCycles: [
        {
          blockerReasons: [
            {
              code: 'APPROVED_PROPOSAL',
              message: 'Đợt đã có danh sách được Ban Giám hiệu phê duyệt.',
            },
          ],
          canUnlock: false,
          cycleId: 'cycle-1',
          cycleName: 'Đợt K68',
          cycleStatus: 'IN_PROGRESS',
          cycleType: 'ADMISSION',
          programCode: 'KSTN-SE',
          programId: 'prog-1',
          programName: 'KSTN SE',
          submittedApplicationCount: 12,
          totalApplicationCount: 12,
        },
      ],
      blockers: [
        { code: 'APPROVED_PROPOSAL', message: 'Đợt đã có danh sách được Ban Giám hiệu phê duyệt.' },
      ],
      canUnlock: false,
      ruleSetId: 'rs-1',
      ruleSetName: 'Bộ SE',
      totalApplications: 12,
      totalSubmittedApplications: 12,
      usage: {
        activeCycleCount: 1,
        applicationCount: 12,
        endedCycleCount: 0,
        evaluationCycleCount: 1,
        externalRuleSourceReferenceCount: 0,
        isInUse: true,
        pausedForEditCycleCount: 0,
      },
      versionId: 'ver-1',
      versionNumber: 1,
    };

    await act(async () => {
      root.render(
        <ActiveEditUnlockModal
          impact={blockedImpact}
          isLoading={false}
          isOpen
          isUnlocking={false}
          onClose={vi.fn()}
          onConfirmUnlock={onConfirmUnlock}
          onFallbackClone={onFallbackClone}
          ruleSetName="Bộ SE"
          versionNumber={1}
        />,
      );
    });

    expect(document.body.textContent).toContain('Ban Giám hiệu phê duyệt');
    const cloneBtn = [...document.body.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Tạo phiên bản mới'),
    );
    expect(cloneBtn).toBeDefined();
    await act(async () => cloneBtn?.click());
    expect(onFallbackClone).toHaveBeenCalledTimes(1);
    expect(onConfirmUnlock).not.toHaveBeenCalled();
  });

  it('requires warning confirmation checkbox before unlocking active edit', async () => {
    const onConfirmUnlock = vi.fn();
    const unlockableImpact: ActiveEditImpactResponse = {
      affectedCycles: [
        {
          blockerReasons: [],
          canUnlock: true,
          cycleId: 'cycle-1',
          cycleName: 'Đợt K68',
          cycleStatus: 'IN_PROGRESS',
          cycleType: 'ADMISSION',
          programCode: 'KSTN-SE',
          programId: 'prog-1',
          programName: 'KSTN SE',
          submittedApplicationCount: 5,
          totalApplicationCount: 7,
        },
      ],
      blockers: [],
      canUnlock: true,
      ruleSetId: 'rs-1',
      ruleSetName: 'Bộ SE',
      totalApplications: 7,
      totalSubmittedApplications: 5,
      usage: {
        activeCycleCount: 1,
        applicationCount: 7,
        endedCycleCount: 0,
        evaluationCycleCount: 1,
        externalRuleSourceReferenceCount: 0,
        isInUse: true,
        pausedForEditCycleCount: 0,
      },
      versionId: 'ver-1',
      versionNumber: 1,
    };

    await act(async () => {
      root.render(
        <ActiveEditUnlockModal
          impact={unlockableImpact}
          isLoading={false}
          isOpen
          isUnlocking={false}
          onClose={vi.fn()}
          onConfirmUnlock={onConfirmUnlock}
          onFallbackClone={vi.fn()}
          ruleSetName="Bộ SE"
          versionNumber={1}
        />,
      );
    });

    const unlockBtnBefore = [...document.body.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Mở khóa để chỉnh sửa'),
    ) as HTMLButtonElement | undefined;
    expect(unlockBtnBefore?.disabled).toBe(true);

    const checkbox = document.body.querySelector(
      'input[type="checkbox"]',
    ) as HTMLInputElement | null;
    expect(checkbox).not.toBeNull();
    await act(async () => checkbox?.click());

    const unlockBtnAfter = [...document.body.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Mở khóa để chỉnh sửa'),
    ) as HTMLButtonElement | undefined;
    expect(unlockBtnAfter?.disabled).toBe(false);
    await act(async () => unlockBtnAfter?.click());
    expect(onConfirmUnlock).toHaveBeenCalledTimes(1);
  });

  it('preselects reopenable IN_PROGRESS cycles and disables expired ones in ActiveEditCompleteModal', async () => {
    const onConfirmReopen = vi.fn();
    const candidates: PausedCycleReopenCandidate[] = [
      {
        canReopen: true,
        cannotReopenReason: null,
        cycleId: 'c-open',
        cycleName: 'Đợt còn hạn',
        cycleStatus: 'IN_PROGRESS',
        cycleType: 'ADMISSION',
        intakePaused: true,
        wasInProgress: true,
      },
      {
        canReopen: false,
        cannotReopenReason: 'Đã quá hạn nộp hồ sơ.',
        cycleId: 'c-expired',
        cycleName: 'Đợt hết hạn',
        cycleStatus: 'IN_PROGRESS',
        cycleType: 'ADMISSION',
        intakePaused: true,
        wasInProgress: true,
      },
    ];

    await act(async () => {
      root.render(
        <ActiveEditCompleteModal
          isOpen
          isReopening={false}
          onClose={vi.fn()}
          onConfirmReopen={onConfirmReopen}
          pausedCycles={candidates}
          ruleSetName="Bộ SE"
        />,
      );
    });

    const reopenBtn = [...document.body.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Mở lại các đợt đã chọn'),
    ) as HTMLButtonElement | undefined;
    expect(reopenBtn).toBeDefined();
    await act(async () => reopenBtn?.click());
    expect(onConfirmReopen).toHaveBeenCalledWith(['c-open']);
  });

  it('routes directly to manage on edit and delete for unused active published version, and opens active unlock when in use', async () => {
    const onManage = vi.fn();
    const onCloneVersion = vi.fn();
    const onUnlockActiveEdit = vi.fn();
    const onDeleteVersion = vi.fn();

    const unusedRuleSet: ScoringRuleSet = {
      id: 'rs-1',
      entryCohortCode: 'K68',
      name: 'Bộ SE',
      description: '',
      isActive: true,
      isManageable: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      latestVersion: {
        id: 'ver-1',
        ruleSetId: 'rs-1',
        versionNumber: 1,
        status: 'PUBLISHED',
        isActive: true,
        editingForActiveCycles: false,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        publishedAt: '2026-01-01T00:00:00.000Z',
        archivedAt: null,
        usage: {
          activeCycleCount: 0,
          applicationCount: 0,
          endedCycleCount: 1,
          evaluationCycleCount: 0,
          externalRuleSourceReferenceCount: 0,
          isInUse: false,
          pausedForEditCycleCount: 0,
        },
      },
    };

    await act(async () => {
      root.render(
        <RuleSetRowActions
          canDeactivate
          canDelete
          canManage
          isActionsVisible
          isDeleteVersionPending={false}
          isStatusChangePending={false}
          onCloneVersion={onCloneVersion}
          onDeleteVersion={onDeleteVersion}
          onManage={onManage}
          onRequestStatusChange={vi.fn()}
          onUnlockActiveEdit={onUnlockActiveEdit}
          ruleSet={unusedRuleSet}
        />,
      );
    });

    const editBtn = container.querySelector(
      'button[aria-label="Chỉnh sửa Bộ SE"]',
    ) as HTMLButtonElement;
    await act(async () => editBtn.click());
    expect(onManage).toHaveBeenCalledWith('rs-1', 'ver-1');
    expect(onCloneVersion).not.toHaveBeenCalled();

    const inUseRuleSet: ScoringRuleSet = {
      ...unusedRuleSet,
      latestVersion: {
        ...unusedRuleSet.latestVersion!,
        usage: {
          activeCycleCount: 1,
          applicationCount: 3,
          endedCycleCount: 0,
          evaluationCycleCount: 1,
          externalRuleSourceReferenceCount: 0,
          isInUse: true,
          pausedForEditCycleCount: 0,
        },
      },
    };

    await act(async () => {
      root.render(
        <RuleSetRowActions
          canDeactivate
          canDelete
          canManage
          isActionsVisible
          isDeleteVersionPending={false}
          isStatusChangePending={false}
          onCloneVersion={onCloneVersion}
          onDeleteVersion={onDeleteVersion}
          onManage={onManage}
          onRequestStatusChange={vi.fn()}
          onUnlockActiveEdit={onUnlockActiveEdit}
          ruleSet={inUseRuleSet}
        />,
      );
    });

    const activeEditBtn = container.querySelector(
      'button[aria-label="Chỉnh sửa Bộ SE"]',
    ) as HTMLButtonElement;
    await act(async () => activeEditBtn.click());
    expect(onUnlockActiveEdit).toHaveBeenCalledWith(inUseRuleSet, inUseRuleSet.latestVersion);
  });
});
