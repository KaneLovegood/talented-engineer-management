'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useAuthSession } from '@/features/auth/components/auth-session-provider';
import { scoringErrorMessage } from '@/features/scoring/api/scoring.api';
import { scoringQueryKeys } from '@/features/scoring/hooks/scoring.queries';
import type { CreateRuleSetInput, ScoringRuleSet } from '@/features/scoring/types/scoring.types';
import { notification } from '@/lib/notification';

import { useWizardAutosave, type UseWizardAutosaveReturn } from './use-wizard-autosave';
import { useWizardHydration } from './use-wizard-hydration';
import type { RuleSetCreateWizardProps, WizardStep } from './wizard.types';
import {
  getActivatePreconditionError,
  runConfirmActivateAction,
  runConfirmDiscardAction,
  runExitPreservingDraftAction,
  runSaveDraftNowAction,
} from './wizard-actions';
import { clearAllWizardLocalState, saveWizardStep } from './wizard-draft-storage';
import {
  applyKeepaliveDraftHydration,
  createOrReconcileDraftRuleSet,
} from './wizard-keepalive-actions';
import { buildWizardUrl, getWizardStepAccess } from './wizard-routing';
import {
  buildCreateRuleSetPayload,
  buildStep1FieldsProps,
  buildStep1LocalDraft,
  buildUpdateRuleSetPayload,
  resolveAuthorIdentity,
} from './wizard-state-helpers';

/** Orchestrates the 3-step RuleSet creation/resume wizard lifecycle, auto-save, and activation. */
export function useRuleSetWizard(props: RuleSetCreateWizardProps) {
  const { initialLibraryTemplateId, onActivated, onCancel, onCreated, onNonResumableDraft } = props;
  const { user } = useAuthSession();
  const queryClient = useQueryClient();
  const router = useRouter();
  const userId = user.id;
  const { authorName, authorRole } = useMemo(() => resolveAuthorIdentity(user), [user]);

  const [isSubViewOpen, setIsSubViewOpen] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [isActivating, setIsActivating] = useState(false);
  const [isDiscarding, setIsDiscarding] = useState(false);
  const [isLifecycleFinished, setIsLifecycleFinished] = useState(false);
  const [showUnassignedConfirm, setShowUnassignedConfirm] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isLifecycleFinishedRef = useRef(false);
  const isActivatingRequestRef = useRef(false);
  const keepaliveAppliedIdRef = useRef('');
  const lastSavedMetaJsonRef = useRef('');
  const commitAdoptedDraftRef = useRef<UseWizardAutosaveReturn['commitAdoptedDraft']>(() => {});
  const suppressAutosaveRef = useRef<() => void>(() => {});

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const handleNonResumableDraft = useCallback(
    (targetRuleSetId: string, targetVersionId?: string) => {
      isLifecycleFinishedRef.current = true;
      setIsLifecycleFinished(true);
      suppressAutosaveRef.current();
      onNonResumableDraft?.(targetRuleSetId, targetVersionId);
    },
    [onNonResumableDraft],
  );

  const h = useWizardHydration({
    onNonResumableDraft: handleNonResumableDraft,
    onUserEdit: clearError,
    props,
    queriesEnabled: !isLifecycleFinished,
    suppressStepPersist: isActivating || isDiscarding || isLifecycleFinished,
    user,
  });

  const syncWizardUrl = useCallback(
    (targetStep: WizardStep, targetRuleSetId: string, targetVersionId: string) => {
      saveWizardStep(userId, targetRuleSetId, targetStep);
      const url = buildWizardUrl({
        ruleSetId: targetRuleSetId,
        step: targetStep,
        versionId: targetVersionId || undefined,
      });
      router.replace(url, { scroll: false });
    },
    [router, userId],
  );

  const applyKeepaliveCreated = useCallback(
    (created: ScoringRuleSet, submittedInput: CreateRuleSetInput) =>
      applyKeepaliveDraftHydration({
        commitAdoptedDraft: (adopted) => commitAdoptedDraftRef.current(adopted),
        created,
        h,
        keepaliveAppliedIdRef,
        lastSavedMetaJsonRef,
        queryClient,
        submittedInput,
        syncWizardUrl,
        userId,
      }),
    [h, queryClient, syncWizardUrl, userId],
  );

  const isBusyOrFinished = isActivating || isDiscarding || isTransitioning || isLifecycleFinished;

  const autosave = useWizardAutosave({
    baseFormTemplate: h.formTemplateQuery.data?.applicationFormTemplate ?? null,
    buildCreatePayload: () =>
      buildCreateRuleSetPayload({
        authorName,
        authorRole,
        initialLibraryTemplateId,
        org: h.orgMeta,
        sourceRuleSetId: h.effectiveSourceRuleSetId || undefined,
        state: h.step1State,
      }),
    buildStep1Draft: () =>
      buildStep1LocalDraft({ sourceSignature: h.sourceSignature, state: h.step1State }),
    buildUpdatePayload: () => buildUpdateRuleSetPayload({ org: h.orgMeta, state: h.step1State }),
    cleanedBlocks: h.cleanedBlocks,
    currentFormJson: h.currentFormJson,
    currentMetaJson: h.currentMetaJson,
    disabled: isBusyOrFinished,
    hasUserOrSourceContent: h.hasUserOrSourceContent,
    initialHasLocalDraft: h.hasInitialLocalDraft,
    isFormHydrated: h.isFormHydrated,
    isLifecycleFinished: () => isLifecycleFinishedRef.current,
    isMetaHydrated: h.isMetaHydrated,
    isStep1Valid: h.isStep1Valid,
    lastSavedFormJson: h.lastSavedFormJson,
    lastSavedMetaJson: h.lastSavedMetaJson,
    onFlushError: (message) => {
      setError(message);
      notification.error(message);
    },
    onFormSaved: (savedFormJson, response) => {
      const activeVersionId = h.versionId || h.versionIdRef.current;
      const activeRuleSetId = h.ruleSetId || h.ruleSetIdRef.current;
      h.setLastSavedFormJson(savedFormJson);
      if (activeVersionId) {
        queryClient.setQueryData(scoringQueryKeys.versionFormTemplate(activeVersionId), response);
      }
      if (activeRuleSetId) {
        void queryClient.invalidateQueries({
          queryKey: scoringQueryKeys.ruleSetFormTemplate(activeRuleSetId),
        });
        void queryClient.invalidateQueries({
          queryKey: scoringQueryKeys.versions(activeRuleSetId),
        });
      }
    },
    onKeepaliveCreated: async (created, submittedInput) => {
      if (!isLifecycleFinishedRef.current) {
        await applyKeepaliveCreated(created, submittedInput);
      }
    },
    onLocalDraftChanged: h.setHasLocalDraft,
    onMetaSaved: (savedJson, updated) => {
      h.setLastSavedMetaJson(savedJson);
      queryClient.setQueryData<ScoringRuleSet>(
        scoringQueryKeys.ruleSet(updated.id || h.ruleSetId || h.ruleSetIdRef.current),
        updated,
      );
      void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.ruleSetsRoot() });
    },
    pruneBlocks: h.pruneBlocks,
    ruleSetId: h.ruleSetId,
    sourceSignature: h.sourceSignature,
    userId,
    versionId: h.versionId,
    versionUpdatedAt: h.selectedVersion?.updatedAt ?? null,
  });

  useEffect(() => {
    commitAdoptedDraftRef.current = autosave.commitAdoptedDraft;
    suppressAutosaveRef.current = autosave.suppressPendingAutosave;
    lastSavedMetaJsonRef.current = h.lastSavedMetaJson;
  }, [autosave.commitAdoptedDraft, autosave.suppressPendingAutosave, h.lastSavedMetaJson]);

  const syncStepAndUrl = useCallback(
    (targetRuleSetId: string, targetVersionId: string, targetStep: WizardStep) => {
      h.markStepSettled();
      h.setStep(targetStep);
      syncWizardUrl(targetStep, targetRuleSetId, targetVersionId);
    },
    [h, syncWizardUrl],
  );

  const failValidation = useCallback((msg: string, kind: 'error' | 'info' = 'error'): null => {
    setError(msg);
    notification[kind](msg);
    return null;
  }, []);

  const ensureDraftCreated = useCallback(async (): Promise<{
    ruleSetId: string;
    versionId: string;
  } | null> => {
    if (isLifecycleFinishedRef.current) {
      return null;
    }
    const existingRuleSetId = h.ruleSetId || h.ruleSetIdRef.current;
    const existingVersionId = h.versionId || h.versionIdRef.current;
    if (existingRuleSetId && existingVersionId) {
      return { ruleSetId: existingRuleSetId, versionId: existingVersionId };
    }
    setIsTransitioning(true);
    setError(null);
    try {
      return await createOrReconcileDraftRuleSet({
        applyKeepaliveCreated,
        authorName,
        authorRole,
        autosave,
        h,
        initialLibraryTemplateId,
        onValidationInfo: (msg) => failValidation(msg, 'info'),
        queryClient,
        syncLastSavedMetaRef: (json) => {
          lastSavedMetaJsonRef.current = json;
        },
        userId,
      });
    } catch (cause) {
      return failValidation(scoringErrorMessage(cause));
    } finally {
      setIsTransitioning(false);
    }
  }, [
    applyKeepaliveCreated,
    authorName,
    authorRole,
    autosave,
    failValidation,
    h,
    initialLibraryTemplateId,
    queryClient,
    userId,
  ]);

  const isStep1Complete = h.isMetaHydrated ? h.isStep1Valid : Boolean(h.ruleSetId);

  const goToStep = useCallback(
    async (targetStep: WizardStep) => {
      setError(null);
      const activeRuleSetId = h.ruleSetId || h.ruleSetIdRef.current;
      const activeVersionId = h.versionId || h.versionIdRef.current;
      if (targetStep === h.step && (activeRuleSetId || targetStep === 1)) {
        return;
      }
      const access = getWizardStepAccess({
        criteriaCount: h.criteria.length,
        hasRuleSetId: Boolean(activeRuleSetId),
        isStep1Complete,
      });
      if (targetStep === 2 && !access.canAccessStep2) {
        if (access.step2LockedReason) {
          failValidation(access.step2LockedReason, 'info');
        }
        return;
      }
      if (targetStep === 3 && !access.canAccessStep3) {
        if (access.step3LockedReason) {
          failValidation(access.step3LockedReason, 'info');
        }
        return;
      }
      if (!activeRuleSetId) {
        if (targetStep === 1) {
          h.setStep(1);
          return;
        }
        const created = await ensureDraftCreated();
        if (created) {
          syncStepAndUrl(created.ruleSetId, created.versionId, targetStep);
        }
        return;
      }
      if (await autosave.flushPendingSaves()) {
        syncStepAndUrl(activeRuleSetId, activeVersionId, targetStep);
      }
    },
    [autosave, ensureDraftCreated, failValidation, h, isStep1Complete, syncStepAndUrl],
  );

  const markLifecycleFinished = useCallback(() => {
    isLifecycleFinishedRef.current = true;
    setIsLifecycleFinished(true);
  }, []);

  const confirmActivate = useCallback(async () => {
    setError(null);
    await runConfirmActivateAction({
      autosave,
      h,
      onActivated,
      onCreated,
      onError: failValidation,
      onLifecycleFinished: markLifecycleFinished,
      queryClient,
      setIsActivating,
      setShowUnassignedConfirm,
      userId,
    });
  }, [
    autosave,
    failValidation,
    h,
    markLifecycleFinished,
    onActivated,
    onCreated,
    queryClient,
    userId,
  ]);

  const requestActivate = useCallback(async () => {
    if (isActivatingRequestRef.current) {
      return;
    }
    setError(null);
    const activeRuleSetId = h.ruleSetId || h.ruleSetIdRef.current;
    const activeVersionId = h.versionId || h.versionIdRef.current;
    if (!activeRuleSetId || !activeVersionId) {
      failValidation('Cần tạo bản nháp và thêm ít nhất 1 tiêu chí trước khi kích hoạt.');
      return;
    }
    isActivatingRequestRef.current = true;
    try {
      if (!(await autosave.flushPendingSaves())) {
        return;
      }
      const preconditionError = getActivatePreconditionError({
        criteriaCount: h.criteria.length,
        orphanedCodes: h.formSync.orphanedCodes,
      });
      if (preconditionError) {
        failValidation(preconditionError);
        return;
      }
      if (h.step1State.templateKind === 'ADMISSION' && h.formSync.unassignedCriteria.length > 0) {
        setShowUnassignedConfirm(true);
        return;
      }
      await confirmActivate();
    } finally {
      isActivatingRequestRef.current = false;
    }
  }, [autosave, confirmActivate, failValidation, h]);

  const handleNextStep = useCallback(async () => {
    if (h.step === 1) {
      await goToStep(2);
    } else if (h.step === 2) {
      await goToStep(3);
    } else {
      await requestActivate();
    }
  }, [goToStep, h.step, requestActivate]);

  const handleSaveDraftNow = useCallback(async () => {
    setError(null);
    await runSaveDraftNowAction({
      applyKeepaliveCreated,
      autosave,
      ensureDraftCreated,
      h,
      syncStepAndUrl,
    });
  }, [applyKeepaliveCreated, autosave, ensureDraftCreated, h, syncStepAndUrl]);

  const handleExitPreservingDraft = useCallback(
    () =>
      runExitPreservingDraftAction({
        applyKeepaliveCreated,
        autosave,
        h,
        onCancel,
        queryClient,
        saveStep: saveWizardStep,
        userId,
      }),
    [applyKeepaliveCreated, autosave, h, onCancel, queryClient, userId],
  );

  const handleExitOnError = useCallback(() => {
    onCancel?.();
  }, [onCancel]);

  const requestDiscardDraft = useCallback(() => {
    if (!h.ruleSetId && !h.ruleSetIdRef.current) {
      markLifecycleFinished();
      autosave.suppressPendingAutosave();
      clearAllWizardLocalState(userId);
      h.clearWorkspaceDraft();
      autosave.resetLocalCreateGuard();
      h.setHasLocalDraft(false);
      notification.success('Đã xóa bản nháp tạm trên trình duyệt.');
      onCancel?.();
      return;
    }
    setShowDiscardConfirm(true);
  }, [autosave, h, markLifecycleFinished, onCancel, userId]);

  const confirmDiscardDraft = useCallback(async () => {
    if (!h.ruleSetId && !h.ruleSetIdRef.current) {
      requestDiscardDraft();
      return;
    }
    setError(null);
    await runConfirmDiscardAction({
      autosave,
      h,
      onCancel,
      onError: failValidation,
      onLifecycleFinished: markLifecycleFinished,
      queryClient,
      setIsDiscarding,
      setShowDiscardConfirm,
      userId,
    });
  }, [
    autosave,
    failValidation,
    h,
    markLifecycleFinished,
    onCancel,
    queryClient,
    requestDiscardDraft,
    userId,
  ]);

  const step1Fields = useMemo(
    () =>
      buildStep1FieldsProps({
        availableMajors: h.availableMajors,
        copySourceName: h.copySourceName,
        facultyOptions: h.facultyOptions,
        isLoadingOrganization: h.isLoadingOrganization,
        onManagingDepartmentChange: h.handleManagingDepartmentChange,
        organizationCount: h.organizationCount,
        organizationError: h.organizationError,
        saving: isBusyOrFinished,
        selectedFacultyCode: h.orgMeta.effectiveFacultyCode,
        state: h.step1State,
        updateStep1: h.updateStep1,
      }),
    [
      h.availableMajors,
      h.copySourceName,
      h.facultyOptions,
      h.handleManagingDepartmentChange,
      h.isLoadingOrganization,
      h.orgMeta.effectiveFacultyCode,
      h.organizationCount,
      h.organizationError,
      h.step1State,
      h.updateStep1,
      isBusyOrFinished,
    ],
  );

  const hasAnyDraftToDiscard = Boolean(
    h.ruleSetId ||
    h.hasLocalDraft ||
    h.step1State.name.trim() ||
    h.step1State.description.trim() ||
    h.step1State.applicableCohort.trim(),
  );
  const canProceedFromStep1 = h.isStep1Valid && !isBusyOrFinished;

  return {
    canProceedFromStep1,
    confirmActivate,
    confirmDiscardDraft,
    copySourceName: h.copySourceName,
    criteria: h.criteria,
    criteriaError: h.criteriaError,
    criteriaQuery: h.criteriaQuery,
    error,
    formResetNonce: h.formResetNonce,
    formSync: h.formSync,
    formTemplateError: h.formTemplateError,
    formTemplateQuery: h.formTemplateQuery,
    goToStep,
    handleExitOnError,
    handleExitPreservingDraft,
    handleNextStep,
    handleSaveDraftNow,
    hasAnyDraftToDiscard,
    hydrationError: h.hydrationError,
    isActivating,
    isDiscarding,
    isFormHydrated: h.isFormHydrated,
    isNonResumable: h.isNonResumable,
    isStep1Complete,
    isStep1Valid: h.isStep1Valid,
    isSubViewOpen,
    isTransitioning,
    liveBlocks: h.liveBlocks,
    requestActivate,
    requestDiscardDraft,
    resetFormTemplateFromServer: h.resetFormTemplateFromServer,
    retryCriteria: h.retryCriteria,
    retryFormTemplate: h.retryFormTemplate,
    retryHydration: h.retryHydration,
    ruleSet: h.ruleSet,
    ruleSetId: h.ruleSetId,
    saveFormBlocksNow: autosave.saveFormNow,
    saveStatus: autosave.saveStatus,
    savedAtLabel: autosave.savedAtLabel,
    setError,
    setIsSubViewOpen,
    setLiveBlocks: h.setLiveBlocks,
    setShowDiscardConfirm,
    setShowUnassignedConfirm,
    showDiscardConfirm,
    showUnassignedConfirm,
    step: h.step,
    step1Fields,
    versionId: h.versionId,
    versionNumber: h.selectedVersion?.versionNumber ?? 1,
  };
}

export type UseRuleSetWizardReturn = ReturnType<typeof useRuleSetWizard>;
