import type { QueryClient } from '@tanstack/react-query';

import {
  createRuleSet,
  deleteRuleSet,
  publishVersion,
  scoringErrorMessage,
} from '@/features/scoring/api/scoring.api';
import {
  ruleSetQueryOptions,
  scoringQueryKeys,
  versionsQueryOptions,
} from '@/features/scoring/hooks/scoring.queries';
import type { CreateRuleSetInput, ScoringRuleSet } from '@/features/scoring/types/scoring.types';
import { notification } from '@/lib/notification';

import type { UseWizardAutosaveReturn } from './use-wizard-autosave';
import type { UseWizardHydrationReturn } from './use-wizard-hydration';
import type { WizardStep } from './wizard.types';
import { clearAllWizardLocalState, clearStep1LocalDraft } from './wizard-draft-storage';
import { pickResumeVersionId, removeDiscardedRuleSetQueries } from './wizard-state-helpers';

export const STEP1_REQUIRED_FIELDS_MESSAGE =
  'Vui lòng nhập đầy đủ Tên bộ tiêu chí, Khoa, Ngành và Khóa áp dụng.';

/** Returns a blocking Vietnamese validation message before activating `v1 DRAFT`, or `null`. */
export function getActivatePreconditionError(params: {
  criteriaCount: number;
  orphanedCodes: string[];
}): string | null {
  if (params.criteriaCount === 0) {
    return 'Cần thêm ít nhất 1 tiêu chí trước khi hoàn tất và kích hoạt.';
  }
  if (params.orphanedCodes.length > 0) {
    return `Mẫu đơn còn gắn mã tiêu chí đã bị xóa (${params.orphanedCodes.join(', ')}). Vui lòng cập nhật mẫu đơn trước khi kích hoạt.`;
  }
  return null;
}

/** Resolves the draft `versionId` from a newly created RuleSet or fetches versions as fallback. */
export async function resolveCreatedDraftVersionId(
  queryClient: QueryClient,
  created: ScoringRuleSet,
): Promise<string> {
  if (created.latestVersion?.id) {
    return created.latestVersion.id;
  }
  const versions = await queryClient.fetchQuery(versionsQueryOptions(created.id));
  return pickResumeVersionId(versions);
}

/** Creates a new `v1 DRAFT` RuleSet on the server and seeds React Query caches. */
export async function executeCreateDraftRuleSet(params: {
  hasCopySource: boolean;
  payload: CreateRuleSetInput;
  queryClient: QueryClient;
  userId: string;
}): Promise<{ created: ScoringRuleSet; versionId: string }> {
  const { hasCopySource, payload, queryClient, userId } = params;
  const created = await createRuleSet(payload);
  const versionId = await resolveCreatedDraftVersionId(queryClient, created);

  clearStep1LocalDraft(userId);
  queryClient.setQueryData(scoringQueryKeys.ruleSet(created.id), created);
  void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.ruleSetsRoot() });
  if (hasCopySource && versionId) {
    void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.criteria(versionId) });
    void queryClient.invalidateQueries({
      queryKey: scoringQueryKeys.versionFormTemplate(versionId),
    });
  }
  return { created, versionId };
}

/** Publishes the current `v1 DRAFT` version and clears all wizard local state. */
export async function executeActivateDraftVersion(params: {
  clearWorkspaceDraft: () => void;
  onActivated?: (ruleSetId: string, versionId: string) => void;
  onCreated?: (ruleSet: ScoringRuleSet) => Promise<void>;
  onLifecycleFinished: () => void;
  onStaleVersion: (message: string) => void;
  queryClient: QueryClient;
  resetLocalCreateGuard: () => void;
  ruleSetId: string;
  ruleSetName: string;
  suppressPendingAutosave: () => void;
  userId: string;
  versionId: string;
}): Promise<boolean> {
  const {
    clearWorkspaceDraft,
    onActivated,
    onCreated,
    onLifecycleFinished,
    onStaleVersion,
    queryClient,
    resetLocalCreateGuard,
    ruleSetId,
    ruleSetName,
    suppressPendingAutosave,
    userId,
    versionId,
  } = params;

  const versions = await queryClient.fetchQuery(versionsQueryOptions(ruleSetId));
  const currentVersion = versions.find((item) => item.id === versionId);
  if (!currentVersion || currentVersion.status !== 'DRAFT') {
    onStaleVersion('Phiên bản đã thay đổi trạng thái. Vui lòng kiểm tra lại trước khi kích hoạt.');
    return false;
  }

  const published = await publishVersion(currentVersion);
  onLifecycleFinished();
  suppressPendingAutosave();
  clearAllWizardLocalState(userId, { ruleSetId, versionId });
  clearWorkspaceDraft();
  resetLocalCreateGuard();
  await queryClient.invalidateQueries({ queryKey: scoringQueryKeys.all });
  notification.success(
    `Đã hoàn tất và kích hoạt bộ tiêu chí "${ruleSetName.trim()}" (v${published.versionNumber}).`,
  );
  if (onActivated) {
    onActivated(ruleSetId, versionId);
  } else if (onCreated) {
    await onCreated(await queryClient.fetchQuery(ruleSetQueryOptions(ruleSetId)));
  }
  return true;
}

/** Deletes a `v1 DRAFT` RuleSet from server, clears local state, and purges caches. */
export async function executeDiscardDraftRuleSet(params: {
  clearWorkspaceDraft: () => void;
  onDiscarded?: () => void;
  onLifecycleFinished: () => void;
  queryClient: QueryClient;
  resetLocalCreateGuard: () => void;
  ruleSetId: string;
  suppressPendingAutosave: () => void;
  userId: string;
  versionId: string;
}): Promise<void> {
  const {
    clearWorkspaceDraft,
    onDiscarded,
    onLifecycleFinished,
    queryClient,
    resetLocalCreateGuard,
    ruleSetId,
    suppressPendingAutosave,
    userId,
    versionId,
  } = params;
  await deleteRuleSet(ruleSetId);
  onLifecycleFinished();
  suppressPendingAutosave();
  await Promise.all([
    queryClient.cancelQueries({ queryKey: scoringQueryKeys.ruleSet(ruleSetId) }),
    queryClient.cancelQueries({ queryKey: scoringQueryKeys.versions(ruleSetId) }),
    ...(versionId
      ? [
          queryClient.cancelQueries({ queryKey: scoringQueryKeys.criteria(versionId) }),
          queryClient.cancelQueries({ queryKey: scoringQueryKeys.versionFormTemplate(versionId) }),
        ]
      : []),
  ]);
  clearAllWizardLocalState(userId, { ruleSetId, versionId });
  clearWorkspaceDraft();
  resetLocalCreateGuard();
  await queryClient.invalidateQueries({ queryKey: scoringQueryKeys.ruleSetsRoot() });
  onDiscarded?.();
  removeDiscardedRuleSetQueries(queryClient, ruleSetId, versionId);
}

/** Runs Step 1-3 manual "Lưu nháp" action including keepalive create reconciliation. */
export async function runSaveDraftNowAction(params: {
  applyKeepaliveCreated: (
    created: ScoringRuleSet,
    submittedInput: CreateRuleSetInput,
  ) => Promise<unknown>;
  autosave: Pick<
    UseWizardAutosaveReturn,
    'awaitInFlightKeepaliveCreate' | 'flushPendingSaves' | 'markSavedNow'
  >;
  ensureDraftCreated: () => Promise<{ ruleSetId: string; versionId: string } | null>;
  h: UseWizardHydrationReturn;
  syncStepAndUrl: (ruleSetId: string, versionId: string, step: WizardStep) => void;
}): Promise<void> {
  const { applyKeepaliveCreated, autosave, ensureDraftCreated, h, syncStepAndUrl } = params;
  const activeRuleSetId = h.ruleSetId || h.ruleSetIdRef.current;
  if (!activeRuleSetId) {
    const keepaliveCreated = await autosave.awaitInFlightKeepaliveCreate();
    if (keepaliveCreated || h.ruleSetId || h.ruleSetIdRef.current) {
      if (keepaliveCreated) {
        await applyKeepaliveCreated(keepaliveCreated.created, keepaliveCreated.submittedInput);
      }
      if (await autosave.flushPendingSaves()) {
        syncStepAndUrl(
          h.ruleSetId || h.ruleSetIdRef.current,
          h.versionId || h.versionIdRef.current,
          h.stepRef.current,
        );
        autosave.markSavedNow();
        notification.success('Đã lưu bản nháp bộ tiêu chí.');
      }
      return;
    }
    if (h.isStep1Valid) {
      const created = await ensureDraftCreated();
      if (created) {
        syncStepAndUrl(created.ruleSetId, created.versionId, h.stepRef.current);
        notification.success('Đã lưu bản nháp bộ tiêu chí.');
      }
      return;
    }
    if (!h.hasUserOrSourceContent) {
      notification.info('Vui lòng nhập thông tin bộ tiêu chí trước khi lưu bản nháp.');
      return;
    }
    if (await autosave.flushPendingSaves()) {
      notification.info(
        'Đã lưu tạm trên trình duyệt. Cần điền đủ Tên, Khoa, Ngành và Khóa áp dụng để lưu bản nháp lên hệ thống.',
      );
    }
    return;
  }

  if (await autosave.flushPendingSaves()) {
    autosave.markSavedNow();
    notification.success('Đã lưu bản nháp bộ tiêu chí.');
  }
}

/** Runs activation flush + publish with consistent modal/error/busy cleanup. */
export async function runConfirmActivateAction(params: {
  autosave: Pick<
    UseWizardAutosaveReturn,
    'flushPendingSaves' | 'resetLocalCreateGuard' | 'suppressPendingAutosave'
  >;
  h: UseWizardHydrationReturn;
  onActivated?: (ruleSetId: string, versionId: string) => void;
  onCreated?: (ruleSet: ScoringRuleSet) => Promise<void>;
  onError: (msg: string) => void;
  onLifecycleFinished: () => void;
  queryClient: QueryClient;
  setIsActivating: (busy: boolean) => void;
  setShowUnassignedConfirm: (open: boolean) => void;
  userId: string;
}): Promise<void> {
  const {
    autosave,
    h,
    onActivated,
    onCreated,
    onError,
    onLifecycleFinished,
    queryClient,
    setIsActivating,
    setShowUnassignedConfirm,
    userId,
  } = params;
  const activeRuleSetId = h.ruleSetId || h.ruleSetIdRef.current;
  const activeVersionId = h.versionId || h.versionIdRef.current;
  if (!activeRuleSetId || !activeVersionId) {
    return;
  }
  setIsActivating(true);
  try {
    if (!(await autosave.flushPendingSaves())) {
      setShowUnassignedConfirm(false);
      return;
    }
    await executeActivateDraftVersion({
      clearWorkspaceDraft: h.clearWorkspaceDraft,
      onActivated,
      onCreated,
      onLifecycleFinished,
      onStaleVersion: onError,
      queryClient,
      resetLocalCreateGuard: autosave.resetLocalCreateGuard,
      ruleSetId: activeRuleSetId,
      ruleSetName: h.step1State.name,
      suppressPendingAutosave: autosave.suppressPendingAutosave,
      userId,
      versionId: activeVersionId,
    });
    setShowUnassignedConfirm(false);
  } catch (cause) {
    onError(scoringErrorMessage(cause));
    setShowUnassignedConfirm(false);
  } finally {
    setIsActivating(false);
  }
}

/** Runs server draft deletion with consistent error/busy handling. */
export async function runConfirmDiscardAction(params: {
  autosave: Pick<UseWizardAutosaveReturn, 'resetLocalCreateGuard' | 'suppressPendingAutosave'>;
  h: UseWizardHydrationReturn;
  onCancel?: () => void;
  onError: (msg: string) => void;
  onLifecycleFinished: () => void;
  queryClient: QueryClient;
  setIsDiscarding: (busy: boolean) => void;
  setShowDiscardConfirm: (open: boolean) => void;
  userId: string;
}): Promise<void> {
  const {
    autosave,
    h,
    onCancel,
    onError,
    onLifecycleFinished,
    queryClient,
    setIsDiscarding,
    setShowDiscardConfirm,
    userId,
  } = params;
  const activeRuleSetId = h.ruleSetId || h.ruleSetIdRef.current;
  const activeVersionId = h.versionId || h.versionIdRef.current;
  if (!activeRuleSetId) {
    return;
  }
  setIsDiscarding(true);
  try {
    await executeDiscardDraftRuleSet({
      clearWorkspaceDraft: h.clearWorkspaceDraft,
      onDiscarded: () => {
        setShowDiscardConfirm(false);
        notification.success('Đã xóa bản nháp bộ tiêu chí.');
        onCancel?.();
      },
      onLifecycleFinished,
      queryClient,
      resetLocalCreateGuard: autosave.resetLocalCreateGuard,
      ruleSetId: activeRuleSetId,
      suppressPendingAutosave: autosave.suppressPendingAutosave,
      userId,
      versionId: activeVersionId,
    });
  } catch (cause) {
    onError(scoringErrorMessage(cause));
  } finally {
    setIsDiscarding(false);
  }
}

/** Flushes pending draft/keepalive work before leaving the wizard while preserving server draft. */
export async function runExitPreservingDraftAction(params: {
  applyKeepaliveCreated: (
    created: ScoringRuleSet,
    submittedInput: CreateRuleSetInput,
  ) => Promise<unknown>;
  autosave: Pick<UseWizardAutosaveReturn, 'awaitInFlightKeepaliveCreate' | 'flushPendingSaves'>;
  h: UseWizardHydrationReturn;
  onCancel?: () => void;
  queryClient: QueryClient;
  saveStep: (userId: string, ruleSetId: string, step: WizardStep) => void;
  userId: string;
}): Promise<void> {
  const { applyKeepaliveCreated, autosave, h, onCancel, queryClient, saveStep, userId } = params;
  if (!h.ruleSetIdRef.current) {
    const keepaliveCreated = await autosave.awaitInFlightKeepaliveCreate();
    if (keepaliveCreated) {
      await applyKeepaliveCreated(keepaliveCreated.created, keepaliveCreated.submittedInput);
    }
  }
  if (!(await autosave.flushPendingSaves())) {
    return;
  }
  const activeRuleSetId = h.ruleSetId || h.ruleSetIdRef.current;
  if (activeRuleSetId) {
    saveStep(userId, activeRuleSetId, h.stepRef.current);
    void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.ruleSetsRoot() });
  }
  onCancel?.();
}
