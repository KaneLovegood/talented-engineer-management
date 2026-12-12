'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Edit3, LoaderCircle } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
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
import { ApplicationFormCanvas } from '@/features/scoring/components/scoring-criteria/application-form-canvas';
import type { EvaluationCriterion } from '@/features/scoring/types/scoring.types';
import {
  createTemplate,
  updateTemplate,
} from '@/features/template-library/api/template-library.api';
import { CriteriaTemplateForm } from '@/features/template-library/components/criteria-template-form';
import { StudyPlanTemplateCanvas } from '@/features/template-library/components/study-plan-template-canvas';
import {
  canEditTemplateInScopes,
  type TemplateBuilderDraft,
  TYPE_INFO,
} from '@/features/template-library/components/template-builder.types';
import { TemplateBuilderMetadataSection } from '@/features/template-library/components/template-builder-metadata-section';
import { useTemplateBuilderScope } from '@/features/template-library/hooks/use-template-builder-scope';
import { useTemplateBuilderSource } from '@/features/template-library/hooks/use-template-builder-source';
import type { TemplateLibraryType } from '@/features/template-library/types/template-library.types';
import { useWorkspaceFormDraft } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';
import { syncWorkspaceQueryParam } from '@/features/workspace-tabs/lib/sync-route-query';
import { notification, notifyApiError } from '@/lib/notification';

export function TemplateBuilderView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user, isSystemAdmin, canRead, canCreate, canUpdate } = useRbac();
  const type = searchParams.get('type') as TemplateLibraryType;
  const sourceId = searchParams.get('sourceId');
  const editId = searchParams.get('editId');
  const modeParam = searchParams.get('mode');
  const isEditMode = Boolean(editId);
  const [isEditingExisting, setIsEditingExisting] = useState(
    () => !isEditMode || modeParam === 'edit',
  );
  const hasBuilderPermission = isEditMode ? canRead('CRITERIA') : canCreate('CRITERIA');
  const validType = type in TYPE_INFO;

  useEffect(() => {
    if (isEditMode) {
      setIsEditingExisting(modeParam === 'edit');
    }
  }, [isEditMode, modeParam]);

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

  const { faculties, isFacultyOnly, isLoadingScopes, isMajorOnly, majors, scopes, selectedScope } =
    useTemplateBuilderScope({
      canCreateTemplate: hasBuilderPermission,
      isSystemAdmin,
      scopeValue,
      setMajorCode,
      setManagingDepartment,
      setPublicationScope,
      setScopeValue,
      user,
      validType,
    });

  const { clearDraft, restoredFromDraft } = useWorkspaceFormDraft<
    TemplateBuilderDraft & { editId?: string | null }
  >({
    formKey: isEditMode ? 'template-edit' : 'template-create',
    enabled: validType && hasBuilderPermission && (!isEditMode || isEditingExisting),
    isDirty: Boolean(name.trim() || description.trim() || scopeValue || criteria.length > 0),
    value: {
      editId: editId ?? null,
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
      if (isEditMode && draft.editId !== editId) {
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
    editId,
    enabled: validType && hasBuilderPermission,
    restoredFromDraft,
    sourceId,
    type,
    onHydrate: (hydrated) => {
      setName(hydrated.name);
      if (hydrated.description !== undefined) {
        setDescription(hydrated.description);
      }
      if (hydrated.publicationScope) {
        setPublicationScope(hydrated.publicationScope);
        setScopeValue(
          hydrated.publicationScope === 'SCHOOL_WIDE'
            ? 'SCHOOL_WIDE'
            : `${hydrated.publicationScope}:${hydrated.facultyCode ?? hydrated.majorCode ?? ''}`,
        );
      }
      if (hydrated.facultyCode) {
        setManagingDepartment(hydrated.facultyCode);
      }
      if (hydrated.majorCode) {
        setMajorCode(hydrated.majorCode);
      }
      if (hydrated.admissionBlocks) {
        setAdmissionBlocks(hydrated.admissionBlocks);
      }
      if (hydrated.criteria) {
        setCriteria(hydrated.criteria);
      }
      if (hydrated.applicableCohort) {
        setApplicableCohort(hydrated.applicableCohort);
      }
      if (hydrated.templateKind) {
        setTemplateKind(hydrated.templateKind);
      }
      if (hydrated.studyPlanConfig) {
        setStudyPlanConfig(hydrated.studyPlanConfig);
      }
    },
  });

  const canEditCurrentTemplate =
    !isEditMode ||
    canEditTemplateInScopes({
      canUpdateCriteria: canUpdate('CRITERIA'),
      isSystemAdmin,
      majorCode,
      managingDepartment,
      publicationScope,
      scopes,
    });
  const isReadOnly = isEditMode && (!canEditCurrentTemplate || !isEditingExisting);

  const handleEnterEditMode = () => {
    if (!canEditCurrentTemplate) {
      return;
    }
    setIsEditingExisting(true);
    syncWorkspaceQueryParam('mode', 'edit');
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      if (isReadOnly) {
        throw new Error('Bạn chỉ có quyền xem mẫu này.');
      }
      if (!validType) {
        throw new Error('Loại mẫu không hợp lệ.');
      }

      if (type === 'CRITERIA') {
        const targetFaculty = publicationScope === 'SCHOOL_WIDE' ? undefined : managingDepartment;
        const targetMajor = publicationScope === 'SECTOR' ? majorCode : undefined;

        const content: Record<string, unknown> = {
          applicableCohort,
          applicationFormTemplate: {
            ...DEFAULT_KSTN_TEMPLATE_CONFIG,
            blocks: admissionBlocks,
          },
          managingDepartment,
          majorCode,
          templateKind,
          publicationScope,
          criteria,
        };

        if (isEditMode && editId) {
          return updateTemplate(editId, {
            content,
            description: description.trim(),
            name: name.trim(),
          });
        }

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

      const content: Record<string, unknown> =
        type === 'ADMISSION_FORM'
          ? { ...DEFAULT_KSTN_TEMPLATE_CONFIG, blocks: admissionBlocks }
          : { type: 'STUDENT_DECLARATION', templateConfig: studyPlanConfig };

      if (isEditMode && editId) {
        return updateTemplate(editId, {
          content,
          description: description.trim(),
          name: name.trim(),
        });
      }

      if (!selectedScope) {
        throw new Error('Chưa chọn phạm vi lưu mẫu.');
      }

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
      notification.success(
        isEditMode ? 'Đã cập nhật mẫu thành công.' : 'Đã tạo mẫu thành công trong thư viện.',
      );
      router.push('/dashboard/templates');
    },
    onError: (error) =>
      notifyApiError(error, {
        fallback: isEditMode ? 'Không thể cập nhật mẫu.' : 'Không thể tạo mẫu.',
      }),
  });

  const canSave = Boolean(
    !isReadOnly &&
    validType &&
    name.trim() &&
    (isEditMode
      ? true
      : type === 'CRITERIA'
        ? Boolean(managingDepartment || publicationScope === 'SCHOOL_WIDE')
        : Boolean(selectedScope)) &&
    !saveMutation.isPending,
  );

  const admissionCanvasHost = useMemo(
    () => ({
      editable: !isReadOnly,
      initialBlocks: admissionBlocks,
      onBlocksChange: setAdmissionBlocks,
      onSave: async (blocks: CanvasDocumentBlock[]) => {
        if (isReadOnly) {
          return;
        }
        setAdmissionBlocks(blocks);
        notification.success('Đã cập nhật bố cục trên trang giấy.');
      },
      readOnlyHint: isReadOnly ? 'Bạn chỉ có quyền xem mẫu này.' : '',
    }),
    [admissionBlocks, isReadOnly],
  );

  const handleCancel = () => {
    clearDraft();
    router.push('/dashboard/templates');
  };

  if (!hasBuilderPermission) {
    return <AccessDeniedView />;
  }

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
  const contentHeading = (
    <div className="min-w-0 flex-1 basis-80">
      <h2 className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
        {type === 'ADMISSION_FORM' ? 'Nội dung mẫu đơn xét tuyển' : 'Nội dung mẫu kế hoạch học tập'}
      </h2>
      <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">{typeDesc}</p>
    </div>
  );

  return (
    <DriveSheetMain>
      <div>
        {/* Top Breadcrumb & Primary Action Bar — đồng bộ Tạo đợt xét tuyển */}
        <div className="mx-auto w-full max-w-[1440px] px-4 pt-3 sm:px-6 sm:pt-4 lg:px-8 lg:pt-0">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-3 sm:gap-3 sm:pb-3.5 dark:border-neutral-800">
            <BreadcrumbBack
              href="/dashboard/templates"
              parentLabel="Thư viện mẫu"
              currentLabel={
                isEditMode
                  ? name.trim() || (isReadOnly ? title : `Chỉnh sửa ${title.toLowerCase()}`)
                  : title
              }
              backLabel="Quay lại thư viện mẫu"
            />

            {isReadOnly ? (
              canEditCurrentTemplate ? (
                <Button
                  type="button"
                  variant="drive-outline-accent"
                  shape="pill"
                  size="pill"
                  onClick={handleEnterEditMode}
                  className="gap-1.5 px-4 sm:px-5"
                >
                  <Edit3 className="size-3.5 sm:size-4" aria-hidden="true" />
                  <span>Chỉnh sửa</span>
                </Button>
              ) : null
            ) : (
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
                  {saveMutation.isPending ? 'Đang lưu...' : isEditMode ? 'Lưu thay đổi' : 'Tạo mẫu'}
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Structured F-Pattern Document Body */}
        <div className="mx-auto w-full max-w-[1440px] px-4 pt-5 pb-16 sm:px-6 lg:px-8">
          {/* 1. MẪU TIÊU CHÍ ĐÁNH GIÁ */}
          {type === 'CRITERIA' && (
            <div className="space-y-6">
              <CriteriaTemplateForm
                admissionBlocks={admissionBlocks}
                name={name}
                setAdmissionBlocks={setAdmissionBlocks}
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
                isReadOnly={isReadOnly}
                isReadOnlyFaculty={isReadOnly || isFacultyOnly || isMajorOnly}
                isReadOnlyMajor={isReadOnly || isMajorOnly}
                isReadOnlyScope={isReadOnly || isFacultyOnly || isMajorOnly}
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
                readOnly={isReadOnly}
                scopes={scopes}
                scopeValue={scopeValue}
              />

              <section className="border-t border-slate-200/80 pt-5 dark:border-neutral-800">
                {type === 'ADMISSION_FORM' ? (
                  <>
                    <div className="mb-4">{contentHeading}</div>
                    <ApplicationFormCanvas host={admissionCanvasHost} />
                  </>
                ) : (
                  <StudyPlanTemplateCanvas
                    heading={contentHeading}
                    config={studyPlanConfig}
                    onChangeConfig={setStudyPlanConfig}
                    onReset={() => setStudyPlanConfig(DEFAULT_STUDY_PLAN_TEMPLATE)}
                    readOnly={isReadOnly}
                  />
                )}
              </section>
            </div>
          )}

          {/* Compact Mobile Footer Actions */}
          {!isReadOnly && (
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
                {saveMutation.isPending && (
                  <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />
                )}
                {saveMutation.isPending ? 'Đang lưu...' : isEditMode ? 'Lưu thay đổi' : 'Tạo mẫu'}
              </Button>
            </div>
          )}
        </div>
      </div>
    </DriveSheetMain>
  );
}
