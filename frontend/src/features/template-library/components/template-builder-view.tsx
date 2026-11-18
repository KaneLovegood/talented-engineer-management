'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Plus, Trash2 } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { DriveSurface } from '@/components/ui/drive-surface';
import { PageHeader } from '@/components/ui/page-header';
import { StudyPlanDocument } from '@/features/achievements/components/study-plan-document';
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
import { createTemplate } from '@/features/template-library/api/template-library.api';
import type { TemplateLibraryType } from '@/features/template-library/types/template-library.types';
import { useWorkspaceFormDraft } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';
import { notification, notifyApiError } from '@/lib/notification';

const TYPE_INFO: Record<TemplateLibraryType, { title: string; description: string }> = {
  CRITERIA: {
    title: 'Mẫu tiêu chí đánh giá',
    description: 'Tạo danh sách tiêu chí và thang điểm để dùng lại.',
  },
  ADMISSION_FORM: {
    title: 'Mẫu đơn xét tuyển',
    description: 'Thiết kế nội dung và bố cục đơn xét tuyển.',
  },
  STUDENT_DECLARATION: {
    title: 'Mẫu kế hoạch học tập',
    description: 'Chỉnh sửa nội dung bản kế hoạch học tập sinh viên sẽ hoàn thiện.',
  },
};

interface Scope {
  value: string;
  label: string;
  publicationScope: 'SCHOOL_WIDE' | 'DEPARTMENT' | 'SECTOR';
  facultyCode?: string;
  majorCode?: string;
}
interface BuilderCriterion {
  id: string;
  name: string;
  description: string;
  maxScore: string;
}
const STUDY_PLAN_LABELS: Record<keyof StudyPlanTemplateConfig, string> = {
  academicYearLabel: 'Nhãn năm học',
  commitment: 'Nội dung cam kết',
  cohortLabel: 'Nhãn khóa học / niên khóa',
  dateColumnLabel: 'Cột thời gian thực hiện',
  documentSubtitle: 'Dòng mô tả dưới tiêu đề',
  documentTitle: 'Tiêu đề kế hoạch',
  goalsHeading: 'Mục tiêu học thuật',
  outcomeColumnLabel: 'Cột kết quả dự kiến',
  planColumnLabel: 'Cột kế hoạch / nội dung học tập',
  planHeading: 'Tiêu đề phần kế hoạch chi tiết',
  programLabel: 'Nhãn chương trình đào tạo',
  signerHint: 'Hướng dẫn ký tên',
  signerLabel: 'Chức danh người ký',
  studentCodeLabel: 'Nhãn mã số sinh viên',
  studentNameLabel: 'Nhãn tên sinh viên',
  countryHeader: 'Quốc hiệu',
  mottoHeader: 'Tiêu ngữ',
  indexColumnLabel: 'Nhãn cột STT',
  emptyTableHint: 'Thông báo bảng trống',
  goalsPlaceholder: 'Gợi ý mục tiêu học tập',
  locationDatePrefix: 'Tiền tố địa điểm / ngày ký',
  columns: 'Cấu hình cột bảng',
};

function makeId() {
  return (
    globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}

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
  const [criteria, setCriteria] = useState<BuilderCriterion[]>([]);
  const [studyPlanConfig, setStudyPlanConfig] = useState<StudyPlanTemplateConfig>(
    DEFAULT_STUDY_PLAN_TEMPLATE,
  );
  const [blocks, setBlocks] = useState<CanvasDocumentBlock[]>(DEFAULT_CANVAS_BLOCKS);

  const { clearDraft } = useWorkspaceFormDraft<{
    templateType: TemplateLibraryType;
    name: string;
    description: string;
    scopeValue: string;
    criteria: BuilderCriterion[];
    studyPlanConfig: StudyPlanTemplateConfig;
    blocks: CanvasDocumentBlock[];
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
      studyPlanConfig,
      blocks,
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
      if (draft.studyPlanConfig) {
        setStudyPlanConfig(draft.studyPlanConfig);
      }
      if (Array.isArray(draft.blocks)) {
        setBlocks(draft.blocks);
      }
    },
  });

  const scopesQuery = useQuery({
    queryKey: ['template-library', 'scopes', user?.id],
    queryFn: async (): Promise<Scope[]> => {
      const roles = user?.roleCodes ?? [];
      const scopes: Scope[] = [];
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
      if (
        isSystemAdmin ||
        roles.includes('FACULTY_ADMINISTRATOR') ||
        roles.includes('FACULTY_LEADERSHIP_REPRESENTATIVE')
      ) {
        const faculties = isSystemAdmin
          ? await getFaculties()
          : (user?.facultyCodes ?? []).map((code) => ({ code, name: code }));
        faculties.forEach((faculty) =>
          scopes.push({
            publicationScope: 'DEPARTMENT',
            facultyCode: faculty.code,
            value: `DEPARTMENT:${faculty.code}`,
            label: `Khoa ${faculty.name}`,
          }),
        );
      }
      if (isSystemAdmin || roles.includes('MAJOR_HEAD')) {
        const majors = isSystemAdmin
          ? await getMajors()
          : (user?.majorCodes ?? []).map((code) => ({ code, name: code }));
        majors.forEach((major) =>
          scopes.push({
            publicationScope: 'SECTOR',
            majorCode: major.code,
            value: `SECTOR:${major.code}`,
            label: `Ngành ${major.name}`,
          }),
        );
      }
      return scopes;
    },
    enabled: validType && canCreate('CRITERIA'),
  });
  const scopes = scopesQuery.data ?? [];
  const selectedScope = scopes.find((scope) => scope.value === scopeValue);

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!selectedScope || !validType) {
        throw new Error('Chưa chọn phạm vi lưu mẫu.');
      }
      const content: Record<string, unknown> =
        type === 'CRITERIA'
          ? {
              criteria: criteria.map((item) => ({ ...item, maxScore: Number(item.maxScore) || 0 })),
            }
          : type === 'ADMISSION_FORM'
            ? { ...DEFAULT_KSTN_TEMPLATE_CONFIG, blocks }
            : { studyPlanTemplate: studyPlanConfig };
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
      notification.success('Đã tạo mẫu trong thư viện.');
      router.push('/dashboard/templates');
    },
    onError: (error) => notifyApiError(error, { fallback: 'Không thể tạo mẫu.' }),
  });

  const canSave = Boolean(validType && name.trim() && selectedScope && !saveMutation.isPending);
  const canvasHost = useMemo(
    () => ({
      criteria: [],
      editable: true,
      initialBlocks: blocks,
      onSave: async (nextBlocks: CanvasDocumentBlock[]) => {
        setBlocks(nextBlocks);
        return nextBlocks;
      },
      readOnlyHint: 'Bạn có thể chỉnh sửa mẫu đơn trong trình thiết kế.',
    }),
    [blocks],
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
        <DriveSurface as="section" className="grid gap-4 shadow-2xs sm:grid-cols-2">
          <label className="space-y-1.5 text-xs font-semibold">
            Tên mẫu
            <input
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={200}
              className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal"
            />
          </label>
          <label className="space-y-1.5 text-xs font-semibold">
            Phạm vi lưu mẫu
            <select
              value={scopeValue}
              onChange={(event) => setScopeValue(event.target.value)}
              className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal"
            >
              <option value="">Chọn phạm vi lưu mẫu</option>
              {scopes.map((scope) => (
                <option key={scope.value} value={scope.value}>
                  {scope.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1.5 text-xs font-semibold sm:col-span-2">
            Mô tả
            <input
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={1000}
              className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-normal"
            />
          </label>
        </DriveSurface>

        {type === 'CRITERIA' && (
          <DriveSurface as="section" className="space-y-4 shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">Danh sách tiêu chí</h2>
              <Button
                variant="drive-outline"
                shape="pill"
                size="pill-sm"
                onClick={() =>
                  setCriteria((items) => [
                    ...items,
                    { id: makeId(), name: '', description: '', maxScore: '10' },
                  ])
                }
              >
                <Plus className="size-4" /> Thêm tiêu chí
              </Button>
            </div>
            {criteria.length === 0 ? (
              <p className="text-sm text-slate-500">Thêm các tiêu chí và điểm tối đa để tạo mẫu.</p>
            ) : (
              criteria.map((item) => (
                <div
                  key={item.id}
                  className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-[1fr_1fr_120px_auto]"
                >
                  <input
                    aria-label="Tên tiêu chí"
                    placeholder="Tên tiêu chí"
                    value={item.name}
                    onChange={(event) =>
                      setCriteria((items) =>
                        items.map((entry) =>
                          entry.id === item.id ? { ...entry, name: event.target.value } : entry,
                        ),
                      )
                    }
                    className="h-10 rounded-lg border border-slate-300 px-3 text-sm"
                  />
                  <input
                    aria-label="Mô tả tiêu chí"
                    placeholder="Mô tả"
                    value={item.description}
                    onChange={(event) =>
                      setCriteria((items) =>
                        items.map((entry) =>
                          entry.id === item.id
                            ? { ...entry, description: event.target.value }
                            : entry,
                        ),
                      )
                    }
                    className="h-10 rounded-lg border border-slate-300 px-3 text-sm"
                  />
                  <input
                    aria-label="Điểm tối đa"
                    type="number"
                    min="0"
                    value={item.maxScore}
                    onChange={(event) =>
                      setCriteria((items) =>
                        items.map((entry) =>
                          entry.id === item.id ? { ...entry, maxScore: event.target.value } : entry,
                        ),
                      )
                    }
                    className="h-10 rounded-lg border border-slate-300 px-3 text-sm"
                  />
                  <Button
                    aria-label="Xóa tiêu chí"
                    variant="ghost"
                    size="icon"
                    onClick={() =>
                      setCriteria((items) => items.filter((entry) => entry.id !== item.id))
                    }
                  >
                    <Trash2 className="size-4 text-red-600" />
                  </Button>
                </div>
              ))
            )}
          </DriveSurface>
        )}
        {type === 'ADMISSION_FORM' && <ApplicationFormCanvas host={canvasHost} />}
        {type === 'STUDENT_DECLARATION' && (
          <div className="space-y-4">
            <DriveSurface as="section" className="space-y-4 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-semibold">Chỉnh sửa mẫu kế hoạch học tập</h2>
                <Button
                  variant="drive-outline"
                  shape="pill"
                  size="pill-sm"
                  onClick={() => setStudyPlanConfig(DEFAULT_STUDY_PLAN_TEMPLATE)}
                >
                  Khôi phục mẫu hiện tại
                </Button>
              </div>
              <p className="text-sm text-slate-500">
                Nhấn vào bất kỳ dòng chữ nào trên văn bản để chỉnh sửa trực tiếp, hoặc sử dụng nút
                &ldquo;+ Thêm cột&rdquo; để tùy biến các cột của bảng kế hoạch.
              </p>
            </DriveSurface>
            <DriveSurface as="section" className="space-y-3 overflow-x-auto shadow-2xs">
              <h2 className="font-semibold">Xem trước kế hoạch</h2>
              <StudyPlanDocument
                studyPlan={{
                  academicYear: '2026–2027',
                  cohortCode: 'K21',
                  items: [],
                  programName: 'Chương trình Kỹ sư Tài năng',
                  studyGoals: 'Mục tiêu học tập do sinh viên điền tại đây.',
                  templateConfig: studyPlanConfig,
                }}
                editable
                onTemplateConfigChange={setStudyPlanConfig}
              />
            </DriveSurface>
          </div>
        )}
        <div className="flex justify-end">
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
