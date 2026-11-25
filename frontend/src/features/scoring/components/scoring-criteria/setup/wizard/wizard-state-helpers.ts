import type { QueryClient } from '@tanstack/react-query';

import type { SearchableSelectOption } from '@/components/ui/searchable-select';
import type { CanvasDocumentBlock } from '@/features/admission-cycles/types/application-form-template.types';
import type { AuthUser } from '@/features/auth/types/auth.types';
import type { FacultyOption, MajorOption } from '@/features/programs/types/programs.types';
import type { AssignableCriterionOption } from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-types';
import { scoringQueryKeys } from '@/features/scoring/hooks/scoring.queries';
import type {
  CreateRuleSetInput,
  EvaluationCriterion,
  PublicationScope,
  RuleSetVersion,
  ScoringRuleSet,
  UpdateRuleSetInput,
} from '@/features/scoring/types/scoring.types';
import { pruneStaleHiddenFieldLabels } from '@/features/scoring/utils/form-template-sync';
import type { TemplateLibraryItem } from '@/features/template-library/types/template-library.types';

import { ROLE_TITLE_LABELS } from '../rule-set-setup.types';
import type {
  RuleSetCreateWizardProps,
  WizardFormBackupRecord,
  WizardStep1Draft,
} from './wizard.types';

/** Mutable Step 1 fields held by the 3-step RuleSet creation wizard. */
export interface WizardStep1State {
  applicableCohort: string;
  description: string;
  majorCode: string;
  majorName: string;
  managingDepartment: string;
  name: string;
  publicationScope: PublicationScope;
  templateKind: NonNullable<CreateRuleSetInput['templateKind']>;
}

export interface ResolvedOrgMeta {
  effectiveDepartmentName: string;
  effectiveFacultyCode: string;
  effectiveMajorCode: string;
  effectiveMajorName: string;
  selectedFaculty: FacultyOption | null;
  selectedMajor: MajorOption | null;
}

export interface FormHydrationResult {
  lastSavedFormJson: string;
  restoredBlocks: CanvasDocumentBlock[] | null;
  restoredFromBackup: boolean;
  shouldClearStaleBackup: boolean;
}

/** Resolves display author identity from the authenticated session user. */
export function resolveAuthorIdentity(user: AuthUser): { authorName: string; authorRole: string } {
  const roleCode = user.roleCodes?.[0];
  const mappedRole = roleCode ? (ROLE_TITLE_LABELS[roleCode] ?? roleCode) : '';
  return {
    authorName: (user.name ?? '').trim() || 'Quản trị hệ thống',
    authorRole: mappedRole.trim() || 'Quản trị viên hệ thống',
  };
}

/** Creates initial Step 1 form values from local draft or route seed props. */
export function createInitialStep1State(params: {
  localDraft: WizardStep1Draft | null;
  props: Pick<
    RuleSetCreateWizardProps,
    | 'initialApplicableCohort'
    | 'initialDescription'
    | 'initialFacultyCode'
    | 'initialMajorCode'
    | 'initialName'
    | 'initialTemplateKind'
  >;
}): WizardStep1State {
  const { localDraft, props } = params;
  const fallbackCohort = props.initialApplicableCohort
    ? props.initialApplicableCohort.replace(/^K/i, '')
    : '';

  return {
    applicableCohort: localDraft?.applicableCohort ?? fallbackCohort,
    description: localDraft?.description ?? props.initialDescription ?? '',
    majorCode: localDraft?.majorCode ?? props.initialMajorCode ?? '',
    majorName: localDraft?.majorName ?? '',
    managingDepartment: localDraft?.managingDepartment ?? props.initialFacultyCode ?? '',
    name: localDraft?.name ?? props.initialName ?? '',
    publicationScope: localDraft?.publicationScope ?? 'DEPARTMENT',
    templateKind: localDraft?.templateKind ?? props.initialTemplateKind ?? 'ADMISSION',
  };
}

/** Extracts Step 1 form values when resuming an existing RuleSet draft. */
export function extractRuleSetStep1State(ruleSet: ScoringRuleSet): WizardStep1State {
  return {
    applicableCohort: ruleSet.entryCohortCode ? ruleSet.entryCohortCode.replace(/^K/i, '') : '',
    description: ruleSet.description ?? '',
    majorCode: ruleSet.majorCode ?? '',
    majorName: ruleSet.majorName ?? '',
    managingDepartment: ruleSet.managingDepartment ?? '',
    name: ruleSet.name ?? '',
    publicationScope: ruleSet.publicationScope ?? 'DEPARTMENT',
    templateKind: ruleSet.templateKind ?? 'ADMISSION',
  };
}

/** Computes copy-source prefill patch without overriding explicit route props. */
export function buildCopySourcePatch(params: {
  initialApplicableCohort?: string;
  initialDescription?: string;
  initialName?: string;
  initialTemplateKind?: CreateRuleSetInput['templateKind'];
  sourceLibraryItem: TemplateLibraryItem | null;
  sourceRuleSet: ScoringRuleSet | null;
}): Partial<WizardStep1State> | null {
  const {
    initialApplicableCohort,
    initialDescription,
    initialName,
    initialTemplateKind,
    sourceLibraryItem,
    sourceRuleSet,
  } = params;

  if (sourceRuleSet) {
    const patch: Partial<WizardStep1State> = {};
    if (!initialName) {
      patch.name = `${sourceRuleSet.name} (Bản sao)`;
    }
    if (!initialDescription && sourceRuleSet.description) {
      patch.description = sourceRuleSet.description;
    }
    if (!initialTemplateKind && sourceRuleSet.templateKind) {
      patch.templateKind = sourceRuleSet.templateKind;
    }
    if (!initialApplicableCohort && sourceRuleSet.entryCohortCode) {
      patch.applicableCohort = sourceRuleSet.entryCohortCode.replace(/^K/i, '');
    }
    return patch;
  }

  if (sourceLibraryItem) {
    const content = sourceLibraryItem.content ?? {};
    const patch: Partial<WizardStep1State> = {};
    if (!initialName) {
      patch.name = `${sourceLibraryItem.name} (Bản sao)`;
    }
    if (!initialDescription && sourceLibraryItem.description) {
      patch.description = sourceLibraryItem.description;
    }
    const kind = content.templateKind;
    if (
      !initialTemplateKind &&
      (kind === 'ADMISSION' || kind === 'PROMOTION' || kind === 'COMPLETION')
    ) {
      patch.templateKind = kind;
    }
    const cohort = content.applicableCohort;
    if (!initialApplicableCohort && typeof cohort === 'string' && cohort.trim()) {
      patch.applicableCohort = cohort.trim().replace(/^K/i, '');
    }
    return patch;
  }

  return null;
}

/** Matches faculty (by code or saved department name) and major (by code or name). */
export function resolveStep1OrgMeta(params: {
  availableMajors: MajorOption[];
  faculties: FacultyOption[];
  state: WizardStep1State;
}): ResolvedOrgMeta {
  const { availableMajors, faculties, state } = params;
  const selectedFaculty = state.managingDepartment
    ? (faculties.find(
        (unit) => unit.code === state.managingDepartment || unit.name === state.managingDepartment,
      ) ?? null)
    : null;
  const effectiveFacultyCode = selectedFaculty?.code ?? state.managingDepartment;
  const selectedMajor =
    availableMajors.find((major) => major.code === state.majorCode) ??
    availableMajors.find((major) => major.name === state.majorName) ??
    null;

  return {
    effectiveDepartmentName: selectedFaculty?.name ?? state.managingDepartment.trim(),
    effectiveFacultyCode,
    effectiveMajorCode: (selectedMajor?.code ?? state.majorCode).trim(),
    effectiveMajorName: (selectedMajor?.name ?? state.majorName).trim(),
    selectedFaculty,
    selectedMajor,
  };
}

/** Checks that all 4 required Step 1 fields satisfy backend DTO validation rules. */
export function isStep1StateValid(params: {
  applicableCohort: string;
  effectiveFacultyCode: string;
  effectiveMajorCode: string;
  name: string;
}): boolean {
  const cohort = params.applicableCohort.trim();
  const parsedCohort = Number(cohort);
  return Boolean(
    params.name.trim() &&
    params.effectiveFacultyCode.trim() &&
    params.effectiveMajorCode.trim() &&
    /^\d+$/.test(cohort) &&
    Number.isFinite(parsedCohort) &&
    parsedCohort >= 1,
  );
}

/** Builds a canonical JSON snapshot of Step 1 metadata for dirty comparison. */
export function buildMetaSnapshotJson(params: {
  org: ResolvedOrgMeta;
  state: WizardStep1State;
}): string {
  const cohort = params.state.applicableCohort.trim();
  return JSON.stringify({
    description: params.state.description.trim(),
    entryCohortCode: cohort ? `K${cohort}` : '',
    majorCode: params.org.effectiveMajorCode.toUpperCase(),
    majorName: params.org.effectiveMajorName,
    managingDepartment: params.org.effectiveDepartmentName,
    name: params.state.name.trim(),
    publicationScope: params.state.publicationScope,
    templateKind: params.state.templateKind,
  });
}

/** Builds the canonical Step 1 metadata snapshot from a submitted `CreateRuleSetInput`. */
export function buildMetaSnapshotJsonFromCreateInput(input: CreateRuleSetInput): string {
  return JSON.stringify({
    description: (input.description ?? '').trim(),
    entryCohortCode: input.entryCohortCode.trim(),
    majorCode: (input.majorCode ?? '').trim().toUpperCase(),
    majorName: (input.majorName ?? '').trim(),
    managingDepartment: (input.managingDepartment ?? '').trim(),
    name: input.name.trim(),
    publicationScope: input.publicationScope ?? 'DEPARTMENT',
    templateKind: input.templateKind,
  });
}

/** Builds the POST `/scoring/rule-sets` payload matching `CreateRuleSetDto`. */
export function buildCreateRuleSetPayload(params: {
  authorName: string;
  authorRole: string;
  initialLibraryTemplateId?: string;
  org: ResolvedOrgMeta;
  sourceRuleSetId?: string;
  state: WizardStep1State;
}): CreateRuleSetInput {
  const { authorName, authorRole, initialLibraryTemplateId, org, sourceRuleSetId, state } = params;
  return {
    allowedCoordinatorIds: [],
    authorName,
    authorRole,
    description: state.description.trim(),
    entryCohortCode: `K${state.applicableCohort.trim()}`,
    majorCode: org.effectiveMajorCode,
    majorName: org.effectiveMajorName,
    managingDepartment: org.effectiveDepartmentName,
    name: state.name.trim(),
    publicationScope: state.publicationScope,
    reuseCriterionIds: [],
    templateKind: state.templateKind,
    ...(sourceRuleSetId ? { sourceRuleSetId } : {}),
    ...(initialLibraryTemplateId ? { libraryTemplateId: initialLibraryTemplateId } : {}),
  };
}

/** Builds the PUT `/scoring/rule-sets/:id` payload matching `UpdateRuleSetDto`. */
export function buildUpdateRuleSetPayload(params: {
  org: ResolvedOrgMeta;
  state: WizardStep1State;
}): UpdateRuleSetInput {
  const { org, state } = params;
  const cohort = state.applicableCohort.trim();
  return {
    description: state.description.trim(),
    ...(/^\d+$/.test(cohort) ? { entryCohortCode: `K${cohort}` } : {}),
    majorCode: org.effectiveMajorCode,
    majorName: org.effectiveMajorName,
    managingDepartment: org.effectiveDepartmentName,
    name: state.name.trim(),
    publicationScope: state.publicationScope,
    templateKind: state.templateKind,
  };
}

/** Builds the `WizardStep1Draft` snapshot stored in `localStorage`. */
export function buildStep1LocalDraft(params: {
  sourceSignature: string;
  state: WizardStep1State;
}): WizardStep1Draft {
  return {
    applicableCohort: params.state.applicableCohort,
    description: params.state.description,
    majorCode: params.state.majorCode,
    majorName: params.state.majorName,
    managingDepartment: params.state.managingDepartment,
    name: params.state.name,
    publicationScope: params.state.publicationScope,
    savedAt: new Date().toISOString(),
    sourceSignature: params.sourceSignature,
    templateKind: params.state.templateKind,
  };
}

/** Selects the target `versionId`, favoring `v1 DRAFT` when `initialVersionId` is omitted. */
export function pickResumeVersionId(versions: RuleSetVersion[], initialVersionId?: string): string {
  if (initialVersionId && versions.some((version) => version.id === initialVersionId)) {
    return initialVersionId;
  }
  const v1Draft = versions.find(
    (version) => version.versionNumber === 1 && version.status === 'DRAFT',
  );
  if (v1Draft) {
    return v1Draft.id;
  }
  return versions.find((version) => version.status === 'DRAFT')?.id ?? versions[0]?.id ?? '';
}

/** Maps full criteria to lightweight assignable options for Step 3 sync/pruning. */
export function toAssignableCriteria(criteria: EvaluationCriterion[]): AssignableCriterionOption[] {
  return criteria.map((item) => ({
    code: item.code,
    inputSchema: item.inputSchema ?? [],
    maxScore: item.maxScore,
    name: item.name,
  }));
}

function isBackupNewerOrMatchingVersion(
  backup: WizardFormBackupRecord,
  versionUpdatedAt: string | null,
): boolean {
  if (!backup.baseUpdatedAt || !versionUpdatedAt || backup.baseUpdatedAt === versionUpdatedAt) {
    return true;
  }
  const baseMs = Date.parse(backup.baseUpdatedAt);
  const versionMs = Date.parse(versionUpdatedAt);
  if (Number.isFinite(baseMs) && Number.isFinite(versionMs) && baseMs >= versionMs) {
    return true;
  }
  const savedMs = Date.parse(backup.savedAt);
  if (Number.isFinite(savedMs) && Number.isFinite(versionMs) && savedMs > versionMs) {
    return true;
  }
  if (Number.isFinite(versionMs) && (Number.isFinite(baseMs) || Number.isFinite(savedMs))) {
    return false;
  }
  return backup.baseUpdatedAt > versionUpdatedAt || backup.savedAt > versionUpdatedAt;
}

/** Reconciles server form template blocks against any newer local backup. */
export function resolveInitialFormHydration(params: {
  assignableCriteria: AssignableCriterionOption[];
  backup: WizardFormBackupRecord | null;
  defaultBlocks: CanvasDocumentBlock[];
  savedBlocks: CanvasDocumentBlock[] | null | undefined;
  versionUpdatedAt: string | null;
}): FormHydrationResult {
  const { assignableCriteria, backup, defaultBlocks, savedBlocks, versionUpdatedAt } = params;
  const serverCleaned = pruneStaleHiddenFieldLabels(savedBlocks ?? [], assignableCriteria);
  const serverBaselineJson = JSON.stringify(serverCleaned);
  const defaultBaselineBlocks =
    savedBlocks && savedBlocks.length > 0
      ? serverCleaned
      : pruneStaleHiddenFieldLabels(defaultBlocks, assignableCriteria);
  const defaultBaselineJson = JSON.stringify(defaultBaselineBlocks);

  const isNewerBackup = Boolean(backup && isBackupNewerOrMatchingVersion(backup, versionUpdatedAt));
  if (isNewerBackup && backup) {
    const backupCleaned = pruneStaleHiddenFieldLabels(backup.blocks, assignableCriteria);
    if (JSON.stringify(backupCleaned) !== serverBaselineJson) {
      return {
        lastSavedFormJson: serverBaselineJson,
        restoredBlocks: backup.blocks,
        restoredFromBackup: true,
        shouldClearStaleBackup: false,
      };
    }
  }

  return {
    lastSavedFormJson: defaultBaselineJson,
    restoredBlocks: null,
    restoredFromBackup: false,
    shouldClearStaleBackup: Boolean(backup),
  };
}

/** Removes cached React Query entries for a discarded RuleSet draft. */
export function removeDiscardedRuleSetQueries(
  queryClient: QueryClient,
  ruleSetId: string,
  versionId: string,
): void {
  queryClient.removeQueries({ queryKey: scoringQueryKeys.ruleSet(ruleSetId) });
  queryClient.removeQueries({ queryKey: scoringQueryKeys.versions(ruleSetId) });
  if (versionId) {
    queryClient.removeQueries({ queryKey: scoringQueryKeys.criteria(versionId) });
    queryClient.removeQueries({ queryKey: scoringQueryKeys.versionFormTemplate(versionId) });
  }
}

/** Builds props compatible with `<RuleSetSetupFields {...wizard.step1Fields} />`. */
export function buildStep1FieldsProps(params: {
  availableMajors: MajorOption[];
  copySourceName: string | null;
  facultyOptions: SearchableSelectOption[];
  isLoadingOrganization: boolean;
  onManagingDepartmentChange: (value: string) => void;
  organizationCount: number;
  organizationError: string | null;
  saving: boolean;
  selectedFacultyCode: string;
  state: WizardStep1State;
  updateStep1: (patch: Partial<WizardStep1State>) => void;
}) {
  const {
    availableMajors,
    copySourceName,
    facultyOptions,
    isLoadingOrganization,
    onManagingDepartmentChange,
    organizationCount,
    organizationError,
    saving,
    selectedFacultyCode,
    state,
    updateStep1,
  } = params;
  return {
    applicableCohort: state.applicableCohort,
    availableMajors,
    copySourceName,
    description: state.description,
    facultyOptions,
    isDetailMode: false,
    isLoadingOrganization,
    isReadOnly: false,
    majorCode: state.majorCode,
    majorName: state.majorName,
    managingDepartment: state.managingDepartment,
    name: state.name,
    onApplicableCohortChange: (value: string) => updateStep1({ applicableCohort: value }),
    onDescriptionChange: (value: string) => updateStep1({ description: value }),
    onMajorChange: (code: string, majorLabel: string) =>
      updateStep1({ majorCode: code, majorName: majorLabel }),
    onManagingDepartmentChange,
    onNameChange: (value: string) => updateStep1({ name: value }),
    onPublicationScopeChange: (value: PublicationScope) => updateStep1({ publicationScope: value }),
    onTemplateKindChange: (value: NonNullable<CreateRuleSetInput['templateKind']>) =>
      updateStep1({ templateKind: value }),
    organizationCount,
    organizationError,
    publicationScope: state.publicationScope,
    saving,
    selectedFacultyCode,
    templateKind: state.templateKind,
  };
}
