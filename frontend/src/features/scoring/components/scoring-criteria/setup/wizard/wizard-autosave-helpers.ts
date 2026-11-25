import {
  type ApplicationFormTemplateConfig,
  type CanvasDocumentBlock,
  DEFAULT_KSTN_TEMPLATE_CONFIG,
} from '@/features/admission-cycles/types/application-form-template.types';
import { updateRuleSet, updateVersionFormTemplate } from '@/features/scoring/api/scoring.api';
import type {
  CreateRuleSetInput,
  RuleSetFormTemplateResponse,
  ScoringRuleSet,
  UpdateRuleSetInput,
} from '@/features/scoring/types/scoring.types';

import type { WizardSaveStatus, WizardStep1Draft } from './wizard.types';
import {
  clearFormTemplateBackup,
  clearStep1LocalDraft,
  createKeepaliveCreateGuard,
  extractRuleSetFromKeepaliveResponse,
  getUtf8ByteLength,
  KEEPALIVE_MAX_BYTES,
  saveFormTemplateBackup,
  saveStep1LocalDraft,
  sendKeepaliveJson,
} from './wizard-draft-storage';
import { buildMetaSnapshotJsonFromCreateInput } from './wizard-state-helpers';

export type KeepaliveLeaveReason = 'pagehide' | 'visibilitychange';

export interface KeepaliveCreateResult {
  created: ScoringRuleSet;
  submittedInput: CreateRuleSetInput;
}

export interface InFlightKeepaliveCreate {
  promise: Promise<KeepaliveCreateResult | null>;
  submittedInput: CreateRuleSetInput;
}

export interface TimerBag {
  form?: number;
  formBackup?: number;
  meta?: number;
  step1Local?: number;
}

export interface KeepaliveTrackingState {
  createGuard: {
    canSend: (fingerprint: string) => boolean;
    markSent: (fingerprint: string) => void;
  };
  inFlightCreate: InFlightKeepaliveCreate | null;
  keepaliveCreatedResult: KeepaliveCreateResult | null;
  lastFormSent: string | null;
  lastMetaSent: string | null;
}

export interface AdoptedAutosaveDraft {
  ruleSetId: string;
  savedMetaJson: string;
  versionId: string;
}

export interface UseWizardAutosaveOptions {
  baseFormTemplate: ApplicationFormTemplateConfig | null;
  buildCreatePayload: () => CreateRuleSetInput;
  buildStep1Draft: () => WizardStep1Draft;
  buildUpdatePayload: () => UpdateRuleSetInput;
  cleanedBlocks: CanvasDocumentBlock[] | null;
  currentFormJson: string | null;
  currentMetaJson: string;
  disabled?: boolean;
  hasUserOrSourceContent: boolean;
  initialHasLocalDraft?: boolean;
  isFormHydrated: boolean;
  isLifecycleFinished?: () => boolean;
  isMetaHydrated: boolean;
  isStep1Valid: boolean;
  lastSavedFormJson: string;
  lastSavedMetaJson: string;
  onFlushError?: (message: string) => void;
  onFormSaved: (
    savedFormJson: string,
    response: RuleSetFormTemplateResponse,
    savedBlocks: CanvasDocumentBlock[],
  ) => void;
  onKeepaliveCreated?: (
    created: ScoringRuleSet,
    submittedInput: CreateRuleSetInput,
  ) => Promise<void> | void;
  onLocalDraftChanged?: (hasLocalDraft: boolean) => void;
  onMetaSaved: (savedMetaJson: string, updatedRuleSet: ScoringRuleSet) => void;
  pruneBlocks: (blocks: CanvasDocumentBlock[]) => CanvasDocumentBlock[];
  ruleSetId: string;
  sourceSignature: string;
  userId: string | null | undefined;
  versionId: string;
  versionUpdatedAt: string | null;
}

export interface UseWizardAutosaveReturn {
  awaitInFlightKeepaliveCreate: () => Promise<KeepaliveCreateResult | null>;
  commitAdoptedDraft: (adopted: AdoptedAutosaveDraft) => void;
  flushPendingSaves: () => Promise<boolean>;
  markSavedNow: () => void;
  resetLocalCreateGuard: () => void;
  saveFormNow: (blocks: CanvasDocumentBlock[]) => Promise<RuleSetFormTemplateResponse>;
  saveStatus: WizardSaveStatus;
  savedAtLabel: string | null;
  suppressPendingAutosave: () => void;
}

/** Creates an initial keepalive tracking state container. */
export function createKeepaliveTrackingState(): KeepaliveTrackingState {
  return {
    createGuard: createKeepaliveCreateGuard(),
    inFlightCreate: null,
    keepaliveCreatedResult: null,
    lastFormSent: null,
    lastMetaSent: null,
  };
}

export interface AbruptLeaveHooks {
  canApplyKeepaliveCreate: () => boolean;
  fetchImpl?: typeof fetch;
  onKeepaliveCreated?: (
    created: ScoringRuleSet,
    submittedInput: CreateRuleSetInput,
  ) => Promise<void> | void;
}

export interface AbruptLeaveSnapshot {
  baseFormTemplate: ApplicationFormTemplateConfig | null;
  buildCreatePayload: () => CreateRuleSetInput;
  buildStep1Draft: () => WizardStep1Draft;
  buildUpdatePayload: () => UpdateRuleSetInput;
  cleanedBlocks: CanvasDocumentBlock[] | null;
  currentFormJson: string | null;
  currentMetaJson: string;
  hasUserOrSourceContent: boolean;
  isFormHydrated: boolean;
  isMetaHydrated: boolean;
  isStep1Valid: boolean;
  lastSavedFormJson: string;
  lastSavedMetaJson: string;
  ruleSetId: string;
  userId: string | null | undefined;
  versionId: string;
  versionUpdatedAt: string | null;
}

/** Formats current local time as `HH:mm` for the saved status badge. */
export function formatCurrentTimeLabel(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

/** Clears a single active timeout handle from `TimerBag`. */
export function clearTimerKey(timers: TimerBag, key: keyof TimerBag): void {
  const handle = timers[key];
  if (handle !== undefined) {
    window.clearTimeout(handle);
    delete timers[key];
  }
}

/** Persists a Step 1 metadata update and reconciles baseline tracking. */
export async function executeMetaUpdate(params: {
  latestRef: {
    current: AbruptLeaveSnapshot & { onMetaSaved: (json: string, rs: ScoringRuleSet) => void };
  };
  markSavedNow: () => void;
  onSyncBaseline: (sentMetaJson: string) => void;
  payload: UpdateRuleSetInput;
  ruleSetId: string;
  sentMetaJson: string;
  tracking: KeepaliveTrackingState;
}): Promise<void> {
  const { latestRef, markSavedNow, onSyncBaseline, payload, ruleSetId, sentMetaJson, tracking } =
    params;
  const updated = await updateRuleSet(ruleSetId, payload);
  tracking.lastMetaSent = null;
  onSyncBaseline(sentMetaJson);
  latestRef.current.onMetaSaved(sentMetaJson, updated);
  if (latestRef.current.currentMetaJson === sentMetaJson) {
    markSavedNow();
  }
}

/** Persists a Step 3 form template with local backup and clears backup once synced. */
export async function executeFormTemplateSave(params: {
  cleaned: CanvasDocumentBlock[];
  latestRef: {
    current: AbruptLeaveSnapshot & {
      onFormSaved: (
        json: string,
        res: RuleSetFormTemplateResponse,
        blocks: CanvasDocumentBlock[],
      ) => void;
    };
  };
  markSavedNow: () => void;
  onBeforeNetwork: () => void;
  onSyncBaseline: (sentFormJson: string) => void;
  sentFormJson: string;
  targetVersionId: string;
  tracking: KeepaliveTrackingState;
}): Promise<RuleSetFormTemplateResponse> {
  const {
    cleaned,
    latestRef,
    markSavedNow,
    onBeforeNetwork,
    onSyncBaseline,
    sentFormJson,
    targetVersionId,
    tracking,
  } = params;
  const cur = latestRef.current;
  const nextConfig: ApplicationFormTemplateConfig = {
    ...(cur.baseFormTemplate ?? DEFAULT_KSTN_TEMPLATE_CONFIG),
    blocks: cleaned,
  };
  saveFormTemplateBackup(cur.userId, targetVersionId, {
    baseUpdatedAt: cur.versionUpdatedAt,
    blocks: cleaned,
    savedAt: new Date().toISOString(),
  });
  onBeforeNetwork();
  const response = await updateVersionFormTemplate(targetVersionId, nextConfig);
  tracking.lastFormSent = null;
  onSyncBaseline(sentFormJson);
  latestRef.current.onFormSaved(sentFormJson, response, cleaned);
  const liveAfterSave = latestRef.current.currentFormJson;
  if (liveAfterSave === null || liveAfterSave === sentFormJson) {
    clearFormTemplateBackup(latestRef.current.userId, targetVersionId);
    markSavedNow();
  }
  return response;
}

function canDispatchKeepalivePayload(payload: unknown, fetchImpl?: typeof fetch): boolean {
  if (!fetchImpl && typeof fetch !== 'function') {
    return false;
  }
  try {
    const serialized = JSON.stringify(payload);
    return typeof serialized === 'string' && getUtf8ByteLength(serialized) <= KEEPALIVE_MAX_BYTES;
  } catch {
    return false;
  }
}

function dispatchKeepaliveCreate(
  cur: AbruptLeaveSnapshot,
  tracking: KeepaliveTrackingState,
  reason: KeepaliveLeaveReason,
  hooks?: AbruptLeaveHooks,
): void {
  if (tracking.inFlightCreate || tracking.keepaliveCreatedResult) {
    if (reason === 'pagehide') {
      clearStep1LocalDraft(cur.userId);
    }
    return;
  }
  const submittedInput = cur.buildCreatePayload();
  const fingerprint = JSON.stringify(submittedInput);
  if (
    !tracking.createGuard.canSend(fingerprint) ||
    !canDispatchKeepalivePayload(submittedInput, hooks?.fetchImpl)
  ) {
    return;
  }
  tracking.createGuard.markSent(fingerprint);
  if (reason === 'pagehide') {
    clearStep1LocalDraft(cur.userId);
  }
  let createPromise: Promise<KeepaliveCreateResult | null> | null = null;
  createPromise = (async (): Promise<KeepaliveCreateResult | null> => {
    try {
      const response = await sendKeepaliveJson({
        fetchImpl: hooks?.fetchImpl,
        method: 'POST',
        payload: submittedInput,
        url: '/api/scoring/rule-sets',
      });
      if (!response?.ok) {
        return null;
      }
      const created = await extractRuleSetFromKeepaliveResponse(response);
      if (!created?.id) {
        return null;
      }
      clearStep1LocalDraft(cur.userId);
      const result: KeepaliveCreateResult = { created, submittedInput };
      tracking.keepaliveCreatedResult = result;
      if (hooks?.canApplyKeepaliveCreate()) {
        await hooks.onKeepaliveCreated?.(created, submittedInput);
      }
      return result;
    } finally {
      if (tracking.inFlightCreate?.promise === createPromise) {
        tracking.inFlightCreate = null;
      }
    }
  })();
  tracking.inFlightCreate = { promise: createPromise, submittedInput };
  void createPromise;
}

/** Dispatches local backups and keepalive POST/PUT flushes on `pagehide` / hidden visibility. */
export function dispatchAbruptLeaveKeepalive(
  cur: AbruptLeaveSnapshot,
  tracking: KeepaliveTrackingState,
  reason: KeepaliveLeaveReason = 'pagehide',
  hooks?: AbruptLeaveHooks,
): void {
  if (!cur.ruleSetId) {
    if (!cur.isMetaHydrated || !cur.hasUserOrSourceContent) {
      return;
    }
    saveStep1LocalDraft(cur.userId, cur.buildStep1Draft());
    if (cur.isStep1Valid) {
      dispatchKeepaliveCreate(cur, tracking, reason, hooks);
    }
    return;
  }

  if (!cur.versionId) {
    return;
  }
  if (
    cur.isMetaHydrated &&
    cur.currentMetaJson !== cur.lastSavedMetaJson &&
    cur.isStep1Valid &&
    tracking.lastMetaSent !== cur.currentMetaJson
  ) {
    const updatePayload = cur.buildUpdatePayload();
    if (canDispatchKeepalivePayload(updatePayload, hooks?.fetchImpl)) {
      const sentMetaJson = cur.currentMetaJson;
      tracking.lastMetaSent = sentMetaJson;
      void sendKeepaliveJson({
        fetchImpl: hooks?.fetchImpl,
        method: 'PUT',
        payload: updatePayload,
        url: `/api/scoring/rule-sets/${cur.ruleSetId}`,
      }).then((res) => {
        if (!res?.ok && tracking.lastMetaSent === sentMetaJson) {
          tracking.lastMetaSent = null;
        }
      });
    }
  }

  if (
    cur.isFormHydrated &&
    cur.cleanedBlocks !== null &&
    cur.currentFormJson !== null &&
    cur.currentFormJson !== cur.lastSavedFormJson
  ) {
    saveFormTemplateBackup(cur.userId, cur.versionId, {
      baseUpdatedAt: cur.versionUpdatedAt,
      blocks: cur.cleanedBlocks,
      savedAt: new Date().toISOString(),
    });
    if (tracking.lastFormSent !== cur.currentFormJson) {
      const nextConfig: ApplicationFormTemplateConfig = {
        ...(cur.baseFormTemplate ?? DEFAULT_KSTN_TEMPLATE_CONFIG),
        blocks: cur.cleanedBlocks,
      };
      const formPayload = { applicationFormTemplate: nextConfig };
      if (canDispatchKeepalivePayload(formPayload, hooks?.fetchImpl)) {
        const sentFormJson = cur.currentFormJson;
        tracking.lastFormSent = sentFormJson;
        void sendKeepaliveJson({
          fetchImpl: hooks?.fetchImpl,
          method: 'PUT',
          payload: formPayload,
          url: `/api/scoring/versions/${cur.versionId}/form-template`,
        }).then((res) => {
          if (!res?.ok && tracking.lastFormSent === sentFormJson) {
            tracking.lastFormSent = null;
          }
        });
      }
    }
  }
}

/** Dispatches keepalive leave requests when the wizard is active and mounted. */
export function runMountedKeepaliveDispatch(params: {
  isDisabled: () => boolean;
  isLifecycleFinished: () => boolean;
  isMounted: () => boolean;
  isSuppressed: () => boolean;
  markSavedNow: () => void;
  onKeepaliveCreated?: (
    created: ScoringRuleSet,
    submittedInput: CreateRuleSetInput,
  ) => Promise<void> | void;
  readSnapshot: () => AbruptLeaveSnapshot;
  reason: KeepaliveLeaveReason;
  tracking: KeepaliveTrackingState;
}): void {
  const {
    isDisabled,
    isLifecycleFinished,
    isMounted,
    isSuppressed,
    markSavedNow,
    onKeepaliveCreated,
    readSnapshot,
    reason,
    tracking,
  } = params;
  if (isSuppressed() || isDisabled()) {
    return;
  }
  const snapshot = readSnapshot();
  dispatchAbruptLeaveKeepalive(snapshot, tracking, reason, {
    canApplyKeepaliveCreate: () =>
      isMounted() && !isSuppressed() && !isDisabled() && !isLifecycleFinished(),
    onKeepaliveCreated: async (created, submittedInput) => {
      await onKeepaliveCreated?.(created, submittedInput);
      if (
        isMounted() &&
        !isSuppressed() &&
        readSnapshot().currentMetaJson === buildMetaSnapshotJsonFromCreateInput(submittedInput)
      ) {
        markSavedNow();
      }
    },
  });
}

/** Saves pending local Step 1 draft or Step 3 backup when the wizard unmounts inside the SPA. */
export function persistUnsavedOnUnmount(
  cur: AbruptLeaveSnapshot,
  tracking?: Pick<KeepaliveTrackingState, 'keepaliveCreatedResult'>,
): void {
  if (!cur.ruleSetId && cur.isMetaHydrated && cur.hasUserOrSourceContent) {
    if (!tracking?.keepaliveCreatedResult) {
      saveStep1LocalDraft(cur.userId, cur.buildStep1Draft());
    }
    return;
  }
  if (
    cur.ruleSetId &&
    cur.versionId &&
    cur.isFormHydrated &&
    cur.cleanedBlocks !== null &&
    cur.currentFormJson !== null &&
    cur.currentFormJson !== cur.lastSavedFormJson
  ) {
    saveFormTemplateBackup(cur.userId, cur.versionId, {
      baseUpdatedAt: cur.versionUpdatedAt,
      blocks: cur.cleanedBlocks,
      savedAt: new Date().toISOString(),
    });
  }
}
