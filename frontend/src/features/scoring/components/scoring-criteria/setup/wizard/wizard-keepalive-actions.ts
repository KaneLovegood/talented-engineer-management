import type { QueryClient } from '@tanstack/react-query';

import { updateRuleSet } from '@/features/scoring/api/scoring.api';
import { scoringQueryKeys } from '@/features/scoring/hooks/scoring.queries';
import type {
  CreateRuleSetInput,
  ScoringRuleSet,
  UpdateRuleSetInput,
} from '@/features/scoring/types/scoring.types';

import type { UseWizardAutosaveReturn } from './use-wizard-autosave';
import type { UseWizardHydrationReturn } from './use-wizard-hydration';
import type { WizardStep } from './wizard.types';
import {
  executeCreateDraftRuleSet,
  resolveCreatedDraftVersionId,
  STEP1_REQUIRED_FIELDS_MESSAGE,
} from './wizard-actions';
import { clearStep1LocalDraft } from './wizard-draft-storage';
import {
  buildCreateRuleSetPayload,
  buildMetaSnapshotJsonFromCreateInput,
  buildUpdateRuleSetPayload,
} from './wizard-state-helpers';

/** Hydrates wizard state & caches idempotently after a background keepalive POST creates `v1 DRAFT`. */
export async function applyKeepaliveDraftHydration(params: {
  commitAdoptedDraft: UseWizardAutosaveReturn['commitAdoptedDraft'];
  created: ScoringRuleSet;
  h: UseWizardHydrationReturn;
  keepaliveAppliedIdRef: { current: string };
  lastSavedMetaJsonRef: { current: string };
  queryClient: QueryClient;
  submittedInput: CreateRuleSetInput;
  syncWizardUrl: (step: WizardStep, ruleSetId: string, versionId: string) => void;
  userId: string;
}): Promise<{ ruleSetId: string; submittedMetaJson: string; versionId: string }> {
  const {
    commitAdoptedDraft,
    created,
    h,
    keepaliveAppliedIdRef,
    lastSavedMetaJsonRef,
    queryClient,
    submittedInput,
    syncWizardUrl,
    userId,
  } = params;
  const submittedMetaJson = buildMetaSnapshotJsonFromCreateInput(submittedInput);
  if (keepaliveAppliedIdRef.current === created.id || h.ruleSetIdRef.current === created.id) {
    const existingVersionId =
      h.versionIdRef.current || (await resolveCreatedDraftVersionId(queryClient, created));
    const keptMetaJson = lastSavedMetaJsonRef.current || submittedMetaJson;
    if (existingVersionId) {
      commitAdoptedDraft({
        ruleSetId: created.id,
        savedMetaJson: keptMetaJson,
        versionId: existingVersionId,
      });
    }
    return {
      ruleSetId: created.id,
      submittedMetaJson: keptMetaJson,
      versionId: existingVersionId,
    };
  }
  keepaliveAppliedIdRef.current = created.id;
  const createdVersionId = await resolveCreatedDraftVersionId(queryClient, created);
  h.markRuleSetCreated(created.id);
  h.clearWorkspaceDraft();
  clearStep1LocalDraft(userId);
  h.setHasLocalDraft(false);
  lastSavedMetaJsonRef.current = submittedMetaJson;
  h.setLastSavedMetaJson(submittedMetaJson);
  h.setIsMetaHydrated(true);
  h.commitDraftIds(created.id, createdVersionId);
  commitAdoptedDraft({
    ruleSetId: created.id,
    savedMetaJson: submittedMetaJson,
    versionId: createdVersionId,
  });
  queryClient.setQueryData(scoringQueryKeys.ruleSet(created.id), created);
  void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.ruleSetsRoot() });
  h.markStepSettled();
  syncWizardUrl(h.stepRef.current, created.id, createdVersionId);
  return { ruleSetId: created.id, submittedMetaJson, versionId: createdVersionId };
}

/** Syncs any Step 1 metadata edits made after a background keepalive POST succeeded. */
export async function syncPostKeepaliveMetaDiff(params: {
  currentMetaJson: string;
  queryClient: QueryClient;
  ruleSetId: string;
  submittedMetaJson: string;
  updatePayload: UpdateRuleSetInput;
}): Promise<ScoringRuleSet | null> {
  const { currentMetaJson, queryClient, ruleSetId, submittedMetaJson, updatePayload } = params;
  if (currentMetaJson === submittedMetaJson) {
    return null;
  }
  const updated = await updateRuleSet(ruleSetId, updatePayload);
  queryClient.setQueryData(scoringQueryKeys.ruleSet(ruleSetId), updated);
  void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.ruleSetsRoot() });
  return updated;
}

/** Reconciles an in-flight keepalive create or creates a new `v1 DRAFT` RuleSet on demand. */
export async function createOrReconcileDraftRuleSet(params: {
  applyKeepaliveCreated: (
    created: ScoringRuleSet,
    submittedInput: CreateRuleSetInput,
  ) => Promise<{ ruleSetId: string; submittedMetaJson: string; versionId: string }>;
  authorName: string;
  authorRole: string;
  autosave: Pick<
    UseWizardAutosaveReturn,
    'awaitInFlightKeepaliveCreate' | 'commitAdoptedDraft' | 'markSavedNow' | 'resetLocalCreateGuard'
  >;
  h: UseWizardHydrationReturn;
  initialLibraryTemplateId?: string;
  onValidationInfo: (message: string) => null;
  queryClient: QueryClient;
  syncLastSavedMetaRef: (json: string) => void;
  userId: string;
}): Promise<{ ruleSetId: string; versionId: string } | null> {
  const {
    applyKeepaliveCreated,
    authorName,
    authorRole,
    autosave,
    h,
    initialLibraryTemplateId,
    onValidationInfo,
    queryClient,
    syncLastSavedMetaRef,
    userId,
  } = params;
  const keepaliveCreated = await autosave.awaitInFlightKeepaliveCreate();
  if (keepaliveCreated) {
    const hydrated = await applyKeepaliveCreated(
      keepaliveCreated.created,
      keepaliveCreated.submittedInput,
    );
    if (h.currentMetaJson !== hydrated.submittedMetaJson) {
      if (!h.isStep1Valid) {
        return onValidationInfo(STEP1_REQUIRED_FIELDS_MESSAGE);
      }
      await syncPostKeepaliveMetaDiff({
        currentMetaJson: h.currentMetaJson,
        queryClient,
        ruleSetId: hydrated.ruleSetId,
        submittedMetaJson: hydrated.submittedMetaJson,
        updatePayload: buildUpdateRuleSetPayload({ org: h.orgMeta, state: h.step1State }),
      });
      syncLastSavedMetaRef(h.currentMetaJson);
      h.setLastSavedMetaJson(h.currentMetaJson);
      autosave.commitAdoptedDraft({
        ruleSetId: hydrated.ruleSetId,
        savedMetaJson: h.currentMetaJson,
        versionId: hydrated.versionId,
      });
    }
    autosave.markSavedNow();
    return { ruleSetId: hydrated.ruleSetId, versionId: hydrated.versionId };
  }

  if (!h.isStep1Valid) {
    return onValidationInfo(STEP1_REQUIRED_FIELDS_MESSAGE);
  }
  const payload = buildCreateRuleSetPayload({
    authorName,
    authorRole,
    initialLibraryTemplateId,
    org: h.orgMeta,
    sourceRuleSetId: h.effectiveSourceRuleSetId || undefined,
    state: h.step1State,
  });
  const { created, versionId: createdVersionId } = await executeCreateDraftRuleSet({
    hasCopySource: Boolean(h.effectiveSourceRuleSetId || initialLibraryTemplateId),
    payload,
    queryClient,
    userId,
  });
  h.markRuleSetCreated(created.id);
  h.clearWorkspaceDraft();
  autosave.resetLocalCreateGuard();
  h.setHasLocalDraft(false);
  syncLastSavedMetaRef(h.currentMetaJson);
  h.setLastSavedMetaJson(h.currentMetaJson);
  h.setIsMetaHydrated(true);
  h.commitDraftIds(created.id, createdVersionId);
  autosave.commitAdoptedDraft({
    ruleSetId: created.id,
    savedMetaJson: h.currentMetaJson,
    versionId: createdVersionId,
  });
  autosave.markSavedNow();
  return { ruleSetId: created.id, versionId: createdVersionId };
}
