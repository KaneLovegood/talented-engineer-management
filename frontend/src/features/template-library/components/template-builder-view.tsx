'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LoaderCircle } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import { BreadcrumbBack } from '@/components/ui/breadcrumb-back';
import { Button } from '@/components/ui/button';
import { DriveSheetMain } from '@/components/ui/drive-surface';
import {
  DEFAULT_STUDY_PLAN_TEMPLATE,
  type StudyPlanTemplateConfig,
} from '@/features/achievements/types/study-plan-template.types';
import {
  type CanvasDocumentBlock,
  DEFAULT_CANVAS_BLOCKS,
  DEFAULT_KSTN_TEMPLATE_CONFIG,
} from '@/features/admission-cycles/types/application-form-template.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { getFaculties, getMajors } from '@/features/departments/api/departments.api';
import { ApplicationFormCanvas } from '@/features/scoring/components/scoring-criteria/application-form-canvas';
import type { EvaluationCriterion } from '@/features/scoring/types/scoring.types';
import { createTemplate } from '@/features/template-library/api/template-library.api';
import { CriteriaTemplateForm } from '@/features/template-library/components/criteria-template-form';
import { StudyPlanTemplateCanvas } from '@/features/template-library/components/study-plan-template-canvas';
import {
  buildTemplateScopes,
  type TemplateBuilderDraft,
  TYPE_INFO,
} from '@/features/template-library/components/template-builder.types';
import { TemplateBuilderMetadataSection } from '@/features/template-library/components/template-builder-metadata-section';
import { useTemplateBuilderSource } from '@/features/template-library/hooks/use-template-builder-source';
import type { TemplateLibraryType } from '@/features/template-library/types/template-library.types';
import { useWorkspaceFormDraft } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';
import { notification, notifyApiError } from '@/lib/notification';

export function TemplateBuilderView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user, isSystemAdmin, canCreate } = useRbac();
  const type = searchParams.get('type') as TemplateLibraryType;
  const sourceId = searchParams.get('sourceId');
  const validType = type in TYPE_INFO;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [scopeValue, setScopeValue] = useState('');
  const [applicableCohort, setApplicableCohort] = useState('21');
  const [managingDepartment, setManagingDepartment] = useState('');
  const [majorCode, setMajorCode] = useState('');
  const [templateKind, setTemplateKind] = useState<'ADMISSION' | 'PROMOTION' | 'COMPLETION'>(
    'ADMISSION',
  );
  const [publicationScope, setPublicationScope] = useState<'SCHOOL_WIDE' | 'DEPARTMENT' | 'SECTOR'>(
    'DEPARTMENT',
  );
  const [criteria, setCriteria] = useState<EvaluationCriterion[]>([]);
  const [admissionBlocks, setAdmissionBlocks] =
    useState<CanvasDocumentBlock[]>(DEFAULT_CANVAS_BLOCKS);
  const [studyPlanConfig, setStudyPlanConfig] = useState<StudyPlanTemplateConfig>(
    DEFAULT_STUDY_PLAN_TEMPLATE,
  );

  const roles = user?.roleCodes ?? [];
  const isMajorOnly =
    roles.includes('MAJOR_HEAD') &&
    !isSystemAdmin &&
    !roles.includes('SCHOOL_LEADERSHIP') &&
    !roles.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE') &&
    !roles.includes('FACULTY_ADMINISTRATOR') &&
    !roles.includes('FACULTY_LEADERSHIP_REPRESENTATIVE');

  const isFacultyOnly =
    (roles.includes('FACULTY_ADMINISTRATOR') ||
      roles.includes('FACULTY_LEADERSHIP_REPRESENTATIVE')) &&
    !isSystemAdmin &&
    !roles.includes('SCHOOL_LEADERSHIP') &&
    !roles.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE');

  const facultiesQuery = useQuery({
    queryKey: ['departments', 'faculties'],
    queryFn: () => getFaculties(),
    staleTime: 5 * 60 * 1000,
  });

  const majorsQuery = useQuery({
    queryKey: ['departments', 'majors'],
    queryFn: () => getMajors(),
    staleTime: 5 * 60 * 1000,
  });

  const faculties = facultiesQuery.data ?? [];
  const majors = majorsQuery.data ?? [];

  useEffect(() => {
    if (isMajorOnly && user?.majorCodes?.[0]) {
      const code = user.majorCodes[0];
      setMajorCode(code);
      setPublicationScope('SECTOR');
      const foundMajor = majors.find((m) => m.code === code);
      if (foundMajor?.facultyCode) {
        setManagingDepartment(foundMajor.facultyCode);
      }
    } else if (isFacultyOnly && user?.facultyCodes?.[0]) {
      const code = user.facultyCodes[0];
      setManagingDepartment(code);
      setPublicationScope('DEPARTMENT');
      const firstMajor = majors.find((m) => m.facultyCode === code);
      if (firstMajor) {
        setMajorCode(firstMajor.code);
      }
    } else if (isSystemAdmin || roles.includes('SCHOOL_LEADERSHIP')) {
      setPublicationScope('SCHOOL_WIDE');
    }
  }, [user, isMajorOnly, isFacultyOnly, isSystemAdmin, roles, majors]);

  const canCreateTemplate = canCreate('CRITERIA');
  const scopes = useMemo(
    () =>
      validType && canCreateTemplate
        ? buildTemplateScopes({
            isSystemAdmin,
            roles,
            isMajorOnly,
            isFacultyOnly,
            faculties: facultiesQuery.data ?? [],
            majors: majorsQuery.data ?? [],
            userFacultyCodes: user?.facultyCodes,
            userMajorCodes: user?.majorCodes,
          })
        : [],
    [
      validType,
      canCreateTemplate,
      isSystemAdmin,
      roles,
      isMajorOnly,
      isFacultyOnly,
      facultiesQuery.data,
      majorsQuery.data,
      user?.facultyCodes,
      user?.majorCodes,
    ],
  );
  const isLoadingScopes = facultiesQuery.isLoading || majorsQuery.isLoading;

  useEffect(() => {
    if (scopes.length === 0) {
      return;
    }
    if (!scopeValue || !scopes.some((s) => s.value === scopeValue)) {
      if (isMajorOnly && user?.majorCodes?.[0]) {
        const majorScope = scopes.find((s) => s.majorCode === user.majorCodes[0]);
        if (majorScope) {
          setScopeValue(majorScope.value);
          return;
        }
      }
      if (isFacultyOnly && user?.facultyCodes?.[0]) {
        const facultyScope = scopes.find((s) => s.facultyCode === user.facultyCodes[0]);
        if (facultyScope) {
          setScopeValue(facultyScope.value);
          return;
        }
      }
      setScopeValue(scopes[0].value);
    }
  }, [scopes, scopeValue, isMajorOnly, isFacultyOnly, user]);

  const selectedScope = scopes.find((scope) => scope.value === scopeValue);

  const { clearDraft, restoredFromDraft } = useWorkspaceFormDraft<TemplateBuilderDraft>({
    formKey: 'template-create',
    enabled: validType,
    isDirty: Boolean(name.trim() || description.trim() || scopeValue || criteria.length > 0),
    value: {
      templateType: type,
      name,
      description,
      scopeValue,
      criteria,
      admissionBlocks,
      studyPlanConfig,
      applicableCohort,
      managingDepartment,
      majorCode,
      templateKind,
      publicationScope,
    },
    onRestore: (draft) => {
      if (draft.templateType !== type) {
        return;
      }
      if (draft.name !== undefined) {
        setName(draft.name);
      }
      if (draft.description !== undefined) {
        setDescription(draft.description);
      }
      if (draft.scopeValue !== undefined) {
        setScopeValue(draft.scopeValue);
      }
      if (Array.isArray(draft.criteria)) {
        setCriteria(draft.criteria);
      }
      if (Array.isArray(draft.admissionBlocks)) {
        setAdmissionBlocks(draft.admissionBlocks);
      }
      if (draft.studyPlanConfig) {
        setStudyPlanConfig(draft.studyPlanConfig);
      }
      if (draft.applicableCohort !== undefined) {
        setApplicableCohort(draft.applicableCohort);
      }
      if (draft.managingDepartment !== undefined) {
        setManagingDepartment(draft.managingDepartment);
      }
      if (draft.majorCode !== undefined) {
        setMajorCode(draft.majorCode);
      }
      if (draft.templateKind !== undefined) {
        setTemplateKind(draft.templateKind);
      }
      if (draft.publicationScope !== undefined) {
        setPublicationScope(draft.publicationScope);
      }
    },
  });

  useTemplateBuilderSource({
    enabled: validType,
    restoredFromDraft,
    sourceId,
    type,
    onHydrate: (hydrated) => {
      setName(hydrated.name);
      if (hydrated.description) {
        setDescription(hydrated.description);
      }
      if (hydrated.admissionBlocks) {
        setAdmissionBlocks(hydrated.admissionBlocks);
      }
      if (hydrated.studyPlanConfig) {
        setStudyPlanConfig(hydrated.studyPlanConfig);
      }
    },
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!validType) {
        throw new Error('Loại mẫu không hợp lệ.');
      }

      if (type === 'CRITERIA') {
        const targetFaculty = publicationScope === 'SCHOOL_WIDE' ? undefined : managingDepartment;
        const targetMajor = publicationScope === 'SECTOR' ? majorCode : undefined;

        const content: Record<string, unknown> = {
          applicableCohort,
          managingDepartment,
          majorCode,
          templateKind,
          publicationScope,
          criteria,
        };

        return createTemplate({
          name: name.trim(),
          description: description.trim(),
          templateType: 'CRITERIA',
          publicationScope,
          facultyCode: targetFaculty,
          majorCode: targetMajor,
          content,
        });
      }

      if (!selectedScope) {
        throw new Error('Chưa chọn phạm vi lưu mẫu.');
      }

      const content: Record<string, unknown> =
        type === 'ADMISSION_FORM'
          ? { ...DEFAULT_KSTN_TEMPLATE_CONFIG, blocks: admissionBlocks }
          : { type: 'STUDENT_DECLARATION', templateConfig: studyPlanConfig };

      return createTemplate({
        name: name.trim(),
        description: description.trim(),
        templateType: type,
        publicationScope: selectedScope.publicationScope,
        facultyCode: selectedScope.facultyCode,
        majorCode: selectedScope.majorCode,
        content,
      });
    },
    onSuccess: async () => {
      clearDraft();
      await queryClient.invalidateQueries({ queryKey: ['template-library'] });
      notification.success('Đã tạo mẫu thành công trong thư viện.');
      router.push('/dashboard/templates');
    },
    onError: (error) => notifyApiError(error, { fallback: 'Không thể tạo mẫu.' }),
  });

  const canSave = Boolean(
    validType &&
    name.trim() &&
    (type === 'CRITERIA'
      ? Boolean(managingDepartment || publicationScope === 'SCHOOL_WIDE')
      : Boolean(selectedScope)) &&
    !saveMutation.isPending,
  );

  const admissionCanvasHost = useMemo(
    () => ({
      blocks: admissionBlocks,
      setBlocks: setAdmissionBlocks,
      criteria: [],
      ruleSet: null,
      editable: true,
      readOnlyHint: '',
      onSave: async () => {},
      isSaving: saveMutation.isPending,
    }),
    [admissionBlocks, saveMutation.isPending],
  );

  const handleCancel = () => {
    clearDraft();
    router.push('/dashboard/templates');
  };

  if (!validType) {
    return (
      <DriveSheetMain>
        <div className="mx-auto max-w-2xl px-4 py-12 text-center">
          <p className="text-danger font-semibold">Loại mẫu không hợp lệ.</p>
          <Button
            variant="drive-outline"
            shape="pill"
            className="mt-4"
            onClick={() => router.push('/dashboard/templates')}
          >
            Về thư viện mẫu
          </Button>
        </div>
      </DriveSheetMain>
    );
  }

  const { title, description: typeDesc } = TYPE_INFO[type];

  return (
    <DriveSheetMain>
      <div>
        {/* Top Breadcrumb & Primary Action Bar — đồng bộ Tạo đợt xét tuyển */}
        <div className="mx-auto w-full max-w-[1440px] px-4 pt-3 sm:px-6 sm:pt-4 lg:px-8 lg:pt-0">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-3 sm:gap-3 sm:pb-3.5 dark:border-neutral-800">
            <BreadcrumbBack
              href="/dashboard/templates"
              parentLabel="Thư viện mẫu"
              currentLabel={title}
              backLabel="Quay lại thư viện mẫu"
            />

            <div className="flex shrink-0 items-center gap-2">
              <Button
                type="button"
                variant="drive-outline"
                shape="pill"
                disabled={saveMutation.isPending}
                onClick={handleCancel}
                className="h-9 px-4 text-xs font-semibold sm:h-10 sm:px-5 sm:text-sm"
              >
                Hủy
              </Button>
              <Button
                type="button"
                variant="drive-primary"
                shape="pill"
                disabled={!canSave}
                onClick={() => saveMutation.mutate()}
                className="h-9 px-4 text-xs font-semibold shadow-xs sm:h-10 sm:px-6 sm:text-sm"
              >
                {saveMutation.isPending && (
                  <LoaderCircle className="mr-1.5 size-3.5 animate-spin sm:mr-2 sm:size-4" />
                )}
                {saveMutation.isPending ? 'Đang lưu...' : 'Tạo mẫu'}
              </Button>
            </div>
          </div>
        </div>

        {/* Structured F-Pattern Document Body */}
        <div className="mx-auto w-full max-w-[1440px] px-4 pt-5 pb-16 sm:px-6 lg:px-8">
          {/* 1. MẪU TIÊU CHÍ ĐÁNH GIÁ */}
          {type === 'CRITERIA' && (
            <div className="space-y-6">
              <CriteriaTemplateForm
                name={name}
                setName={setName}
                description={description}
                setDescription={setDescription}
                managingDepartment={managingDepartment}
                setManagingDepartment={setManagingDepartment}
                majorCode={majorCode}
                setMajorCode={setMajorCode}
                applicableCohort={applicableCohort}
                setApplicableCohort={setApplicableCohort}
                templateKind={templateKind}
                setTemplateKind={setTemplateKind}
                publicationScope={publicationScope}
                setPublicationScope={setPublicationScope}
                faculties={faculties}
                majors={majors}
                isReadOnlyFaculty={isFacultyOnly || isMajorOnly}
                isReadOnlyMajor={isMajorOnly}
                isReadOnlyScope={isFacultyOnly || isMajorOnly}
                criteria={criteria}
                setCriteria={setCriteria}
              />
            </div>
          )}

          {/* 2 & 3. MẪU ĐƠN XÉT TUYỂN / MẪU KẾ HOẠCH HỌC TẬP */}
          {(type === 'ADMISSION_FORM' || type === 'STUDENT_DECLARATION') && (
            <div>
              <TemplateBuilderMetadataSection
                description={description}
                isLoadingScopes={isLoadingScopes}
                isSystemAdmin={isSystemAdmin}
                name={name}
                nameHint={
                  sourceId
                    ? 'Đang tạo bản mới dựa trên mẫu có sẵn — bạn có thể đặt tên và chỉnh sửa nội dung bên dưới.'
                    : type === 'ADMISSION_FORM'
                      ? 'Ví dụ: Mẫu đơn xét tuyển KSTN K21'
                      : 'Ví dụ: Mẫu kế hoạch học tập KSTN toàn khóa'
                }
                namePlaceholder={
                  type === 'ADMISSION_FORM'
                    ? 'Nhập tên mẫu đơn xét tuyển...'
                    : 'Nhập tên mẫu kế hoạch học tập...'
                }
                onDescriptionChange={setDescription}
                onNameChange={setName}
                onScopeChange={setScopeValue}
                scopes={scopes}
                scopeValue={scopeValue}
              />

              <section className="border-t border-slate-200/80 pt-5 dark:border-neutral-800">
                <div className="mb-4">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
                    {type === 'ADMISSION_FORM'
                      ? 'Nội dung mẫu đơn xét tuyển'
                      : 'Nội dung mẫu kế hoạch học tập'}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">{typeDesc}</p>
                </div>

                {type === 'ADMISSION_FORM' ? (
                  <ApplicationFormCanvas host={admissionCanvasHost} />
                ) : (
                  <StudyPlanTemplateCanvas
                    config={studyPlanConfig}
                    onChangeConfig={setStudyPlanConfig}
                    onReset={() => setStudyPlanConfig(DEFAULT_STUDY_PLAN_TEMPLATE)}
                  />
                )}
              </section>
            </div>
          )}

          {/* Compact Mobile Footer Actions */}
          <div className="mt-6 flex items-center justify-end gap-2 border-t border-slate-200/80 pt-4 sm:hidden dark:border-neutral-800">
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              disabled={saveMutation.isPending}
              onClick={handleCancel}
              className="h-9 px-4 text-xs font-semibold"
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="drive-primary"
              shape="pill"
              disabled={!canSave}
              onClick={() => saveMutation.mutate()}
              className="h-9 px-5 text-xs font-semibold shadow-xs"
            >
              {saveMutation.isPending && <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />}
              {saveMutation.isPending ? 'Đang lưu...' : 'Tạo mẫu'}
            </Button>
          </div>
        </div>
      </div>
    </DriveSheetMain>
  );
}
