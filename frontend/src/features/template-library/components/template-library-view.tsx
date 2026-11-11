'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, BookOpen, Copy, FileText, Plus, RotateCcw, Search } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { DriveSurface } from '@/components/ui/drive-surface';
import { PageHeader } from '@/components/ui/page-header';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { getFaculties, getMajors } from '@/features/departments/api/departments.api';
import { notification, notifyApiError } from '@/lib/notification';

import {
  archiveTemplate,
  copyTemplate,
  createTemplate,
  listTemplates,
  restoreTemplate,
} from '../api/template-library.api';
import type {
  CopyTemplateLibraryInput,
  TemplateLibraryItem,
  TemplateLibraryType,
} from '../types/template-library.types';
import { TemplateDialog, type TemplateScopeChoice } from './template-dialog';

const TYPE_LABELS: Record<TemplateLibraryType, string> = {
  CRITERIA: 'Mẫu tiêu chí đánh giá',
  ADMISSION_FORM: 'Mẫu đơn xét tuyển',
  STUDENT_DECLARATION: 'Mẫu khai báo của sinh viên',
};

const TYPE_DESCRIPTIONS: Record<TemplateLibraryType, string> = {
  CRITERIA: 'Bộ tiêu chí, thang điểm và cấu hình đánh giá.',
  ADMISSION_FORM: 'Bố cục và nội dung đơn dùng trong hồ sơ xét tuyển.',
  STUDENT_DECLARATION: 'Các trường thông tin và minh chứng sinh viên cần khai.',
};

const TYPE_KEYS = Object.keys(TYPE_LABELS) as TemplateLibraryType[];
const TABS: Array<{ key: TemplateLibraryType | 'ALL'; label: string }> = [
  { key: 'ALL', label: 'Tất cả mẫu' },
  ...TYPE_KEYS.map((key) => ({ key, label: TYPE_LABELS[key] })),
];

type ScopeChoice = TemplateScopeChoice;

function scopeLabel(template: TemplateLibraryItem) {
  if (template.publicationScope === 'SCHOOL_WIDE') {
    return 'Toàn trường';
  }
  if (template.publicationScope === 'DEPARTMENT') {
    return `Khoa ${template.facultyCode ?? ''}`;
  }
  return `Ngành ${template.majorCode ?? ''}`;
}

function scopeValue(scope: ScopeChoice) {
  if (scope.publicationScope === 'SCHOOL_WIDE') {
    return 'SCHOOL_WIDE';
  }
  return `${scope.publicationScope}:${scope.facultyCode ?? scope.majorCode}`;
}

function toScope(value: string, scopes: ScopeChoice[]): CopyTemplateLibraryInput | null {
  const scope = scopes.find((option) => scopeValue(option) === value);
  if (!scope) {
    return null;
  }
  return {
    name: '',
    publicationScope: scope.publicationScope,
    facultyCode: scope.facultyCode,
    majorCode: scope.majorCode,
  };
}

function defaultContent(type: TemplateLibraryType): string {
  if (type === 'CRITERIA') {
    return '{\n  "criteria": []\n}';
  }
  if (type === 'ADMISSION_FORM') {
    return '{\n  "blocks": []\n}';
  }
  return '{\n  "fields": []\n}';
}

export function TemplateLibraryView() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const { user, isSystemAdmin, canRead, canCreate, canUpdate } = useRbac();
  const initialType = searchParams.get('type');
  const [activeType, setActiveType] = useState<TemplateLibraryType | 'ALL'>(
    TYPE_KEYS.includes(initialType as TemplateLibraryType)
      ? (initialType as TemplateLibraryType)
      : 'ALL',
  );
  const [includeArchived, setIncludeArchived] = useState(false);
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [copying, setCopying] = useState<TemplateLibraryItem | null>(null);
  const [archiving, setArchiving] = useState<TemplateLibraryItem | null>(null);
  const [restoring, setRestoring] = useState<TemplateLibraryItem | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedType, setSelectedType] = useState<TemplateLibraryType>('CRITERIA');
  const [contentText, setContentText] = useState(defaultContent('CRITERIA'));
  const [selectedScope, setSelectedScope] = useState('');
  const [copyName, setCopyName] = useState('');
  const [copyScope, setCopyScope] = useState('');

  const scopesQuery = useQuery({
    queryKey: ['template-library', 'scopes', user?.id],
    queryFn: async () => {
      const roleCodes = user?.roleCodes ?? [];
      const scopes: ScopeChoice[] = [];
      if (
        isSystemAdmin ||
        roleCodes.includes('SCHOOL_LEADERSHIP') ||
        roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE')
      ) {
        scopes.push({
          publicationScope: 'SCHOOL_WIDE',
          value: 'SCHOOL_WIDE',
          label: 'Toàn trường',
        });
      }
      if (
        isSystemAdmin ||
        roleCodes.includes('FACULTY_ADMINISTRATOR') ||
        roleCodes.includes('FACULTY_LEADERSHIP_REPRESENTATIVE')
      ) {
        const allowed = isSystemAdmin
          ? await getFaculties()
          : (user?.facultyCodes ?? []).map((code) => ({ code, name: code }));
        allowed.forEach((faculty) =>
          scopes.push({
            publicationScope: 'DEPARTMENT',
            facultyCode: faculty.code,
            value: `DEPARTMENT:${faculty.code}`,
            label: `Khoa ${faculty.name}`,
          }),
        );
      }
      if (isSystemAdmin || roleCodes.includes('MAJOR_HEAD')) {
        const allowed = isSystemAdmin
          ? await getMajors()
          : (user?.majorCodes ?? []).map((code) => ({ code, name: code }));
        allowed.forEach((major) =>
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
    enabled: canRead('CRITERIA'),
  });

  const templatesQuery = useQuery({
    queryKey: ['template-library', includeArchived],
    queryFn: () => listTemplates(includeArchived),
    enabled: canRead('CRITERIA'),
  });

  const visibleTemplates = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('vi');
    return (templatesQuery.data ?? []).filter((template) => {
      if (activeType !== 'ALL' && template.templateType !== activeType) {
        return false;
      }
      return (
        !query || `${template.name} ${template.description}`.toLocaleLowerCase('vi').includes(query)
      );
    });
  }, [activeType, search, templatesQuery.data]);

  const createMutation = useMutation({
    mutationFn: createTemplate,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['template-library'] });
      notification.success('Đã tạo mẫu trong thư viện.');
      setShowCreate(false);
      setName('');
      setDescription('');
    },
    onError: (error) => notifyApiError(error, { fallback: 'Không thể tạo mẫu.' }),
  });

  const copyMutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: CopyTemplateLibraryInput }) =>
      copyTemplate(id, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['template-library'] });
      notification.success('Đã tạo bản sao độc lập.');
      setCopying(null);
    },
    onError: (error) => notifyApiError(error, { fallback: 'Không thể sao chép mẫu.' }),
  });

  const archiveMutation = useMutation({
    mutationFn: archiveTemplate,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['template-library'] });
      notification.success('Đã ẩn mẫu khỏi thư viện dùng chung.');
      setArchiving(null);
    },
    onError: (error) => notifyApiError(error, { fallback: 'Không thể ẩn mẫu.' }),
  });

  const restoreMutation = useMutation({
    mutationFn: restoreTemplate,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['template-library'] });
      notification.success('Đã đưa mẫu trở lại thư viện.');
      setRestoring(null);
    },
    onError: (error) => notifyApiError(error, { fallback: 'Không thể khôi phục mẫu.' }),
  });

  const canManage = canCreate('CRITERIA') && canUpdate('CRITERIA');
  const scopes = scopesQuery.data ?? [];
  const selectedCreateScope = toScope(selectedScope, scopes);
  const selectedCopyScope = toScope(copyScope, scopes);

  const openCreate = () => {
    setSelectedType('CRITERIA');
    setContentText(defaultContent('CRITERIA'));
    setSelectedScope(scopes[0] ? scopeValue(scopes[0]) : '');
    setShowCreate(true);
  };

  const submitCreate = () => {
    if (!name.trim() || !selectedCreateScope) {
      return;
    }
    let content: Record<string, unknown>;
    try {
      const parsed = JSON.parse(contentText) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('object required');
      }
      content = parsed as Record<string, unknown>;
    } catch {
      notification.error('Nội dung mẫu phải là JSON dạng object hợp lệ.');
      return;
    }
    createMutation.mutate({
      ...selectedCreateScope,
      name: name.trim(),
      description: description.trim(),
      templateType: selectedType,
      content,
    });
  };

  const submitCopy = () => {
    if (!copying || !copyName.trim() || !selectedCopyScope) {
      return;
    }
    copyMutation.mutate({
      id: copying.id,
      input: { ...selectedCopyScope, name: copyName.trim() },
    });
  };

  return (
    <main className="bg-drive-bg min-h-dvh pt-20 pb-24 text-slate-900 transition-[padding-left] duration-200 sm:pt-22 sm:pb-28 lg:pb-16 lg:pl-(--sidebar-width)">
      <div className="mx-auto w-full max-w-[1400px] px-3 sm:px-6 lg:px-8">
        <div className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs sm:rounded-[28px] sm:p-6 lg:p-8">
          <PageHeader
            icon={BookOpen}
            title="Thư viện mẫu"
            subtitle="Lưu, sao chép và chia sẻ biểu mẫu theo phạm vi toàn trường, khoa hoặc ngành."
            actions={
              canManage ? (
                <Button
                  type="button"
                  variant="drive-primary"
                  shape="pill"
                  size="pill"
                  onClick={openCreate}
                >
                  <Plus className="size-4" /> Tạo mẫu
                </Button>
              ) : null
            }
          />

          <DriveSurface as="section" className="space-y-4 shadow-2xs">
            <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Loại mẫu">
              {TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={activeType === tab.key}
                  onClick={() => setActiveType(tab.key)}
                  className={`min-h-10 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                    activeType === tab.key
                      ? 'bg-drive-blue-container text-drive-blue-on-container'
                      : 'text-drive-text-muted hover:bg-drive-card'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <label className="focus-within:border-drive-blue focus-within:ring-drive-blue/15 flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full border border-slate-300/80 bg-white px-3 shadow-2xs focus-within:ring-2">
                <Search aria-hidden="true" className="text-drive-text-subtle size-4 shrink-0" />
                <span className="sr-only">Tìm mẫu</span>
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Tìm theo tên hoặc mô tả..."
                  className="text-drive-text-main placeholder:text-drive-text-subtle min-w-0 flex-1 bg-transparent text-sm outline-none"
                />
              </label>
              <label className="text-drive-text-muted flex items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={includeArchived}
                  onChange={(event) => setIncludeArchived(event.target.checked)}
                  className="accent-drive-blue size-4"
                />
                Hiện mẫu đã ẩn
              </label>
            </div>
          </DriveSurface>

          {templatesQuery.isPending ? (
            <p role="status" className="text-drive-text-muted py-10 text-center text-sm">
              Đang tải thư viện mẫu…
            </p>
          ) : templatesQuery.isError ? (
            <div
              role="alert"
              className="bg-drive-surface rounded-2xl border border-slate-200/80 p-5 text-sm shadow-2xs"
            >
              Không thể tải thư viện mẫu. Hãy thử tải lại trang.
            </div>
          ) : visibleTemplates.length === 0 ? (
            <div className="bg-drive-surface rounded-2xl border border-slate-200/80 px-5 py-14 text-center shadow-2xs">
              <FileText aria-hidden="true" className="text-drive-blue mx-auto size-9" />
              <h2 className="mt-3 text-base font-semibold">Chưa có mẫu phù hợp</h2>
              <p className="text-drive-text-muted mx-auto mt-1 max-w-md text-sm">
                {activeType === 'ALL'
                  ? 'Tạo mẫu đầu tiên và chọn phạm vi để chia sẻ với đúng đơn vị.'
                  : TYPE_DESCRIPTIONS[activeType]}
              </p>
              {canManage && (
                <Button
                  type="button"
                  className="mt-4"
                  variant="drive-primary"
                  shape="pill"
                  size="pill"
                  onClick={openCreate}
                >
                  <Plus className="size-4" /> Tạo mẫu
                </Button>
              )}
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {visibleTemplates.map((template) => (
                <article
                  key={template.id}
                  className="group bg-drive-surface hover:bg-drive-card-hover rounded-2xl border border-slate-200/70 p-4 shadow-2xs transition hover:border-slate-300/80 hover:shadow-xs sm:p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-drive-blue text-[11px] font-semibold">
                        {TYPE_LABELS[template.templateType]}
                      </span>
                      <h2 className="mt-1 truncate text-sm font-semibold">{template.name}</h2>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        template.isActive
                          ? 'border border-emerald-200/90 bg-emerald-50 text-emerald-800'
                          : 'bg-drive-card text-drive-text-muted border border-slate-200'
                      }`}
                    >
                      {template.isActive ? 'Đang dùng' : 'Đã ẩn'}
                    </span>
                  </div>
                  <p className="text-drive-text-muted mt-2 line-clamp-2 min-h-10 text-xs">
                    {template.description || TYPE_DESCRIPTIONS[template.templateType]}
                  </p>
                  <div className="text-drive-text-subtle mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px]">
                    <span>{scopeLabel(template)}</span>
                    <span>{new Date(template.updatedAt).toLocaleDateString('vi-VN')}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {canManage && scopes.length > 0 && (
                      <Button
                        type="button"
                        variant="drive-outline"
                        shape="pill"
                        size="pill-sm"
                        onClick={() => {
                          setCopying(template);
                          setCopyName(`${template.name} (bản sao)`);
                          setCopyScope(scopes[0] ? scopeValue(scopes[0]) : '');
                        }}
                      >
                        <Copy className="size-3.5" /> Sao chép
                      </Button>
                    )}
                    {canManage && template.isActive && (
                      <Button
                        type="button"
                        variant="drive-ghost"
                        shape="pill"
                        size="pill-sm"
                        onClick={() => setArchiving(template)}
                      >
                        <Archive className="size-3.5" /> Ẩn mẫu
                      </Button>
                    )}
                    {canManage && !template.isActive && (
                      <Button
                        type="button"
                        variant="drive-outline"
                        shape="pill"
                        size="pill-sm"
                        onClick={() => setRestoring(template)}
                      >
                        <RotateCcw className="size-3.5" /> Khôi phục
                      </Button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      {showCreate && (
        <TemplateDialog
          title="Tạo mẫu mới"
          name={name}
          description={description}
          selectedType={selectedType}
          contentText={contentText}
          selectedScope={selectedScope}
          scopes={scopes}
          busy={createMutation.isPending}
          onNameChange={setName}
          onDescriptionChange={setDescription}
          onTypeChange={(type) => {
            setSelectedType(type);
            setContentText(defaultContent(type));
          }}
          onContentChange={setContentText}
          onScopeChange={setSelectedScope}
          onClose={() => setShowCreate(false)}
          onSubmit={submitCreate}
        />
      )}

      {copying && (
        <TemplateDialog
          title="Sao chép mẫu"
          name={copyName}
          description={copying.description}
          selectedType={copying.templateType}
          selectedScope={copyScope}
          scopes={scopes}
          busy={copyMutation.isPending}
          onNameChange={setCopyName}
          onDescriptionChange={() => undefined}
          onTypeChange={() => undefined}
          onContentChange={() => undefined}
          onScopeChange={setCopyScope}
          onClose={() => setCopying(null)}
          onSubmit={submitCopy}
          copyOnly
        />
      )}

      <ConfirmationModal
        isOpen={Boolean(archiving)}
        onClose={() => setArchiving(null)}
        onConfirm={() => {
          if (archiving) {
            archiveMutation.mutate(archiving.id);
          }
        }}
        title="Ẩn mẫu khỏi thư viện?"
        description={`Mẫu “${archiving?.name ?? ''}” sẽ không còn xuất hiện trong danh sách sử dụng. Bạn có thể khôi phục sau.`}
        confirmText="Ẩn mẫu"
        isLoading={archiveMutation.isPending}
      />
      <ConfirmationModal
        isOpen={Boolean(restoring)}
        onClose={() => setRestoring(null)}
        onConfirm={() => {
          if (restoring) {
            restoreMutation.mutate(restoring.id);
          }
        }}
        title="Khôi phục mẫu?"
        description={`Mẫu “${restoring?.name ?? ''}” sẽ xuất hiện trở lại trong thư viện ở phạm vi của nó.`}
        confirmText="Khôi phục"
        isLoading={restoreMutation.isPending}
      />
    </main>
  );
}
