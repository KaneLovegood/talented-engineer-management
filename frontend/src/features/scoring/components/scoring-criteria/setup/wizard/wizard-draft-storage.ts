import type { ScoringRuleSet } from '@/features/scoring/types/scoring.types';

import type { WizardFormBackupRecord, WizardStep, WizardStep1Draft } from './wizard.types';

/** Maximum payload size (UTF-8 bytes) reliably supported by `fetch(..., { keepalive: true })`. */
export const KEEPALIVE_MAX_BYTES = 60_000;

type UserId = string | null | undefined;
const STEP1_PREFIX = 'kstn_scoring_wizard_step1:';
const STEP_PREFIX = 'kstn_scoring_wizard_step:';
const BACKUP_PREFIX = 'kstn_scoring_wizard_form_backup:';
const STEP1_FIELDS =
  'name,managingDepartment,majorCode,majorName,applicableCohort,description,savedAt'.split(',');

function keyFor(prefix: string, userId: UserId, suffix?: string): string | null {
  const u = typeof userId === 'string' ? userId.trim() : '';
  if (!u) {
    return null;
  }
  if (suffix === undefined) {
    return `${prefix}${u}`;
  }
  const s = typeof suffix === 'string' ? suffix.trim() : '';
  return s ? `${prefix}${u}:${s}` : null;
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    return typeof globalThis !== 'undefined' && globalThis.localStorage
      ? globalThis.localStorage
      : null;
  } catch {
    return null;
  }
}

function toJson(value: unknown): string | null {
  try {
    const s = JSON.stringify(value);
    return typeof s === 'string' ? s : null;
  } catch {
    return null;
  }
}

function removeKey(key: string | null): void {
  if (!key) {
    return;
  }
  try {
    getStorage()?.removeItem(key);
  } catch {}
}

function readJson<T>(key: string | null, guard: (value: unknown) => value is T): T | null {
  const storage = key ? getStorage() : null;
  if (!storage || !key) {
    return null;
  }
  try {
    const raw = storage.getItem(key);
    if (raw === null) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (guard(parsed)) {
      return parsed;
    }
  } catch {}
  removeKey(key);
  return null;
}

function writeJson(key: string | null, value: unknown): boolean {
  const storage = key ? getStorage() : null;
  const serialized = storage ? toJson(value) : null;
  if (!storage || !key || serialized === null) {
    return false;
  }
  try {
    storage.setItem(key, serialized);
    return true;
  } catch {
    return false;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStep(value: unknown): value is WizardStep {
  return value === 1 || value === 2 || value === 3;
}

function isStep1Draft(value: unknown): value is WizardStep1Draft {
  if (!isRecord(value) || typeof value.sourceSignature !== 'string' || !value.sourceSignature) {
    return false;
  }
  const kind =
    value.templateKind === 'ADMISSION' ||
    value.templateKind === 'PROMOTION' ||
    value.templateKind === 'COMPLETION';
  const scope =
    value.publicationScope === 'SECTOR' ||
    value.publicationScope === 'DEPARTMENT' ||
    value.publicationScope === 'SCHOOL_WIDE';
  return kind && scope && STEP1_FIELDS.every((k) => typeof value[k] === 'string');
}

function isFormBackup(value: unknown): value is WizardFormBackupRecord {
  return (
    isRecord(value) &&
    Array.isArray(value.blocks) &&
    value.blocks.every(
      (b) =>
        isRecord(b) && typeof b.id === 'string' && typeof b.type === 'string' && isRecord(b.style),
    ) &&
    (value.baseUpdatedAt === null || typeof value.baseUpdatedAt === 'string') &&
    typeof value.savedAt === 'string'
  );
}

/** Builds a stable signature distinguishing fresh creation from copy/template flows. */
export function buildSourceSignature(params: {
  systemTemplateId?: string;
  sourceRuleSetId?: string;
  libraryTemplateId?: string;
}): string {
  const pairs: Array<[string, string | undefined]> = [
    ['sys', params.systemTemplateId],
    ['src', params.sourceRuleSetId],
    ['lib', params.libraryTemplateId],
  ];
  const parts = pairs.flatMap(([p, raw]) =>
    typeof raw === 'string' && raw.trim() ? [`${p}:${raw.trim()}`] : [],
  );
  return parts.length > 0 ? parts.join('|') : 'fresh';
}

/** Loads the user's local Step 1 draft only when its sourceSignature matches the active flow. */
export function loadStep1LocalDraft(
  userId: UserId,
  sourceSignature: string,
): WizardStep1Draft | null {
  if (!sourceSignature) {
    return null;
  }
  const draft = readJson(keyFor(STEP1_PREFIX, userId), isStep1Draft);
  return draft?.sourceSignature === sourceSignature ? draft : null;
}

/** Saves the user's Step 1 draft to localStorage; returns false on unavailable/full storage. */
export function saveStep1LocalDraft(userId: UserId, draft: WizardStep1Draft): boolean {
  return writeJson(keyFor(STEP1_PREFIX, userId), draft);
}

/** Removes the user's locally persisted Step 1 draft. */
export function clearStep1LocalDraft(userId: UserId): void {
  removeKey(keyFor(STEP1_PREFIX, userId));
}

/** Loads the saved wizard step (`1 | 2 | 3`) for a user and RuleSet ID. */
export function loadWizardStep(userId: UserId, ruleSetId: string): WizardStep | null {
  return readJson(keyFor(STEP_PREFIX, userId, ruleSetId), isStep);
}

/** Persists the active wizard step (`1 | 2 | 3`) for a user and RuleSet ID. */
export function saveWizardStep(userId: UserId, ruleSetId: string, step: WizardStep): void {
  if (isStep(step)) {
    writeJson(keyFor(STEP_PREFIX, userId, ruleSetId), step);
  }
}

/** Clears the persisted wizard step for a user and RuleSet ID. */
export function clearWizardStep(userId: UserId, ruleSetId: string): void {
  removeKey(keyFor(STEP_PREFIX, userId, ruleSetId));
}

/** Loads a local Step 3 form-template canvas backup for a user and version ID. */
export function loadFormTemplateBackup(
  userId: UserId,
  versionId: string,
): WizardFormBackupRecord | null {
  return readJson(keyFor(BACKUP_PREFIX, userId, versionId), isFormBackup);
}

/** Saves a local Step 3 form-template backup; returns false when storage fails. */
export function saveFormTemplateBackup(
  userId: UserId,
  versionId: string,
  record: WizardFormBackupRecord,
): boolean {
  return writeJson(keyFor(BACKUP_PREFIX, userId, versionId), record);
}

/** Removes the local Step 3 form-template backup for a user and version ID. */
export function clearFormTemplateBackup(userId: UserId, versionId: string): void {
  removeKey(keyFor(BACKUP_PREFIX, userId, versionId));
}

/** Clears Step 1 draft along with any associated step and form-template backup keys. */
export function clearAllWizardLocalState(
  userId: UserId,
  options?: { ruleSetId?: string; versionId?: string },
): void {
  clearStep1LocalDraft(userId);
  if (options?.ruleSetId) {
    clearWizardStep(userId, options.ruleSetId);
  }
  if (options?.versionId) {
    clearFormTemplateBackup(userId, options.versionId);
  }
}

/** Returns the UTF-8 byte length of a string safely across browser and Node environments. */
export function getUtf8ByteLength(text: string): number {
  try {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(text).length;
    }
  } catch {}
  try {
    return encodeURIComponent(text).replace(/%[A-F\d]{2}/g, 'U').length;
  } catch {
    return text.length * 3;
  }
}

function hasRuleSetId(value: unknown): value is ScoringRuleSet {
  return isRecord(value) && typeof value.id === 'string' && value.id.trim().length > 0;
}

/** Dispatches a JSON request with `keepalive: true` when serialized size is within 60 KB. */
export async function sendKeepaliveJson(params: {
  url: string;
  method: 'POST' | 'PUT';
  payload: unknown;
  fetchImpl?: typeof fetch;
}): Promise<Response | null> {
  if (!params.url.trim() || (!params.fetchImpl && typeof fetch !== 'function')) {
    return null;
  }
  const body = toJson(params.payload);
  if (body === null || getUtf8ByteLength(body) > KEEPALIVE_MAX_BYTES) {
    return null;
  }
  const init: RequestInit = {
    method: params.method,
    credentials: 'include',
    keepalive: true,
    headers: { 'Content-Type': 'application/json' },
    body,
  };
  try {
    const response = params.fetchImpl
      ? await params.fetchImpl.call(globalThis, params.url, init)
      : await fetch(params.url, init);
    return response ?? null;
  } catch {
    return null;
  }
}

/** Extracts a created `ScoringRuleSet` from either direct or `{ data }` keepalive JSON. */
export async function extractRuleSetFromKeepaliveResponse(
  response: Response,
): Promise<ScoringRuleSet | null> {
  if (!response.ok) {
    return null;
  }
  try {
    const parsed: unknown = await response.json();
    if (hasRuleSetId(parsed)) {
      return parsed;
    }
    if (isRecord(parsed) && hasRuleSetId(parsed.data)) {
      return parsed.data;
    }
    return null;
  } catch {
    return null;
  }
}

/** Prevents duplicate keepalive POST creates for an already-dispatched payload fingerprint. */
export function createKeepaliveCreateGuard(): {
  markSent: (fingerprint: string) => void;
  canSend: (fingerprint: string) => boolean;
} {
  const sent = new Set<string>();
  return {
    canSend: (fp: string) => !sent.has(fp),
    markSent: (fp: string) => {
      sent.add(fp);
    },
  };
}
