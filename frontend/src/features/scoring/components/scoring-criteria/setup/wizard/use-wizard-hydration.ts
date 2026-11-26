'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  type CanvasDocumentBlock,
  DEFAULT_CANVAS_BLOCKS,
} from '@/features/admission-cycles/types/application-form-template.types';
import type { AuthUser } from '@/features/auth/types/auth.types';
import {
  criteriaQueryOptions,
  ruleSetQueryOptions,
  scoringQueryKeys,
  versionFormTemplateQueryOptions,
  versionsQueryOptions,
} from '@/features/scoring/hooks/scoring.queries';
import {
  computeFormTemplateSyncStatus,
  pruneStaleHiddenFieldLabels,
} from '@/features/scoring/utils/form-template-sync';
import { notification } from '@/lib/notification';

import { useWizardStep1State } from './use-wizard-step1-state';
import type { RuleSetCreateWizardProps, WizardStep } from './wizard.types';
import {
  buildSourceSignature,
  clearFormTemplateBackup,
  loadFormTemplateBackup,
  loadStep1LocalDraft,
  loadWizardStep,
  saveWizardStep,
} from './wizard-draft-storage';
import { resolveInitialWizardStep, shouldResumeInCreateWizard } from './wizard-routing';
import {
  createInitialStep1State,
  pickResumeVersionId,
  resolveInitialFormHydration,
  toAssignableCriteria,
} from './wizard-state-helpers';

interface UseWizardHydrationParams {
  onNonResumableDraft?: (ruleSetId: string, versionId?: string) => void;
  onUserEdit: () => void;
  props: RuleSetCreateWizardProps;
  queriesEnabled?: boolean;
  suppressStepPersist: boolean;
  user: AuthUser;
}

/** Coordinates wizard queries, version/step resolution, and Step 1/Step 3 hydration. */
export function useWizardHydration({
  onNonResumableDraft,
  onUserEdit,
  props,
  queriesEnabled = true,
  suppressStepPersist,
  user,
}: UseWizardHydrationParams) {
  const {
    initialApplicableCohort,
    initialDescription,
    initialFacultyCode,
    initialLibraryTemplateId,
    initialMajorCode,
    initialName,
    initialRuleSetId,
    initialSourceRuleSetId,
    initialStep,
    initialSystemTemplateId,
    initialTemplateKind,
    initialVersionId,
  } = props;

  const queryClient = useQueryClient();
  const userId = user.id;
  const sourceSignature = useMemo(
    () =>
      buildSourceSignature({
        libraryTemplateId: initialLibraryTemplateId,
        sourceRuleSetId: initialSourceRuleSetId,
        systemTemplateId: initialSystemTemplateId,
      }),
    [initialLibraryTemplateId, initialSourceRuleSetId, initialSystemTemplateId],
  );

  const [bootstrap] = useState(() => {
    const localDraft = initialRuleSetId ? null : loadStep1LocalDraft(userId, sourceSignature);
    const savedStep = initialRuleSetId ? loadWizardStep(userId, initialRuleSetId) : null;
    const step1 = createInitialStep1State({
      localDraft,
      props: {
        initialApplicableCohort,
        initialDescription,
        initialFacultyCode,
        initialMajorCode,
        initialName,
        initialTemplateKind,
      },
    });
    const requestedStep = initialStep ?? savedStep;
    const deterministicStep = !initialRuleSetId || (Boolean(requestedStep) && requestedStep !== 3);
    const startingStep: WizardStep = initialRuleSetId
      ? resolveInitialWizardStep({
          criteriaCount: 0,
          hasRuleSetId: true,
          savedStep,
          urlStep: initialStep,
        })
      : 1;
    return {
      deterministicStep,
      hasLocalDraft: Boolean(localDraft),
      savedStep,
      startingStep,
      step1,
    };
  });

  const [ruleSetId, setRuleSetId] = useState(initialRuleSetId ?? '');
  const [versionId, setVersionId] = useState(initialVersionId ?? '');
  const [step, setStep] = useState<WizardStep>(bootstrap.startingStep);
  const [isFormHydrated, setIsFormHydrated] = useState(false);
  const [formResetNonce, setFormResetNonce] = useState(0);
  const [lastSavedFormJson, setLastSavedFormJson] = useState('');
  const [liveBlocks, setLiveBlocks] = useState<CanvasDocumentBlock[] | null>(null);

  const initialStepSettledRef = useRef(bootstrap.deterministicStep);
  const hydratedFormVersionIdRef = useRef('');
  const ruleSetIdRef = useRef(ruleSetId);
  const versionIdRef = useRef(versionId);
  const stepRef = useRef<WizardStep>(bootstrap.startingStep);
  const nonResumableHandledRef = useRef(false);

  useEffect(() => {
    ruleSetIdRef.current = ruleSetId;
    versionIdRef.current = versionId;
    stepRef.current = step;
  }, [ruleSetId, step, versionId]);

  const ruleSetQuery = useQuery(
    ruleSetQueryOptions(ruleSetId, queriesEnabled && Boolean(ruleSetId)),
  );
  const versionsQuery = useQuery({
    ...versionsQueryOptions(ruleSetId),
    enabled: queriesEnabled && Boolean(ruleSetId),
  });
  const versions = useMemo(() => versionsQuery.data ?? [], [versionsQuery.data]);
  const selectedVersion = useMemo(
    () => versions.find((item) => item.id === versionId) ?? null,
    [versionId, versions],
  );

  const isResumableDraft = useMemo(() => {
    if (
      !initialRuleSetId ||
      !ruleSetQuery.isSuccess ||
      !versionsQuery.isSuccess ||
      !ruleSetQuery.data ||
      !versionsQuery.data
    ) {
      return true;
    }
    const loaded = ruleSetQuery.data;
    const loadedFlags = loaded as typeof loaded & {
      isSystemTemplate?: boolean;
      templateCode?: string | null;
    };
    return shouldResumeInCreateWizard({
      isManageable: loaded.isManageable,
      isSystemTemplate: Boolean(loadedFlags.isSystemTemplate || loadedFlags.templateCode),
      ruleSet: loaded,
      versions: versionsQuery.data,
    });
  }, [
    initialRuleSetId,
    ruleSetQuery.data,
    ruleSetQuery.isSuccess,
    versionsQuery.data,
    versionsQuery.isSuccess,
  ]);
  const isNonResumable = Boolean(initialRuleSetId) && !isResumableDraft;

  useEffect(() => {
    if (
      !isNonResumable ||
      !queriesEnabled ||
      nonResumableHandledRef.current ||
      !ruleSetQuery.data ||
      !versionsQuery.data
    ) {
      return;
    }
    nonResumableHandledRef.current = true;
    onNonResumableDraft?.(
      ruleSetQuery.data.id,
      (initialVersionId || versionsQuery.data[0]?.id) ?? undefined,
    );
  }, [
    initialVersionId,
    isNonResumable,
    onNonResumableDraft,
    queriesEnabled,
    ruleSetQuery.data,
    versionsQuery.data,
  ]);

  const criteriaQuery = useQuery({
    ...criteriaQueryOptions(versionId),
    enabled: queriesEnabled && Boolean(versionId) && !isNonResumable,
  });
  const criteria = useMemo(() => criteriaQuery.data ?? [], [criteriaQuery.data]);
  const assignableCriteria = useMemo(() => toAssignableCriteria(criteria), [criteria]);
  const formTemplateQuery = useQuery(
    versionFormTemplateQueryOptions(
      versionId,
      queriesEnabled && Boolean(versionId) && !isNonResumable,
    ),
  );

  const step1 = useWizardStep1State({
    hasInitialLocalDraft: bootstrap.hasLocalDraft,
    initialStep1State: bootstrap.step1,
    isRuleSetSuccess: ruleSetQuery.isSuccess,
    loadedRuleSet: ruleSetQuery.data,
    onUserEdit,
    props,
    ruleSetId,
  });

  const cleanedBlocks = useMemo(
    () => (liveBlocks ? pruneStaleHiddenFieldLabels(liveBlocks, assignableCriteria) : null),
    [assignableCriteria, liveBlocks],
  );
  const currentFormJson = useMemo(
    () => (cleanedBlocks ? JSON.stringify(cleanedBlocks) : null),
    [cleanedBlocks],
  );

  const effectiveFormBlocks =
    liveBlocks ?? formTemplateQuery.data?.applicationFormTemplate?.blocks ?? null;
  const formSync = useMemo(() => {
    if (criteriaQuery.isError) {
      return computeFormTemplateSyncStatus({
        criteria: [],
        formTemplate: null,
        templateKind: step1.step1State.templateKind,
      });
    }
    return computeFormTemplateSyncStatus({
      criteria,
      formTemplate: effectiveFormBlocks ? { blocks: effectiveFormBlocks } : null,
      templateKind: step1.step1State.templateKind,
    });
  }, [criteria, criteriaQuery.isError, effectiveFormBlocks, step1.step1State.templateKind]);

  // Select target versionId (favoring v1 DRAFT if omitted).
  useEffect(() => {
    if (!ruleSetId || !versionsQuery.isSuccess) {
      return;
    }
    const resolvedId = pickResumeVersionId(versions, initialVersionId);
    if (resolvedId && resolvedId !== versionId) {
      setVersionId(resolvedId);
    }
  }, [initialVersionId, ruleSetId, versionId, versions, versionsQuery.isSuccess]);

  // Settle initial step once criteriaQuery resolves when no urlStep/savedStep existed.
  useEffect(() => {
    if (
      initialStepSettledRef.current ||
      !ruleSetId ||
      !versionId ||
      (!criteriaQuery.isSuccess && !criteriaQuery.isError)
    ) {
      return;
    }
    const resolved = resolveInitialWizardStep({
      criteriaCount: criteriaQuery.data?.length ?? 0,
      hasRuleSetId: true,
      savedStep: bootstrap.savedStep,
      urlStep: initialStep,
    });
    initialStepSettledRef.current = true;
    setStep(resolved);
  }, [
    bootstrap.savedStep,
    criteriaQuery.data?.length,
    criteriaQuery.isError,
    criteriaQuery.isSuccess,
    initialStep,
    ruleSetId,
    versionId,
  ]);

  // Hydrate Step 3 form baseline + recover newer local backup once queries succeed.
  useEffect(() => {
    if (!ruleSetId || !versionId) {
      hydratedFormVersionIdRef.current = '';
      setIsFormHydrated(false);
      return;
    }
    if (
      isNonResumable ||
      hydratedFormVersionIdRef.current === versionId ||
      !versionsQuery.isSuccess ||
      !formTemplateQuery.isSuccess ||
      !criteriaQuery.isSuccess ||
      formTemplateQuery.isFetching ||
      criteriaQuery.isFetching
    ) {
      return;
    }
    hydratedFormVersionIdRef.current = versionId;
    const result = resolveInitialFormHydration({
      assignableCriteria,
      backup: loadFormTemplateBackup(userId, versionId),
      defaultBlocks: DEFAULT_CANVAS_BLOCKS,
      savedBlocks: formTemplateQuery.data?.applicationFormTemplate?.blocks,
      versionUpdatedAt: selectedVersion?.updatedAt ?? null,
    });
    if (result.restoredBlocks) {
      setLiveBlocks(result.restoredBlocks);
      notification.info('Đã khôi phục thay đổi mẫu đơn chưa kịp lưu từ phiên trước.');
    } else if (result.shouldClearStaleBackup) {
      clearFormTemplateBackup(userId, versionId);
    }
    setLastSavedFormJson(result.lastSavedFormJson);
    setIsFormHydrated(true);
  }, [
    assignableCriteria,
    criteriaQuery.isFetching,
    criteriaQuery.isSuccess,
    formTemplateQuery.data?.applicationFormTemplate?.blocks,
    formTemplateQuery.isFetching,
    formTemplateQuery.isSuccess,
    isNonResumable,
    ruleSetId,
    selectedVersion?.updatedAt,
    userId,
    versionId,
    versionsQuery.isSuccess,
  ]);

  // Persist current wizard step per userId and ruleSetId once settled.
  useEffect(() => {
    if (ruleSetId && userId && initialStepSettledRef.current && !suppressStepPersist) {
      saveWizardStep(userId, ruleSetId, step);
    }
  }, [ruleSetId, step, suppressStepPersist, userId]);

  const pruneBlocks = useCallback(
    (blocks: CanvasDocumentBlock[]) => pruneStaleHiddenFieldLabels(blocks, assignableCriteria),
    [assignableCriteria],
  );

  const markStepSettled = useCallback(() => {
    initialStepSettledRef.current = true;
  }, []);

  const commitDraftIds = useCallback((nextRuleSetId: string, nextVersionId: string) => {
    ruleSetIdRef.current = nextRuleSetId;
    versionIdRef.current = nextVersionId;
    setRuleSetId(nextRuleSetId);
    setVersionId(nextVersionId);
  }, []);

  const updateStep = useCallback((nextStep: WizardStep) => {
    stepRef.current = nextStep;
    setStep(nextStep);
  }, []);

  const resetFormTemplateFromServer = useCallback(async () => {
    const activeVersionId = versionIdRef.current;
    const activeRuleSetId = ruleSetIdRef.current;
    hydratedFormVersionIdRef.current = '';
    setLiveBlocks(null);
    setIsFormHydrated(false);
    setLastSavedFormJson('');
    setFormResetNonce((prev) => prev + 1);
    if (userId && activeVersionId) {
      clearFormTemplateBackup(userId, activeVersionId);
    }
    if (activeVersionId) {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: scoringQueryKeys.versionFormTemplate(activeVersionId),
        }),
        activeRuleSetId
          ? queryClient.invalidateQueries({
              queryKey: scoringQueryKeys.ruleSetFormTemplate(activeRuleSetId),
            })
          : Promise.resolve(),
      ]);
    }
  }, [queryClient, userId]);

  const hydrationError =
    queriesEnabled && Boolean(ruleSetId)
      ? (ruleSetQuery.error ?? versionsQuery.error ?? null)
      : null;
  const criteriaError = queriesEnabled && Boolean(versionId) ? (criteriaQuery.error ?? null) : null;
  const formTemplateError =
    queriesEnabled && Boolean(versionId) ? (formTemplateQuery.error ?? null) : null;

  const { error: ruleSetError, refetch: refetchRuleSet } = ruleSetQuery;
  const { error: versionsError, refetch: refetchVersions } = versionsQuery;
  const { refetch: refetchCriteria } = criteriaQuery;
  const { refetch: refetchFormTemplate } = formTemplateQuery;

  const retryHydration = useCallback(async () => {
    await Promise.all([
      ruleSetError ? refetchRuleSet() : Promise.resolve(),
      versionsError ? refetchVersions() : Promise.resolve(),
    ]);
  }, [refetchRuleSet, refetchVersions, ruleSetError, versionsError]);

  const retryCriteria = useCallback(async () => {
    if (versionIdRef.current) {
      await refetchCriteria();
    }
  }, [refetchCriteria]);

  const retryFormTemplate = useCallback(async () => {
    if (versionIdRef.current) {
      await refetchFormTemplate();
    }
  }, [refetchFormTemplate]);

  return {
    ...step1,
    cleanedBlocks,
    commitDraftIds,
    criteria,
    criteriaError,
    criteriaQuery,
    currentFormJson,
    formResetNonce,
    formSync,
    formTemplateError,
    formTemplateQuery,
    hasInitialLocalDraft: bootstrap.hasLocalDraft,
    hydrationError,
    isFormHydrated,
    isNonResumable,
    lastSavedFormJson,
    liveBlocks,
    markStepSettled,
    pruneBlocks,
    resetFormTemplateFromServer,
    retryCriteria,
    retryFormTemplate,
    retryHydration,
    ruleSet: ruleSetQuery.data ?? null,
    ruleSetId,
    ruleSetIdRef,
    selectedVersion,
    setIsFormHydrated,
    setLastSavedFormJson,
    setLiveBlocks,
    setRuleSetId,
    setStep: updateStep,
    setVersionId,
    sourceSignature,
    step,
    stepRef,
    versionId,
    versionIdRef,
  };
}

export type UseWizardHydrationReturn = ReturnType<typeof useWizardHydration>;
