'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { DriveSurface } from '@/components/ui/drive-surface';
import { PageHeader } from '@/components/ui/page-header';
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
  TYPE_INFO,
} from '@/features/template-library/components/template-builder.types';
import type { TemplateLibraryType } from '@/features/template-library/types/template-library.types';
import { useWorkspaceFormDraft } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';
import { notification, notifyApiError } from '@/lib/notification';

export function TemplateBuilderView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user, isSystemAdmin, canCreate } = useRbac();
  const type = searchParams.get('type') as TemplateLibraryType;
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

  const scopesQuery = useQuery({
    queryKey: ['template-library', 'scopes', user?.id, isMajorOnly, isFacultyOnly],
    queryFn: () =>
      buildTemplateScopes({
        isSystemAdmin,
        roles,
        isMajorOnly,
        isFacultyOnly,
        faculties,
        majors,
        userFacultyCodes: user?.facultyCodes,
        userMajorCodes: user?.majorCodes,
      }),
    enabled: validType && canCreate('CRITERIA'),
  });

  const scopes = scopesQuery.data ?? [];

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

  const { clearDraft } = useWorkspaceFormDraft<{
    templateType: TemplateLibraryType;
    name: string;
    description: string;
    scopeValue: string;
    criteria: EvaluationCriterion[];
    admissionBlocks: CanvasDocumentBlock[];
    studyPlanConfig: StudyPlanTemplateConfig;
    applicableCohort: string;
    managingDepartment: string;
    majorCode: string;
    templateKind: 'ADMISSION' | 'PROMOTION' | 'COMPLETION';
    publicationScope: 'SCHOOL_WIDE' | 'DEPARTMENT' | 'SECTOR';
  }>({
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

  if (!validType) {
    return (
      <main className="bg-bg text-fg min-h-dvh pt-24 pb-12 transition-[padding-left] duration-200 lg:pl-(--sidebar-width)">
        <div className="mx-auto max-w-2xl px-4 text-center">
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
      </main>
    );
  }

  const { title, description: typeDesc } = TYPE_INFO[type];

  return (
    <main className="bg-bg text-fg min-h-dvh pt-24 pb-12 transition-[padding-left] duration-200 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
        <PageHeader
          badge={<FileText className="size-5 text-blue-600" />}
          title={title}
          subtitle={typeDesc}
          actions={
            <Button
              variant="drive-outline"
              shape="pill"
              size="pill"
              onClick={() => {
                clearDraft();
                router.push('/dashboard/templates');
              }}
            >
              Quay lại
            </Button>
          }
        />

        {/* 1. MẪU TIÊU CHÍ ĐÁNH GIÁ (Giao diện chuẩn từ Quản lý Tiêu chí) */}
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
            <div className="flex justify-end pt-2">
              <Button
                variant="drive-primary"
                shape="pill"
                size="pill"
                disabled={!canSave}
                onClick={() => saveMutation.mutate()}
              >
                {saveMutation.isPending ? 'Đang lưu…' : 'Tạo mẫu'}
              </Button>
            </div>
          </div>
        )}

        {/* 2. MẪU ĐƠN XÉT TUYỂN: Form cấu hình cơ bản + Canvas */}
        {type === 'ADMISSION_FORM' && (
          <div className="space-y-6">
            <DriveSurface
              as="section"
              className="grid grid-cols-1 gap-4 p-5 shadow-xs sm:grid-cols-2"
            >
              <label className="space-y-1.5 text-xs font-semibold text-slate-800">
                Tên mẫu đơn *
                <input
                  required
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Ví dụ: Mẫu đơn xét tuyển KSTN K21"
                  className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900"
                />
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-slate-800">
                Phạm vi lưu mẫu *
                <select
                  value={scopeValue}
                  onChange={(event) => setScopeValue(event.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900"
                >
                  <option value="">Chọn phạm vi lưu mẫu</option>
                  {scopes.map((scope) => (
                    <option key={scope.value} value={scope.value}>
                      {scope.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1.5 text-xs font-semibold text-slate-800 sm:col-span-2">
                Mô tả
                <input
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  maxLength={1000}
                  placeholder="Mô tả mục đích sử dụng mẫu..."
                  className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900"
                />
              </label>
            </DriveSurface>

            <ApplicationFormCanvas host={admissionCanvasHost} />

            <div className="flex justify-end pt-2">
              <Button
                variant="drive-primary"
                shape="pill"
                size="pill"
                disabled={!canSave}
                onClick={() => saveMutation.mutate()}
              >
                {saveMutation.isPending ? 'Đang lưu…' : 'Tạo mẫu'}
              </Button>
            </div>
          </div>
        )}

        {/* 3. MẪU KẾ HOẠCH HỌC TẬP (Canvas A4 chuẩn kế hoạch học tập sinh viên + Bộ công cụ) */}
        {type === 'STUDENT_DECLARATION' && (
          <StudyPlanTemplateCanvas
            canSave={canSave}
            config={studyPlanConfig}
            description={description}
            isSaving={saveMutation.isPending}
            name={name}
            onChangeConfig={setStudyPlanConfig}
            onReset={() => setStudyPlanConfig(DEFAULT_STUDY_PLAN_TEMPLATE)}
            onSave={() => saveMutation.mutate()}
            scopes={scopes}
            scopeValue={scopeValue}
            setDescription={setDescription}
            setName={setName}
            setScopeValue={setScopeValue}
          />
        )}
      </div>
    </main>
  );
}
