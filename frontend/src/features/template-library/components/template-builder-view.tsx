'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { DriveSurface } from '@/components/ui/drive-surface';
import { PageHeader } from '@/components/ui/page-header';
import {
  type CanvasDocumentBlock,
  DEFAULT_CANVAS_BLOCKS,
  DEFAULT_KSTN_TEMPLATE_CONFIG,
} from '@/features/admission-cycles/types/application-form-template.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { getFaculties, getMajors } from '@/features/departments/api/departments.api';
import { ApplicationFormCanvas } from '@/features/scoring/components/scoring-criteria/application-form-canvas';
import { createTemplate } from '@/features/template-library/api/template-library.api';
import {
  type BuilderCriterion,
  CriteriaTemplateForm,
} from '@/features/template-library/components/criteria-template-form';
import { DEFAULT_STUDY_PLAN_CANVAS_BLOCKS } from '@/features/template-library/components/study-plan-canvas-defaults';
import {
  type Scope,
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
  const [criteria, setCriteria] = useState<BuilderCriterion[]>([]);
  const [admissionBlocks, setAdmissionBlocks] =
    useState<CanvasDocumentBlock[]>(DEFAULT_CANVAS_BLOCKS);
  const [studyPlanBlocks, setStudyPlanBlocks] = useState<CanvasDocumentBlock[]>(
    DEFAULT_STUDY_PLAN_CANVAS_BLOCKS,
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

  // Tự động khởi tạo khoa / ngành theo role người dùng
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
    queryFn: async (): Promise<Scope[]> => {
      const scopes: Scope[] = [];

      // 1. Cấp Toàn trường: chỉ dành cho Lãnh đạo trường, Phòng Đào tạo hoặc Quản trị hệ thống
      if (
        isSystemAdmin ||
        roles.includes('SCHOOL_LEADERSHIP') ||
        roles.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE')
      ) {
        scopes.push({
          publicationScope: 'SCHOOL_WIDE',
          value: 'SCHOOL_WIDE',
          label: 'Toàn trường',
        });
      }

      // 2. Cấp Khoa: dành cho Quản trị khoa hoặc Quản trị hệ thống
      if (!isMajorOnly) {
        const allowedFaculties = isSystemAdmin
          ? faculties
          : faculties.filter((f) => user?.facultyCodes?.includes(f.code));

        allowedFaculties.forEach((f) => {
          const cleanName = f.name.replace(/^Khoa\s+/i, '');
          scopes.push({
            publicationScope: 'DEPARTMENT',
            facultyCode: f.code,
            value: `DEPARTMENT:${f.code}`,
            label: `Khoa ${cleanName}`,
          });
        });
      }

      // 3. Cấp Ngành: dành cho Trưởng ngành hoặc Quản trị hệ thống
      if (!isFacultyOnly) {
        const allowedMajors = isSystemAdmin
          ? majors
          : majors.filter((m) => user?.majorCodes?.includes(m.code));

        allowedMajors.forEach((m) => {
          const cleanName = m.name.replace(/^Ngành\s+/i, '');
          scopes.push({
            publicationScope: 'SECTOR',
            majorCode: m.code,
            value: `SECTOR:${m.code}`,
            label: `Ngành ${cleanName}`,
          });
        });
      }

      return scopes;
    },
    enabled: validType && canCreate('CRITERIA'),
  });

  const scopes = scopesQuery.data ?? [];

  // Tự động chọn scope đúng thẩm quyền người dùng khi danh sách sẵn sàng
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
    criteria: BuilderCriterion[];
    admissionBlocks: CanvasDocumentBlock[];
    studyPlanBlocks: CanvasDocumentBlock[];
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
      studyPlanBlocks,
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
      if (Array.isArray(draft.studyPlanBlocks)) {
        setStudyPlanBlocks(draft.studyPlanBlocks);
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
          criteria: criteria.map((item) => ({
            id: item.id,
            name: item.name.trim(),
            description: item.description.trim(),
            maxScore: Number(item.maxScore) || 0,
            scoringMethod: item.scoringMethod ?? 'TIERS',
          })),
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
          : { blocks: studyPlanBlocks, type: 'STUDENT_DECLARATION' };

      return createTemplate({
        ...selectedScope,
        name: name.trim(),
        description: description.trim(),
        templateType: type,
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
      criteria: [],
      editable: true,
      initialBlocks: admissionBlocks,
      onSave: async (nextBlocks: CanvasDocumentBlock[]) => {
        setAdmissionBlocks(nextBlocks);
        return nextBlocks;
      },
      readOnlyHint: 'Bạn có thể chỉnh sửa mẫu đơn xét tuyển trong trình thiết kế.',
    }),
    [admissionBlocks],
  );

  const studyPlanCanvasHost = useMemo(
    () => ({
      criteria: [],
      editable: true,
      initialBlocks: studyPlanBlocks,
      onSave: async (nextBlocks: CanvasDocumentBlock[]) => {
        setStudyPlanBlocks(nextBlocks);
        return nextBlocks;
      },
      readOnlyHint: 'Bạn có thể chỉnh sửa mẫu kế hoạch học tập trong trình thiết kế.',
    }),
    [studyPlanBlocks],
  );

  if (!validType) {
    return (
      <main className="p-8 text-center">
        <p>Loại mẫu không hợp lệ.</p>
        <Button className="mt-4" onClick={() => router.replace('/dashboard/templates')}>
          Quay lại thư viện
        </Button>
      </main>
    );
  }

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-12 lg:pl-(--sidebar-width)">
      <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        <PageHeader
          icon={FileText}
          title={TYPE_INFO[type].title}
          subtitle={TYPE_INFO[type].description}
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

        {/* 1. LOẠI CRITERIA: Form thiết kế chuẩn RuleSetSetup (Hình 3) */}
        {type === 'CRITERIA' && (
          <CriteriaTemplateForm
            applicableCohort={applicableCohort}
            criteria={criteria}
            description={description}
            faculties={faculties}
            isReadOnlyFaculty={isFacultyOnly || isMajorOnly}
            isReadOnlyMajor={isMajorOnly}
            isReadOnlyScope={isFacultyOnly || isMajorOnly}
            majorCode={majorCode}
            majors={majors}
            managingDepartment={managingDepartment}
            name={name}
            publicationScope={publicationScope}
            setApplicableCohort={setApplicableCohort}
            setCriteria={setCriteria}
            setDescription={setDescription}
            setMajorCode={setMajorCode}
            setManagingDepartment={setManagingDepartment}
            setName={setName}
            setPublicationScope={setPublicationScope}
            setTemplateKind={setTemplateKind}
            templateKind={templateKind}
          />
        )}

        {/* 2. LOẠI ADMISSION_FORM HOẶC STUDENT_DECLARATION: Form thông tin mẫu đầu + Canvas */}
        {type !== 'CRITERIA' && (
          <DriveSurface as="section" className="grid gap-4 shadow-2xs sm:grid-cols-2">
            <label className="space-y-1.5 text-xs font-semibold text-slate-800">
              Tên mẫu *
              <input
                autoFocus
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={200}
                placeholder={
                  type === 'ADMISSION_FORM'
                    ? 'Ví dụ: Mẫu đơn xét tuyển KSTN K21'
                    : 'Ví dụ: Mẫu kế hoạch học tập KSTN toàn khóa'
                }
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
        )}

        {/* Canvas Mẫu đơn xét tuyển */}
        {type === 'ADMISSION_FORM' && <ApplicationFormCanvas host={admissionCanvasHost} />}

        {/* Canvas Mẫu kế hoạch học tập (Chuẩn Canvas giống hệt Mẫu đơn xét tuyển) */}
        {type === 'STUDENT_DECLARATION' && <ApplicationFormCanvas host={studyPlanCanvasHost} />}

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
    </main>
  );
}
