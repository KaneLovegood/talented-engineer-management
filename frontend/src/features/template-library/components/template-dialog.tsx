'use client';

import { Button } from '@/components/ui/button';

import type { TemplateLibraryType } from '../types/template-library.types';

export interface TemplateScopeChoice {
  facultyCode?: string;
  majorCode?: string;
  publicationScope: 'SCHOOL_WIDE' | 'DEPARTMENT' | 'SECTOR';
  value: string;
  label: string;
}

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

function scopeValue(scope: TemplateScopeChoice) {
  if (scope.publicationScope === 'SCHOOL_WIDE') {
    return 'SCHOOL_WIDE';
  }
  return `${scope.publicationScope}:${scope.facultyCode ?? scope.majorCode}`;
}

export function TemplateDialog({
  title,
  name,
  description,
  selectedType,
  contentText,
  selectedScope,
  scopes,
  busy,
  onNameChange,
  onDescriptionChange,
  onTypeChange,
  onContentChange,
  onScopeChange,
  onClose,
  onSubmit,
  copyOnly = false,
}: {
  title: string;
  name: string;
  description: string;
  selectedType: TemplateLibraryType;
  contentText?: string;
  selectedScope: string;
  scopes: TemplateScopeChoice[];
  busy: boolean;
  onNameChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
  onTypeChange: (value: TemplateLibraryType) => void;
  onContentChange: (value: string) => void;
  onScopeChange: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
  copyOnly?: boolean;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="presentation"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <section
        aria-labelledby="template-dialog-title"
        aria-modal="true"
        className="w-full max-w-xl space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_48px_rgba(0,0,0,0.14)] sm:rounded-[28px] sm:p-7"
        role="dialog"
      >
        <div>
          <h2 id="template-dialog-title" className="text-lg font-semibold">
            {title}
          </h2>
          {!copyOnly && (
            <p className="text-drive-text-muted mt-1 text-xs">{TYPE_DESCRIPTIONS[selectedType]}</p>
          )}
        </div>

        {!copyOnly && (
          <label className="block space-y-1.5 text-xs font-semibold">
            Loại mẫu
            <select
              value={selectedType}
              onChange={(event) => onTypeChange(event.target.value as TemplateLibraryType)}
              className="focus:border-drive-blue focus:ring-drive-blue/15 h-10 w-full rounded-xl border border-slate-300/80 bg-white px-3 text-sm font-normal transition outline-none focus:ring-2"
            >
              {TYPE_KEYS.map((type) => (
                <option key={type} value={type}>
                  {TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="block space-y-1.5 text-xs font-semibold">
          Tên mẫu
          <input
            autoFocus
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
            className="focus:border-drive-blue focus:ring-drive-blue/15 h-10 w-full rounded-xl border border-slate-300/80 bg-white px-3 text-sm font-normal transition outline-none focus:ring-2"
            maxLength={200}
          />
        </label>

        {!copyOnly && (
          <label className="block space-y-1.5 text-xs font-semibold">
            Mô tả
            <input
              value={description}
              onChange={(event) => onDescriptionChange(event.target.value)}
              className="focus:border-drive-blue focus:ring-drive-blue/15 h-10 w-full rounded-xl border border-slate-300/80 bg-white px-3 text-sm font-normal transition outline-none focus:ring-2"
              maxLength={1000}
            />
          </label>
        )}

        <label className="block space-y-1.5 text-xs font-semibold">
          Phạm vi lưu mẫu
          <select
            value={selectedScope}
            onChange={(event) => onScopeChange(event.target.value)}
            className="focus:border-drive-blue focus:ring-drive-blue/15 h-10 w-full rounded-xl border border-slate-300/80 bg-white px-3 text-sm font-normal transition outline-none focus:ring-2"
          >
            <option value="" disabled>
              Chọn phạm vi
            </option>
            {scopes.map((scope) => (
              <option key={scope.value} value={scopeValue(scope)}>
                {scope.label}
              </option>
            ))}
          </select>
        </label>

        {!copyOnly && (
          <label className="block space-y-1.5 text-xs font-semibold">
            Cấu hình mẫu (JSON)
            <textarea
              value={contentText}
              onChange={(event) => onContentChange(event.target.value)}
              className="bg-drive-bg focus:border-drive-blue focus:ring-drive-blue/15 min-h-36 w-full rounded-xl border border-slate-300/80 px-3 py-2 font-mono text-xs font-normal transition outline-none focus:ring-2"
              spellCheck={false}
            />
            <span className="text-drive-text-subtle block font-normal">
              Sao chép nội dung từ trình thiết kế hiện có để lưu cấu hình mẫu.
            </span>
          </label>
        )}

        <div className="flex flex-col-reverse justify-end gap-2 border-t border-slate-200/80 pt-4 sm:flex-row">
          <Button
            type="button"
            variant="drive-outline"
            shape="pill"
            size="pill"
            onClick={onClose}
            disabled={busy}
          >
            Hủy
          </Button>
          <Button
            type="button"
            onClick={onSubmit}
            variant="drive-primary"
            shape="pill"
            size="pill"
            disabled={busy || !name.trim() || !selectedScope}
          >
            {busy ? 'Đang lưu…' : copyOnly ? 'Sao chép mẫu' : 'Tạo mẫu'}
          </Button>
        </div>
      </section>
    </div>
  );
}
