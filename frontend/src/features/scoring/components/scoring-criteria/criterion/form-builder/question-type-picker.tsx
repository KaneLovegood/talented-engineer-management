'use client';

import {
  AlignLeft,
  Calendar,
  CheckCircle2,
  ChevronDown,
  CloudUpload,
  Hash,
  ListFilter,
  SlidersHorizontal,
  Type,
} from 'lucide-react';
import React, { useRef, useState } from 'react';

import type { AttributeFieldType } from '@/features/achievements/types/achievement.types';
import type { QuestionControl } from '@/features/scoring/types/scoring.types';

export interface QuestionTypeOption {
  id: string;
  label: string;
  type: AttributeFieldType;
  control: QuestionControl;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
}

export const QUESTION_TYPES: QuestionTypeOption[] = [
  {
    id: 'text',
    label: 'Trả lời ngắn',
    type: 'text',
    control: 'default',
    icon: Type,
    description: 'Một dòng văn bản ngắn',
  },
  {
    id: 'textarea',
    label: 'Đoạn văn',
    type: 'textarea',
    control: 'default',
    icon: AlignLeft,
    description: 'Văn bản nhiều dòng',
  },
  {
    id: 'number',
    label: 'Số',
    type: 'number',
    control: 'default',
    icon: Hash,
    description: 'Điểm số, số tín chỉ, chỉ số định lượng',
  },
  {
    id: 'select_radio',
    label: 'Trắc nghiệm',
    type: 'select',
    control: 'radio',
    icon: CheckCircle2,
    description: 'Chọn 1 phương án bằng nút tròn',
  },
  {
    id: 'select_dropdown',
    label: 'Danh sách thả xuống',
    type: 'select',
    control: 'dropdown',
    icon: ListFilter,
    description: 'Menu thả xuống chọn 1 mục',
  },
  {
    id: 'select_scale',
    label: 'Thang điểm',
    type: 'select',
    control: 'scale',
    icon: SlidersHorizontal,
    description: 'Thang đo các mức lựa chọn',
  },
  {
    id: 'file',
    label: 'Tải tệp lên',
    type: 'file',
    control: 'default',
    icon: CloudUpload,
    description: 'Tải lên tài liệu, hình ảnh, minh chứng',
  },
  {
    id: 'date',
    label: 'Ngày tháng',
    type: 'date',
    control: 'default',
    icon: Calendar,
    description: 'Ngày cấp, ngày hoàn thành',
  },
];

export function getQuestionTypeOption(
  type: AttributeFieldType,
  control: QuestionControl = 'default',
): QuestionTypeOption {
  if (type === 'select') {
    if (control === 'scale') {
      return QUESTION_TYPES.find((q) => q.id === 'select_scale')!;
    }
    if (control === 'dropdown') {
      return QUESTION_TYPES.find((q) => q.id === 'select_dropdown')!;
    }
    return QUESTION_TYPES.find((q) => q.id === 'select_radio')!;
  }
  return QUESTION_TYPES.find((q) => q.type === type) || QUESTION_TYPES[0];
}

export interface QuestionTypePickerProps {
  currentType: AttributeFieldType;
  currentControl?: QuestionControl;
  onChange: (type: AttributeFieldType, control: QuestionControl) => void;
  disabled?: boolean;
}

export function QuestionTypePicker({
  currentControl = 'default',
  currentType,
  disabled = false,
  onChange,
}: QuestionTypePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const selected = getQuestionTypeOption(currentType, currentControl);
  const SelectedIcon = selected.icon;

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        className="border-line focus:border-accent focus:ring-accent/15 flex h-9.5 items-center gap-2 rounded-lg border bg-white px-3 text-xs font-medium text-slate-900 transition hover:border-slate-300 focus:ring-1 disabled:cursor-not-allowed disabled:bg-slate-100"
      >
        <SelectedIcon className="text-accent size-3.5" />
        <span>{selected.label}</span>
        <ChevronDown className="ml-1 size-3.5 text-slate-400" />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="border-line absolute right-0 z-50 mt-1 w-64 rounded-xl border bg-white p-1.5 shadow-lg">
            <div className="px-2 py-1 text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
              Loại quy tắc
            </div>
            {QUESTION_TYPES.filter((opt) => opt.type !== 'file').map((opt) => {
              const Icon = opt.icon;
              const isCurrent = opt.id === selected.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onChange(opt.type, opt.control);
                    setIsOpen(false);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                    isCurrent
                      ? 'bg-accent/10 text-accent font-semibold'
                      : 'text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <Icon className={`size-4 ${isCurrent ? 'text-accent' : 'text-slate-400'}`} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{opt.label}</div>
                    <div className="truncate text-[10px] text-slate-500">{opt.description}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
