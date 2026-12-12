'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';

import { useAuthSession } from '@/features/auth/components/auth-session-provider';
import { programCreationOptionsQueryOptions } from '@/features/programs/hooks/programs.queries';
import {
  createRuleSet,
  scoringErrorMessage,
  updateRuleSet,
} from '@/features/scoring/api/scoring.api';
import {
  ruleSetQueryOptions,
  systemTemplatesQueryOptions,
} from '@/features/scoring/hooks/scoring.queries';
import type { CreateRuleSetInput, PublicationScope } from '@/features/scoring/types/scoring.types';
import { listTemplates } from '@/features/template-library/api/template-library.api';
import { useWorkspaceFormDraft } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';
import { notification } from '@/lib/notification';

import { ROLE_TITLE_LABELS, type RuleSetSetupProps } from './rule-set-setup.types';

export function useRuleSetForm({
  mode = 'create',
  ruleSet,
  isEditable = true,
  isEditing,
  onSavingChange,
  onUpdated,
  initialSystemTemplateId,
  initialSourceRuleSetId,
  initialLibraryTemplateId,
  initialTemplateKind,
  initialApplicableCohort,
  initialFacultyCode,
  initialMajorCode,
  initialName,
  initialDescription,
  onCreated,
}: RuleSetSetupProps) {
  const { user } = useAuthSession();
  const defaultAuthorRole = user.roleCodes?.[0]
    ? (ROLE_TITLE_LABELS[user.roleCodes[0]] ?? user.roleCodes[0])
    : '';

  const isDetailMode = mode === 'detail';
  const isReadOnly = isDetailMode ? (isEditing !== undefined ? !isEditing : !isEditable) : false;

  const [applicableCohort, setApplicableCohort] = useState(() => {
    if (isDetailMode && ruleSet?.entryCohortCode) {
      return ruleSet.entryCohortCode.replace(/^K/i, '');
    }
    return initialApplicableCohort ? initialApplicableCohort.replace(/^K/i, '') : '';
  });
  const [name, setName] = useState(() =>
    isDetailMode && ruleSet ? ruleSet.name : (initialName ?? ''),
  );
  const [description, setDescription] = useState(() =>
    isDetailMode && ruleSet ? ruleSet.description || '' : (initialDescription ?? ''),
  );
  const authorName = (user?.name ?? '').trim() || 'Quản trị hệ thống';
  const authorRole = defaultAuthorRole.trim() || 'Quản trị viên hệ thống';
  const [managingDepartment, setManagingDepartment] = useState(() =>
    isDetailMode && ruleSet ? ruleSet.managingDepartment || '' : (initialFacultyCode ?? ''),
  );
  const [majorCode, setMajorCode] = useState<string>(() =>
    isDetailMode && ruleSet ? ruleSet.majorCode || '' : (initialMajorCode ?? ''),
  );
  const [majorName, setMajorName] = useState<string>(() =>
    isDetailMode && ruleSet ? ruleSet.majorName || '' : '',
  );
  const [publicationScope, setPublicationScope] = useState<PublicationScope>(() =>
    isDetailMode && ruleSet ? ruleSet.publicationScope || 'DEPARTMENT' : 'DEPARTMENT',
  );
  const [templateKind, setTemplateKind] = useState<CreateRuleSetInput['templateKind']>(() =>
    isDetailMode && ruleSet?.templateKind
      ? (ruleSet.templateKind as CreateRuleSetInput['templateKind'])
      : (initialTemplateKind ?? 'ADMISSION'),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const { clearDraft, restoredFromDraft } = useWorkspaceFormDraft<{
    name: string;
    managingDepartment: string;
    majorCode: string;
    majorName: string;
    applicableCohort: string;
    templateKind: CreateRuleSetInput['templateKind'];
    publicationScope: PublicationScope;
    description: string;
    ruleSetId?: string;
  }>({
    formKey: isDetailMode ? 'scoring-ruleset-edit' : 'scoring-ruleset-create',
    enabled: isDetailMode
      ? Boolean(isEditing && ruleSet?.id)
      : !initialSourceRuleSetId && !initialLibraryTemplateId && !initialSystemTemplateId,
    isDirty: Boolean(
      (isDetailMode ? isEditing : true) &&
        (name.trim() || description.trim() || applicableCohort.trim()),
    ),
    value: {
      ruleSetId: ruleSet?.id,
      name,
      managingDepartment,
      majorCode,
      majorName,
      applicableCohort,
      templateKind,
      publicationScope,
      description,
    },
    onRestore: (draft) => {
      if (isDetailMode && draft.ruleSetId !== ruleSet?.id) {
        return;
      }
      if (draft.name !== undefined) {
        setName(draft.name);
      }
      if (draft.managingDepartment !== undefined) {
        setManagingDepartment(draft.managingDepartment);
      }
      if (draft.majorCode !== undefined) {
        setMajorCode(draft.majorCode);
      }
      if (draft.majorName !== undefined) {
        setMajorName(draft.majorName);
      }
      if (draft.applicableCohort !== undefined) {
        setApplicableCohort(draft.applicableCohort);
      }
      if (draft.templateKind) {
        setTemplateKind(draft.templateKind);
      }
      if (draft.publicationScope) {
        setPublicationScope(draft.publicationScope);
      }
      if (draft.description !== undefined) {
        setDescription(draft.description);
      }
    },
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

  const effectiveSourceRuleSetId = initialSourceRuleSetId || initialSystemTemplateId || '';
  const sourceRuleSetQuery = useQuery(
    ruleSetQueryOptions(
      effectiveSourceRuleSetId,
      !isDetailMode && Boolean(effectiveSourceRuleSetId),
    ),
  );
  const sourceSystemTemplatesQuery = useQuery(
    systemTemplatesQueryOptions(!isDetailMode && Boolean(initialSystemTemplateId)),
  );
  const sourceLibraryQuery = useQuery({
    enabled: !isDetailMode && Boolean(initialLibraryTemplateId),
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

  const hydratedSourceKeyRef = useRef<string>('');
  useEffect(() => {
    if (isDetailMode) {
      return;
    }
    if (effectiveSourceRuleSetId && resolvedSourceRuleSet) {
      const key = `rs:${resolvedSourceRuleSet.id}`;
      if (hydratedSourceKeyRef.current === key) {
        return;
      }
      hydratedSourceKeyRef.current = key;
      if (!initialName) {
        setName(`${resolvedSourceRuleSet.name} (Bản sao)`);
      }
      if (!initialDescription && resolvedSourceRuleSet.description) {
        setDescription(resolvedSourceRuleSet.description);
      }
      if (!initialTemplateKind && resolvedSourceRuleSet.templateKind) {
        setTemplateKind(resolvedSourceRuleSet.templateKind);
      }
      if (!initialApplicableCohort && resolvedSourceRuleSet.entryCohortCode) {
        setApplicableCohort(resolvedSourceRuleSet.entryCohortCode.replace(/^K/i, ''));
      }
    } else if (initialLibraryTemplateId && resolvedSourceLibraryItem) {
      const key = `lib:${resolvedSourceLibraryItem.id}`;
      if (hydratedSourceKeyRef.current === key) {
        return;
      }
      hydratedSourceKeyRef.current = key;
      const content = (resolvedSourceLibraryItem.content ?? {}) as Record<string, unknown>;
      if (!initialName) {
        setName(`${resolvedSourceLibraryItem.name} (Bản sao)`);
      }
      if (!initialDescription && resolvedSourceLibraryItem.description) {
        setDescription(resolvedSourceLibraryItem.description);
      }
      const kind = content.templateKind;
      if (
        !initialTemplateKind &&
        (kind === 'ADMISSION' || kind === 'PROMOTION' || kind === 'COMPLETION')
      ) {
        setTemplateKind(kind);
      }
      const cohort = content.applicableCohort;
      if (!initialApplicableCohort && typeof cohort === 'string' && cohort.trim()) {
        setApplicableCohort(cohort.trim().replace(/^K/i, ''));
      }
    }
  }, [
    effectiveSourceRuleSetId,
    initialApplicableCohort,
    initialDescription,
    initialLibraryTemplateId,
    initialName,
    initialTemplateKind,
    isDetailMode,
    resolvedSourceLibraryItem,
    resolvedSourceRuleSet,
  ]);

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

  const selectedFaculty = useMemo(() => {
    if (!managingDepartment) {
      return null;
    }
    return organizationUnits.find(
      (f) => f.code === managingDepartment || f.name === managingDepartment,
    );
  }, [organizationUnits, managingDepartment]);

  const effectiveFacultyCode = selectedFaculty?.code ?? managingDepartment;

  const availableMajors = useMemo(() => {
    if (!effectiveFacultyCode) {
      return [];
    }
    return allMajors.filter((m) => m.facultyCode === effectiveFacultyCode);
  }, [allMajors, effectiveFacultyCode]);

  useEffect(() => {
    if (isDetailMode && ruleSet && (!isEditing || !restoredFromDraft)) {
      setApplicableCohort(
        ruleSet.entryCohortCode ? ruleSet.entryCohortCode.replace(/^K/i, '') : '',
      );
      setName(ruleSet.name || '');
      setDescription(ruleSet.description || '');
      if (ruleSet.managingDepartment) {
        setManagingDepartment(ruleSet.managingDepartment);
      }
      if (ruleSet.majorCode) {
        setMajorCode(ruleSet.majorCode);
      }
      if (ruleSet.majorName) {
        setMajorName(ruleSet.majorName);
      }
      if (ruleSet.publicationScope) {
        setPublicationScope(ruleSet.publicationScope);
      }
      if (ruleSet.templateKind) {
        setTemplateKind(ruleSet.templateKind as CreateRuleSetInput['templateKind']);
      }
    }
  }, [isDetailMode, ruleSet, isEditing]);

  useEffect(() => {
    if (managingDepartment || organizationUnits.length === 0 || isDetailMode) {
      return;
    }

    const defaultUnit =
      organizationUnits.find((unit) => unit.code === 'FIT') ?? organizationUnits[0];
    setManagingDepartment(defaultUnit.code);
  }, [managingDepartment, organizationUnits, isDetailMode]);

  useEffect(() => {
    if (!organizationOptionsQuery.isSuccess) {
      return;
    }
    if (availableMajors.length === 0) {
      if (!isDetailMode) {
        setMajorCode('');
        setMajorName('');
      }
      return;
    }
    const match =
      availableMajors.find((m) => m.code === majorCode) ??
      availableMajors.find((m) => m.name === majorName);
    if (match) {
      setMajorCode(match.code);
      setMajorName(match.name);
    } else if (!isDetailMode) {
      setMajorCode(availableMajors[0].code);
      setMajorName(availableMajors[0].name);
    }
  }, [availableMajors, majorCode, majorName, isDetailMode, organizationOptionsQuery.isSuccess]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    onSavingChange?.(true);
    setError(null);
    try {
      const selectedMajor = availableMajors.find(
        (m) => m.code === majorCode || m.name === majorName,
      );
      const deptName = selectedFaculty?.name ?? managingDepartment;
      const targetMajorCode = selectedMajor?.code ?? majorCode;
      const targetMajorName = selectedMajor?.name ?? majorName;

      if (isDetailMode && ruleSet) {
        const updated = await updateRuleSet(ruleSet.id, {
          allowedCoordinatorIds: ruleSet.allowedCoordinatorIds ?? [],
          authorName: ruleSet.authorName || authorName,
          authorRole: ruleSet.authorRole || authorRole,
          description: description.trim(),
          ...(applicableCohort.trim() ? { entryCohortCode: `K${applicableCohort.trim()}` } : {}),
          majorCode: targetMajorCode,
          majorName: targetMajorName,
          managingDepartment: deptName,
          name: name.trim(),
          publicationScope,
          templateKind,
        });
        await onUpdated?.(updated);
        notification.success('Đã lưu thông tin bộ tiêu chí.');
      } else {
        const created = await createRuleSet({
          allowedCoordinatorIds: [],
          authorName,
          authorRole,
          description: description.trim(),
          entryCohortCode: `K${applicableCohort}`,
          majorCode: targetMajorCode,
          majorName: targetMajorName,
          managingDepartment: deptName,
          name: name.trim(),
          publicationScope,
          reuseCriterionIds: [],
          templateKind,
          ...(effectiveSourceRuleSetId ? { sourceRuleSetId: effectiveSourceRuleSetId } : {}),
          ...(initialLibraryTemplateId ? { libraryTemplateId: initialLibraryTemplateId } : {}),
        });
        await onCreated?.(created);
        clearDraft();
        notification.success('Đã tạo bộ tiêu chí mới.');
      }
    } catch (cause) {
      setError(scoringErrorMessage(cause));
    } finally {
      setSaving(false);
      onSavingChange?.(false);
    }
  };

  return {
    applicableCohort,
    availableMajors,
    clearDraft,
    copySourceName,
    description,
    effectiveFacultyCode,
    error,
    facultyOptions,
    handleSubmit,
    isDetailMode,
    isReadOnly,
    majorCode,
    majorName,
    managingDepartment,
    name,
    organizationOptionsQuery,
    organizationUnits,
    publicationScope,
    saving,
    selectedFaculty,
    setApplicableCohort,
    setDescription,
    setError,
    setMajorCode,
    setMajorName,
    setManagingDepartment,
    setName,
    setPublicationScope,
    setTemplateKind,
    templateKind,
  };
}
