'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import type { CanvasDocumentBlock } from '@/features/admission-cycles/types/application-form-template.types';
import { scoringErrorMessage } from '@/features/scoring/api/scoring.api';
import type { RuleSetFormTemplateResponse } from '@/features/scoring/types/scoring.types';

import type { WizardSaveStatus } from './wizard.types';
import {
  type AdoptedAutosaveDraft,
  clearTimerKey,
  createKeepaliveTrackingState,
  executeFormTemplateSave,
  executeMetaUpdate,
  formatCurrentTimeLabel,
  type KeepaliveCreateResult,
  type KeepaliveTrackingState,
  persistUnsavedOnUnmount,
  runMountedKeepaliveDispatch,
  type TimerBag,
  type UseWizardAutosaveOptions,
  type UseWizardAutosaveReturn,
} from './wizard-autosave-helpers';
import {
  clearStep1LocalDraft,
  saveFormTemplateBackup,
  saveStep1LocalDraft,
} from './wizard-draft-storage';

export type {
  AdoptedAutosaveDraft,
  UseWizardAutosaveOptions,
  UseWizardAutosaveReturn,
} from './wizard-autosave-helpers';

const STEP1_LOCAL_DEBOUNCE_MS = 300;
const META_SAVE_DEBOUNCE_MS = 800;
const FORM_BACKUP_DEBOUNCE_MS = 300;
const FORM_SAVE_DEBOUNCE_MS = 1_200;

/** Coordinates debounced Step 1/3 auto-save, local backups, keepalive flushes, and manual flush. */
export function useWizardAutosave(options: UseWizardAutosaveOptions): UseWizardAutosaveReturn {
  const [saveStatus, setSaveStatus] = useState<WizardSaveStatus>(() =>
    options.initialHasLocalDraft ? 'local-saved' : 'idle',
  );
  const [savedAtLabel, setSavedAtLabel] = useState<string | null>(null);

  const latestRef = useRef(options);
  const timersRef = useRef<TimerBag>({});
  const metaPromiseRef = useRef<Promise<unknown> | null>(null);
  const formPromiseRef = useRef<Promise<unknown> | null>(null);
  const prevRuleSetIdRef = useRef(options.ruleSetId);
  const prevVersionIdRef = useRef(options.versionId);
  const lastSavedMetaRef = useRef(options.lastSavedMetaJson);
  const lastSavedFormRef = useRef(options.lastSavedFormJson);
  const pendingMetaBaselineRef = useRef<string | null>(null);
  const pendingFormBaselineRef = useRef<string | null>(null);
  const adoptedDraftRef = useRef<AdoptedAutosaveDraft | null>(null);
  const trackingRef = useRef<KeepaliveTrackingState>(createKeepaliveTrackingState());
  const hadLocalDraftRef = useRef(Boolean(options.initialHasLocalDraft));
  const isMountedRef = useRef(true);
  const suppressedRef = useRef(false);

  useEffect(() => {
    const adopted = adoptedDraftRef.current;
    if (adopted) {
      if (options.ruleSetId && (options.versionId || !adopted.versionId)) {
        adoptedDraftRef.current = null;
      } else {
        latestRef.current = {
          ...options,
          isMetaHydrated: true,
          lastSavedMetaJson: adopted.savedMetaJson,
          ruleSetId: options.ruleSetId || adopted.ruleSetId,
          versionId: options.versionId || adopted.versionId,
        };
        return;
      }
    }
    latestRef.current = options;
  });

  useEffect(() => {
    if (adoptedDraftRef.current && !options.ruleSetId) {
      return;
    }
    if (prevRuleSetIdRef.current !== options.ruleSetId) {
      prevRuleSetIdRef.current = options.ruleSetId;
      pendingMetaBaselineRef.current = null;
      lastSavedMetaRef.current = options.lastSavedMetaJson;
      return;
    }
    if (pendingMetaBaselineRef.current === options.lastSavedMetaJson) {
      pendingMetaBaselineRef.current = null;
    } else if (pendingMetaBaselineRef.current === null) {
      lastSavedMetaRef.current = options.lastSavedMetaJson;
    }
  }, [options.lastSavedMetaJson, options.ruleSetId]);

  useEffect(() => {
    if (adoptedDraftRef.current && !options.versionId) {
      return;
    }
    if (prevVersionIdRef.current !== options.versionId || !options.isFormHydrated) {
      prevVersionIdRef.current = options.versionId;
      pendingFormBaselineRef.current = null;
      lastSavedFormRef.current = options.lastSavedFormJson;
      trackingRef.current.lastFormSent = null;
      return;
    }
    if (pendingFormBaselineRef.current === options.lastSavedFormJson) {
      pendingFormBaselineRef.current = null;
    } else if (pendingFormBaselineRef.current === null) {
      lastSavedFormRef.current = options.lastSavedFormJson;
    }
  }, [options.isFormHydrated, options.lastSavedFormJson, options.versionId]);

  const syncMetaBaseline = useCallback((sentMetaJson: string) => {
    lastSavedMetaRef.current = sentMetaJson;
    pendingMetaBaselineRef.current = sentMetaJson;
    if (adoptedDraftRef.current) {
      adoptedDraftRef.current = {
        ...adoptedDraftRef.current,
        savedMetaJson: sentMetaJson,
      };
    }
  }, []);

  const syncFormBaseline = useCallback((sentFormJson: string) => {
    lastSavedFormRef.current = sentFormJson;
    pendingFormBaselineRef.current = sentFormJson;
  }, []);

  const commitAdoptedDraft = useCallback((adopted: AdoptedAutosaveDraft) => {
    adoptedDraftRef.current = adopted;
    prevRuleSetIdRef.current = adopted.ruleSetId;
    prevVersionIdRef.current = adopted.versionId;
    lastSavedMetaRef.current = adopted.savedMetaJson;
    pendingMetaBaselineRef.current = adopted.savedMetaJson;
    hadLocalDraftRef.current = false;
    latestRef.current = {
      ...latestRef.current,
      isMetaHydrated: true,
      lastSavedMetaJson: adopted.savedMetaJson,
      ruleSetId: adopted.ruleSetId,
      versionId: adopted.versionId || latestRef.current.versionId,
    };
  }, []);

  const readSyncSnapshot = useCallback(
    () => ({
      ...latestRef.current,
      lastSavedFormJson: lastSavedFormRef.current,
      lastSavedMetaJson: lastSavedMetaRef.current,
    }),
    [],
  );

  const clearTimers = useCallback(() => {
    (['step1Local', 'meta', 'formBackup', 'form'] as const).forEach((k) =>
      clearTimerKey(timersRef.current, k),
    );
  }, []);

  const markSavedNow = useCallback(() => {
    setSaveStatus('saved');
    setSavedAtLabel(formatCurrentTimeLabel());
  }, []);

  const resetLocalCreateGuard = useCallback(() => {
    adoptedDraftRef.current = null;
    trackingRef.current = createKeepaliveTrackingState();
  }, []);

  const awaitInFlightKeepaliveCreate =
    useCallback(async (): Promise<KeepaliveCreateResult | null> => {
      if (trackingRef.current.inFlightCreate) {
        return trackingRef.current.inFlightCreate.promise;
      }
      return trackingRef.current.keepaliveCreatedResult;
    }, []);

  const suppressPendingAutosave = useCallback(() => {
    suppressedRef.current = true;
    clearTimers();
  }, [clearTimers]);

  const runBoolSave = useCallback(
    async (
      lockRef: { current: Promise<unknown> | null },
      explicit: boolean,
      work: () => Promise<void>,
    ): Promise<boolean> => {
      let task: Promise<boolean> | null = null;
      task = (async (): Promise<boolean> => {
        try {
          await work();
          return true;
        } catch (cause) {
          setSaveStatus('error');
          if (explicit) {
            latestRef.current.onFlushError?.(scoringErrorMessage(cause));
          }
          return false;
        } finally {
          if (lockRef.current === task) {
            lockRef.current = null;
          }
        }
      })();
      lockRef.current = task;
      return task;
    },
    [],
  );

  const runMetaSave = useCallback(
    async (explicit: boolean): Promise<boolean> => {
      while (metaPromiseRef.current) {
        await metaPromiseRef.current.catch(() => undefined);
      }
      const cur = latestRef.current;
      if (
        suppressedRef.current ||
        cur.disabled ||
        !cur.ruleSetId ||
        !cur.isMetaHydrated ||
        cur.currentMetaJson === lastSavedMetaRef.current
      ) {
        return true;
      }
      if (!cur.isStep1Valid) {
        if (explicit) {
          cur.onFlushError?.('Vui lòng nhập đầy đủ Tên bộ tiêu chí, Khoa, Ngành và Khóa áp dụng.');
        }
        return false;
      }
      const sentMetaJson = cur.currentMetaJson;
      const payload = cur.buildUpdatePayload();
      return runBoolSave(metaPromiseRef, explicit, async () => {
        setSaveStatus('saving');
        await executeMetaUpdate({
          latestRef,
          markSavedNow,
          onSyncBaseline: syncMetaBaseline,
          payload,
          ruleSetId: cur.ruleSetId,
          sentMetaJson,
          tracking: trackingRef.current,
        });
      });
    },
    [markSavedNow, runBoolSave, syncMetaBaseline],
  );

  const runFormSave = useCallback(
    async (explicit: boolean): Promise<boolean> => {
      while (formPromiseRef.current) {
        await formPromiseRef.current.catch(() => undefined);
      }
      const cur = latestRef.current;
      if (
        suppressedRef.current ||
        cur.disabled ||
        !cur.ruleSetId ||
        !cur.versionId ||
        !cur.isFormHydrated ||
        cur.cleanedBlocks === null ||
        cur.currentFormJson === null ||
        cur.currentFormJson === lastSavedFormRef.current
      ) {
        return true;
      }
      const sentBlocks = cur.cleanedBlocks;
      const sentFormJson = cur.currentFormJson;
      const targetVersionId = cur.versionId;
      return runBoolSave(formPromiseRef, explicit, async () => {
        await executeFormTemplateSave({
          cleaned: sentBlocks,
          latestRef,
          markSavedNow,
          onBeforeNetwork: () => setSaveStatus('saving'),
          onSyncBaseline: syncFormBaseline,
          sentFormJson,
          targetVersionId,
          tracking: trackingRef.current,
        });
      });
    },
    [markSavedNow, runBoolSave, syncFormBaseline],
  );

  const saveFormNow = useCallback(
    async (blocks: CanvasDocumentBlock[]): Promise<RuleSetFormTemplateResponse> => {
      clearTimers();
      while (formPromiseRef.current) {
        await formPromiseRef.current.catch(() => undefined);
      }
      const cur = latestRef.current;
      const cleaned = cur.pruneBlocks(blocks);
      const sentFormJson = JSON.stringify(cleaned);
      const targetVersionId = cur.versionId;
      let task: Promise<RuleSetFormTemplateResponse> | null = null;
      task = (async (): Promise<RuleSetFormTemplateResponse> => {
        try {
          return await executeFormTemplateSave({
            cleaned,
            latestRef,
            markSavedNow,
            onBeforeNetwork: () => setSaveStatus('saving'),
            onSyncBaseline: syncFormBaseline,
            sentFormJson,
            targetVersionId,
            tracking: trackingRef.current,
          });
        } catch (cause) {
          setSaveStatus('error');
          throw cause;
        } finally {
          if (formPromiseRef.current === task) {
            formPromiseRef.current = null;
          }
        }
      })();
      formPromiseRef.current = task;
      return task;
    },
    [clearTimers, markSavedNow, syncFormBaseline],
  );

  const flushPendingSaves = useCallback(async (): Promise<boolean> => {
    clearTimers();
    const cur = latestRef.current;
    if (suppressedRef.current || cur.disabled) {
      return true;
    }
    if (!cur.ruleSetId) {
      if (!cur.hasUserOrSourceContent) {
        return true;
      }
      if (saveStep1LocalDraft(cur.userId, cur.buildStep1Draft())) {
        hadLocalDraftRef.current = true;
        cur.onLocalDraftChanged?.(true);
        setSaveStatus('local-saved');
        return true;
      }
      setSaveStatus('error');
      cur.onFlushError?.('Không thể lưu tạm bản nháp trên trình duyệt.');
      return false;
    }
    // Serialize metadata and form saves because both update the RuleSet document in MongoDB.
    return (await runMetaSave(true)) ? runFormSave(true) : false;
  }, [clearTimers, runFormSave, runMetaSave]);

  const {
    currentFormJson,
    currentMetaJson,
    disabled = false,
    hasUserOrSourceContent,
    isFormHydrated,
    isMetaHydrated,
    isStep1Valid,
    lastSavedFormJson,
    lastSavedMetaJson,
    ruleSetId,
    sourceSignature,
    userId,
    versionId,
  } = options;

  // Before ruleSetId exists: 300ms localStorage draft sync.
  useEffect(() => {
    if (disabled || ruleSetId || !isMetaHydrated) {
      return;
    }
    if (!hasUserOrSourceContent) {
      if (hadLocalDraftRef.current) {
        clearStep1LocalDraft(userId);
        hadLocalDraftRef.current = false;
        latestRef.current.onLocalDraftChanged?.(false);
      }
      return;
    }
    timersRef.current.step1Local = window.setTimeout(() => {
      delete timersRef.current.step1Local;
      const cur = latestRef.current;
      if (
        !suppressedRef.current &&
        !cur.disabled &&
        !cur.ruleSetId &&
        saveStep1LocalDraft(cur.userId, cur.buildStep1Draft())
      ) {
        hadLocalDraftRef.current = true;
        cur.onLocalDraftChanged?.(true);
        setSaveStatus('local-saved');
      }
    }, STEP1_LOCAL_DEBOUNCE_MS);
    return () => clearTimerKey(timersRef.current, 'step1Local');
  }, [
    currentMetaJson,
    disabled,
    hasUserOrSourceContent,
    isMetaHydrated,
    ruleSetId,
    sourceSignature,
    userId,
  ]);

  // After ruleSetId exists: 800ms Step 1 metadata sync.
  useEffect(() => {
    if (
      !disabled &&
      Boolean(ruleSetId && versionId) &&
      isMetaHydrated &&
      isStep1Valid &&
      currentMetaJson !== lastSavedMetaJson
    ) {
      timersRef.current.meta = window.setTimeout(() => {
        delete timersRef.current.meta;
        void runMetaSave(false);
      }, META_SAVE_DEBOUNCE_MS);
      return () => clearTimerKey(timersRef.current, 'meta');
    }
    return undefined;
  }, [
    currentMetaJson,
    disabled,
    isMetaHydrated,
    isStep1Valid,
    lastSavedMetaJson,
    ruleSetId,
    runMetaSave,
    versionId,
  ]);

  // After ruleSetId + versionId exist: 300ms local backup + 1200ms form-template sync.
  useEffect(() => {
    if (
      !disabled &&
      Boolean(ruleSetId && versionId) &&
      isFormHydrated &&
      currentFormJson !== null &&
      currentFormJson !== lastSavedFormJson
    ) {
      timersRef.current.formBackup = window.setTimeout(() => {
        delete timersRef.current.formBackup;
        const cur = latestRef.current;
        if (
          !suppressedRef.current &&
          !cur.disabled &&
          cur.versionId &&
          cur.cleanedBlocks !== null
        ) {
          saveFormTemplateBackup(cur.userId, cur.versionId, {
            baseUpdatedAt: cur.versionUpdatedAt,
            blocks: cur.cleanedBlocks,
            savedAt: new Date().toISOString(),
          });
        }
      }, FORM_BACKUP_DEBOUNCE_MS);
      timersRef.current.form = window.setTimeout(() => {
        delete timersRef.current.form;
        void runFormSave(false);
      }, FORM_SAVE_DEBOUNCE_MS);
      return () => {
        clearTimerKey(timersRef.current, 'formBackup');
        clearTimerKey(timersRef.current, 'form');
      };
    }
    return undefined;
  }, [
    currentFormJson,
    disabled,
    isFormHydrated,
    lastSavedFormJson,
    ruleSetId,
    runFormSave,
    versionId,
  ]);

  // Abrupt-leave keepalive + synchronous local backup protection.
  useEffect(() => {
    isMountedRef.current = true;
    const dispatch = (reason: 'pagehide' | 'visibilitychange') => {
      runMountedKeepaliveDispatch({
        isDisabled: () => Boolean(latestRef.current.disabled),
        isLifecycleFinished: () => Boolean(latestRef.current.isLifecycleFinished?.()),
        isMounted: () => isMountedRef.current,
        isSuppressed: () => suppressedRef.current,
        markSavedNow,
        onKeepaliveCreated: (created, submittedInput) =>
          latestRef.current.onKeepaliveCreated?.(created, submittedInput),
        readSnapshot: readSyncSnapshot,
        reason,
        tracking: trackingRef.current,
      });
    };
    const handlePageHide = () => dispatch('pagehide');
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        dispatch('visibilitychange');
      }
    };
    window.addEventListener('pagehide', handlePageHide);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      isMountedRef.current = false;
      window.removeEventListener('pagehide', handlePageHide);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearTimers();
      if (
        !suppressedRef.current &&
        !latestRef.current.disabled &&
        !latestRef.current.isLifecycleFinished?.()
      ) {
        persistUnsavedOnUnmount(readSyncSnapshot(), trackingRef.current);
      }
    };
  }, [clearTimers, markSavedNow, readSyncSnapshot]);

  const effectiveSaveStatus: WizardSaveStatus =
    !ruleSetId && !hasUserOrSourceContent && saveStatus === 'local-saved' ? 'idle' : saveStatus;

  return {
    awaitInFlightKeepaliveCreate,
    commitAdoptedDraft,
    flushPendingSaves,
    markSavedNow,
    resetLocalCreateGuard,
    saveFormNow,
    saveStatus: effectiveSaveStatus,
    savedAtLabel,
    suppressPendingAutosave,
  };
}
