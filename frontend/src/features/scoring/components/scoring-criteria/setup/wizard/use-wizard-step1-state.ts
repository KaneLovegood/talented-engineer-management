'use client';

import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { programCreationOptionsQueryOptions } from '@/features/programs/hooks/programs.queries';
import {
  ruleSetQueryOptions,
  systemTemplatesQueryOptions,
} from '@/features/scoring/hooks/scoring.queries';
import type { ScoringRuleSet } from '@/features/scoring/types/scoring.types';
import { listTemplates } from '@/features/template-library/api/template-library.api';
import { useWorkspaceFormDraft } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';
import { getApiErrorMessage } from '@/lib/api-error';

import type { RuleSetCreateWizardProps } from './wizard.types';
import {
  buildCopySourcePatch,
  buildMetaSnapshotJson,
  extractRuleSetStep1State,
  isStep1StateValid,
  resolveStep1OrgMeta,
  type WizardStep1State,
} from './wizard-state-helpers';

interface UseWizardStep1StateParams {
  hasInitialLocalDraft: boolean;
  initialStep1State: WizardStep1State;
  isRuleSetSuccess: boolean;
  loadedRuleSet: ScoringRuleSet | undefined;
  onUserEdit: () => void;
  props: RuleSetCreateWizardProps;
  ruleSetId: string;
}

/** Manages Step 1 metadata state, organization options, copy-source prefill, and DB hydration. */
export function useWizardStep1State({
  hasInitialLocalDraft,
  initialStep1State,
  isRuleSetSuccess,
  loadedRuleSet,
  onUserEdit,
  props,
  ruleSetId,
}: UseWizardStep1StateParams) {
  const {
    initialApplicableCohort,
    initialDescription,
    initialLibraryTemplateId,
    initialName,
    initialRuleSetId,
    initialSourceRuleSetId,
    initialSystemTemplateId,
    initialTemplateKind,
  } = props;

  const effectiveSourceRuleSetId = initialSourceRuleSetId ?? initialSystemTemplateId ?? '';
  const hasCopySource = Boolean(effectiveSourceRuleSetId || initialLibraryTemplateId);
  const hasExplicitSeedProps = [
    initialName,
    props.initialFacultyCode,
    props.initialMajorCode,
    initialApplicableCohort,
    initialTemplateKind,
    initialDescription,
  ].some(Boolean);
  const canRestoreWorkspaceDraft = !hasInitialLocalDraft && !hasExplicitSeedProps;

  const [step1State, setStep1State] = useState<WizardStep1State>(initialStep1State);
  const [hasLocalDraft, setHasLocalDraft] = useState(hasInitialLocalDraft);
  const [isMetaHydrated, setIsMetaHydrated] = useState(() => !initialRuleSetId);
  const [lastSavedMetaJson, setLastSavedMetaJson] = useState('');

  const hydratedRuleSetIdRef = useRef('');
  const hydratedSourceKeyRef = useRef('');
  const userEditedMetaRef = useRef(false);
  const pendingAutoPickMajorRef = useRef(!initialRuleSetId);

  const hasUserOrSourceContent = Boolean(
    step1State.name.trim() ||
    step1State.description.trim() ||
    step1State.applicableCohort.trim() ||
    hasCopySource ||
    hasInitialLocalDraft,
  );

  const { clearDraft: clearWorkspaceDraft } = useWorkspaceFormDraft<WizardStep1State>({
    enabled: !ruleSetId && !hasCopySource,
    formKey: 'scoring-ruleset-create',
    isDirty: !ruleSetId && !hasCopySource && hasUserOrSourceContent,
    onRestore: (draft) => {
      if (!canRestoreWorkspaceDraft) {
        return;
      }
      setStep1State((prev) => ({
        applicableCohort: draft.applicableCohort ?? prev.applicableCohort,
        description: draft.description ?? prev.description,
        majorCode: draft.majorCode ?? prev.majorCode,
        majorName: draft.majorName ?? prev.majorName,
        managingDepartment: draft.managingDepartment ?? prev.managingDepartment,
        name: draft.name ?? prev.name,
        publicationScope: draft.publicationScope ?? prev.publicationScope,
        templateKind: draft.templateKind ?? prev.templateKind,
      }));
    },
    value: step1State,
  });

  const organizationOptionsQuery = useQuery(programCreationOptionsQueryOptions());
  const organizationUnits = useMemo(
    () => organizationOptionsQuery.data?.faculties ?? [],
    [organizationOptionsQuery.data?.faculties],
  );
  const allMajors = useMemo(
    () => organizationOptionsQuery.data?.majors ?? [],
    [organizationOptionsQuery.data?.majors],
  );

  const sourceRuleSetQuery = useQuery(
    ruleSetQueryOptions(effectiveSourceRuleSetId, Boolean(effectiveSourceRuleSetId)),
  );
  const sourceSystemTemplatesQuery = useQuery(
    systemTemplatesQueryOptions(Boolean(initialSystemTemplateId)),
  );
  const sourceLibraryQuery = useQuery({
    enabled: Boolean(initialLibraryTemplateId),
    queryFn: () => listTemplates(false),
    queryKey: ['template-library', false],
    staleTime: 30_000,
  });

  const resolvedSourceRuleSet = useMemo(() => {
    if (sourceRuleSetQuery.data) {
      return sourceRuleSetQuery.data;
    }
    if (initialSystemTemplateId && sourceSystemTemplatesQuery.data) {
      return (
        sourceSystemTemplatesQuery.data.find((item) => item.id === initialSystemTemplateId) ?? null
      );
    }
    return null;
  }, [initialSystemTemplateId, sourceRuleSetQuery.data, sourceSystemTemplatesQuery.data]);

  const resolvedSourceLibraryItem = useMemo(() => {
    if (!initialLibraryTemplateId || !sourceLibraryQuery.data) {
      return null;
    }
    return sourceLibraryQuery.data.find((item) => item.id === initialLibraryTemplateId) ?? null;
  }, [initialLibraryTemplateId, sourceLibraryQuery.data]);

  const copySourceName = resolvedSourceLibraryItem?.name ?? resolvedSourceRuleSet?.name ?? null;

  const facultyOptions = useMemo(
    () =>
      organizationUnits.map((unit) => ({
        label: unit.name,
        sublabel: unit.code,
        value: unit.code,
      })),
    [organizationUnits],
  );

  const preliminaryFacultyCode = useMemo(() => {
    if (!step1State.managingDepartment) {
      return '';
    }
    return (
      organizationUnits.find(
        (unit) =>
          unit.code === step1State.managingDepartment ||
          unit.name === step1State.managingDepartment,
      )?.code ?? step1State.managingDepartment
    );
  }, [organizationUnits, step1State.managingDepartment]);

  const availableMajors = useMemo(
    () =>
      preliminaryFacultyCode
        ? allMajors.filter((major) => major.facultyCode === preliminaryFacultyCode)
        : [],
    [allMajors, preliminaryFacultyCode],
  );

  const orgMeta = useMemo(
    () =>
      resolveStep1OrgMeta({
        availableMajors,
        faculties: organizationUnits,
        state: step1State,
      }),
    [availableMajors, organizationUnits, step1State],
  );

  const isStep1Valid = useMemo(
    () =>
      isStep1StateValid({
        applicableCohort: step1State.applicableCohort,
        effectiveFacultyCode: orgMeta.effectiveFacultyCode,
        effectiveMajorCode: orgMeta.effectiveMajorCode,
        name: step1State.name,
      }),
    [
      orgMeta.effectiveFacultyCode,
      orgMeta.effectiveMajorCode,
      step1State.applicableCohort,
      step1State.name,
    ],
  );

  const currentMetaJson = useMemo(
    () => buildMetaSnapshotJson({ org: orgMeta, state: step1State }),
    [orgMeta, step1State],
  );

  // Hydrate copy source when creating from template/existing ruleSet without a local draft.
  useEffect(() => {
    if (ruleSetId || hasInitialLocalDraft) {
      return;
    }
    const sourceKey = resolvedSourceRuleSet
      ? `rs:${resolvedSourceRuleSet.id}`
      : resolvedSourceLibraryItem
        ? `lib:${resolvedSourceLibraryItem.id}`
        : '';
    if (!sourceKey || hydratedSourceKeyRef.current === sourceKey) {
      return;
    }
    hydratedSourceKeyRef.current = sourceKey;
    const patch = buildCopySourcePatch({
      initialApplicableCohort,
      initialDescription,
      initialName,
      initialTemplateKind,
      sourceLibraryItem: resolvedSourceLibraryItem,
      sourceRuleSet: resolvedSourceRuleSet,
    });
    if (patch && Object.keys(patch).length > 0) {
      setStep1State((prev) => ({ ...prev, ...patch }));
    }
  }, [
    hasInitialLocalDraft,
    initialApplicableCohort,
    initialDescription,
    initialName,
    initialTemplateKind,
    resolvedSourceLibraryItem,
    resolvedSourceRuleSet,
    ruleSetId,
  ]);

  // Default faculty selection on fresh creation only.
  useEffect(() => {
    if (ruleSetId || step1State.managingDepartment || organizationUnits.length === 0) {
      return;
    }
    const defaultUnit =
      organizationUnits.find((unit) => unit.code === 'FIT') ?? organizationUnits[0];
    setStep1State((prev) =>
      prev.managingDepartment ? prev : { ...prev, managingDepartment: defaultUnit.code },
    );
  }, [organizationUnits, ruleSetId, step1State.managingDepartment]);

  // Hydrate existing v1 DRAFT metadata once ruleSetQuery loads.
  useEffect(() => {
    if (
      !ruleSetId ||
      !isRuleSetSuccess ||
      !loadedRuleSet ||
      hydratedRuleSetIdRef.current === loadedRuleSet.id
    ) {
      return;
    }
    hydratedRuleSetIdRef.current = loadedRuleSet.id;
    const hydratedState = extractRuleSetStep1State(loadedRuleSet);
    const matchedFaculty = organizationUnits.find(
      (unit) =>
        unit.code === hydratedState.managingDepartment ||
        unit.name === hydratedState.managingDepartment,
    );
    const facultyCode = matchedFaculty?.code ?? hydratedState.managingDepartment;
    const facultyMajors = facultyCode
      ? allMajors.filter((major) => major.facultyCode === facultyCode)
      : [];
    const hydratedOrg = resolveStep1OrgMeta({
      availableMajors: facultyMajors,
      faculties: organizationUnits,
      state: hydratedState,
    });
    const normalizedState: WizardStep1State =
      organizationOptionsQuery.isSuccess && hydratedOrg.selectedMajor
        ? {
            ...hydratedState,
            majorCode: hydratedOrg.selectedMajor.code,
            majorName: hydratedOrg.selectedMajor.name,
          }
        : hydratedState;
    setStep1State(normalizedState);
    setLastSavedMetaJson(buildMetaSnapshotJson({ org: hydratedOrg, state: normalizedState }));
    setIsMetaHydrated(true);
  }, [
    allMajors,
    isRuleSetSuccess,
    loadedRuleSet,
    organizationOptionsQuery.isSuccess,
    organizationUnits,
    ruleSetId,
  ]);

  // Normalize major once org options resolve; preserve legacy faculty majors on resumed drafts.
  useEffect(() => {
    if (!organizationOptionsQuery.isSuccess) {
      return;
    }
    if (availableMajors.length === 0) {
      if (pendingAutoPickMajorRef.current && (step1State.majorCode || step1State.majorName)) {
        setStep1State((prev) => ({ ...prev, majorCode: '', majorName: '' }));
      }
      return;
    }
    const match =
      availableMajors.find((major) => major.code === step1State.majorCode) ??
      availableMajors.find((major) => major.name === step1State.majorName);
    if (match) {
      pendingAutoPickMajorRef.current = false;
      const nextState =
        match.code !== step1State.majorCode || match.name !== step1State.majorName
          ? { ...step1State, majorCode: match.code, majorName: match.name }
          : step1State;
      if (nextState !== step1State) {
        setStep1State(nextState);
      }
      if (ruleSetId && isMetaHydrated && !userEditedMetaRef.current) {
        const nextOrg = resolveStep1OrgMeta({
          availableMajors,
          faculties: organizationUnits,
          state: nextState,
        });
        const normalizedMetaJson = buildMetaSnapshotJson({ org: nextOrg, state: nextState });
        if (normalizedMetaJson !== lastSavedMetaJson) {
          setLastSavedMetaJson(normalizedMetaJson);
        }
      }
      return;
    }
    if (pendingAutoPickMajorRef.current) {
      pendingAutoPickMajorRef.current = false;
      const firstMajor = availableMajors[0];
      if (firstMajor.code !== step1State.majorCode || firstMajor.name !== step1State.majorName) {
        setStep1State((prev) => ({
          ...prev,
          majorCode: firstMajor.code,
          majorName: firstMajor.name,
        }));
      }
      return;
    }
    if (
      ruleSetId &&
      isMetaHydrated &&
      !userEditedMetaRef.current &&
      currentMetaJson !== lastSavedMetaJson
    ) {
      setLastSavedMetaJson(currentMetaJson);
    }
  }, [
    availableMajors,
    currentMetaJson,
    isMetaHydrated,
    lastSavedMetaJson,
    organizationOptionsQuery.isSuccess,
    organizationUnits,
    ruleSetId,
    step1State,
  ]);

  const updateStep1 = useCallback(
    (patch: Partial<WizardStep1State>) => {
      userEditedMetaRef.current = true;
      onUserEdit();
      setStep1State((prev) => ({ ...prev, ...patch }));
    },
    [onUserEdit],
  );

  const handleManagingDepartmentChange = useCallback(
    (value: string) => {
      userEditedMetaRef.current = true;
      onUserEdit();
      if (value !== orgMeta.effectiveFacultyCode) {
        pendingAutoPickMajorRef.current = true;
        setStep1State((prev) => ({
          ...prev,
          majorCode: '',
          majorName: '',
          managingDepartment: value,
        }));
        return;
      }
      setStep1State((prev) => ({ ...prev, managingDepartment: value }));
    },
    [onUserEdit, orgMeta.effectiveFacultyCode],
  );

  const markRuleSetCreated = useCallback((id: string) => {
    hydratedRuleSetIdRef.current = id;
  }, []);

  return {
    availableMajors,
    clearWorkspaceDraft,
    copySourceName,
    currentMetaJson,
    effectiveSourceRuleSetId,
    facultyOptions,
    handleManagingDepartmentChange,
    hasLocalDraft,
    hasUserOrSourceContent,
    isLoadingOrganization: organizationOptionsQuery.isPending,
    isMetaHydrated,
    isStep1Valid,
    lastSavedMetaJson,
    markRuleSetCreated,
    orgMeta,
    organizationCount: organizationUnits.length,
    organizationError: organizationOptionsQuery.error
      ? getApiErrorMessage(organizationOptionsQuery.error)
      : null,
    setHasLocalDraft,
    setIsMetaHydrated,
    setLastSavedMetaJson,
    step1State,
    updateStep1,
  };
}
