'use client';

import { ClipboardList, FileText, GraduationCap } from 'lucide-react';

import { Button } from '@/components/ui/button';

import type { TemplateLibraryType } from '../types/template-library.types';

const OPTIONS: Array<{
  type: TemplateLibraryType;
  label: string;
  description: string;
  icon: typeof ClipboardList;
}> = [
  {
    type: 'CRITERIA',
    label: 'Mẫu tiêu chí đánh giá',
    description: 'Thiết lập bộ tiêu chí và thang điểm.',
    icon: ClipboardList,
  },
  {
    type: 'ADMISSION_FORM',
    label: 'Mẫu đơn xét tuyển',
    description: 'Thiết kế bố cục đơn xét tuyển.',
    icon: FileText,
  },
  {
    type: 'STUDENT_DECLARATION',
    label: 'Mẫu kế hoạch học tập',
    description: 'Chỉnh sửa mẫu kế hoạch hiện có mà sinh viên sẽ hoàn thiện.',
    icon: GraduationCap,
  },
];

export function TemplateTypePicker({
  selected,
  onSelect,
  onClose,
  onContinue,
}: {
  selected: TemplateLibraryType;
  onSelect: (type: TemplateLibraryType) => void;
  onClose: () => void;
  onContinue: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
      role="presentation"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="template-type-title"
        className="w-full max-w-2xl space-y-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-7"
      >
        <div>
          <h2 id="template-type-title" className="text-xl font-bold text-slate-900">
            Chọn loại mẫu
          </h2>
          <p className="mt-1 text-sm text-slate-500">Chọn loại để mở đúng trình tạo mẫu.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {OPTIONS.map(({ type, label, description, icon: Icon }) => (
            <button
              key={type}
              type="button"
              aria-pressed={selected === type}
              onClick={() => onSelect(type)}
              className={`min-h-36 rounded-2xl border p-4 text-left transition ${selected === type ? 'border-[#001F5B] bg-blue-50 ring-2 ring-[#001F5B]/15' : 'border-slate-200 hover:border-blue-300 hover:bg-slate-50'}`}
            >
              <span className="grid size-10 place-items-center rounded-xl bg-[#001F5B] text-white">
                <Icon className="size-5" />
              </span>
              <span className="mt-3 block text-sm font-semibold text-slate-900">{label}</span>
              <span className="mt-1 block text-xs leading-5 text-slate-500">{description}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-col-reverse justify-end gap-2 border-t border-slate-200 pt-4 sm:flex-row">
          <Button type="button" variant="drive-outline" shape="pill" size="pill" onClick={onClose}>
            Hủy
          </Button>
          <Button
            type="button"
            variant="drive-primary"
            shape="pill"
            size="pill"
            onClick={onContinue}
          >
            Tạo mẫu
          </Button>
        </div>
      </section>
    </div>
  );
}
