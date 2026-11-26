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

import { AnchoredFloatingPortal } from '@/components/ui/anchored-floating-portal';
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
    <div className="relative w-full sm:w-[228px]" ref={dropdownRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className="border-line/80 bg-surface text-fg hover:bg-surface-2/50 focus-visible:border-accent focus-visible:ring-accent/20 disabled:bg-surface-2/70 disabled:text-fg-subtle flex h-12 w-full cursor-pointer items-center justify-between gap-2.5 rounded-md border px-3.5 text-[13px] font-medium transition-colors outline-none focus-visible:ring-2 disabled:cursor-not-allowed"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <SelectedIcon className="text-fg-muted size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{selected.label}</span>
        </span>
        <ChevronDown
          className={`text-fg-subtle size-4 shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      <AnchoredFloatingPortal
        open={isOpen}
        anchorRef={dropdownRef}
        onDismiss={() => setIsOpen(false)}
        align="end"
        matchAnchorWidth
        minWidth={288}
        sideOffset={4}
        maxHeight={460}
        role="listbox"
        aria-label="Loại quy tắc"
        className="border-line/80 bg-surface space-y-0.5 overflow-y-auto overscroll-contain rounded-lg border p-1.5 shadow-[0_4px_16px_rgba(60,64,67,0.18)]"
      >
        <div className="text-fg-subtle px-2.5 py-1 text-xs font-semibold tracking-wide uppercase">
          Loại quy tắc
        </div>
        {QUESTION_TYPES.filter((opt) => opt.type !== 'file').map((opt) => {
          const Icon = opt.icon;
          const isCurrent = opt.id === selected.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="option"
              aria-selected={isCurrent}
              onClick={() => {
                onChange(opt.type, opt.control);
                setIsOpen(false);
              }}
              className={`flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                isCurrent
                  ? 'bg-accent-soft/55 text-accent font-semibold'
                  : 'text-fg hover:bg-surface-2'
              }`}
            >
              <Icon
                className={`size-4 shrink-0 ${isCurrent ? 'text-accent' : 'text-fg-muted'}`}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{opt.label}</div>
                <div className="text-fg-muted truncate text-xs">{opt.description}</div>
              </div>
            </button>
          );
        })}
      </AnchoredFloatingPortal>
    </div>
  );
}
