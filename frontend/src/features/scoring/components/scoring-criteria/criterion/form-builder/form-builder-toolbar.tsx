'use client';

import { Heading, Paperclip, Plus, Rows } from 'lucide-react';
import React from 'react';

export interface FormBuilderToolbarProps {
  onAddQuestion: () => void;
  onAddSection: () => void;
  onAddText: () => void;
  onAddEvidence?: () => void;
  className?: string;
}

export function FormBuilderToolbar({
  className = '',
  onAddEvidence,
  onAddQuestion,
  onAddSection,
  onAddText,
}: FormBuilderToolbarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Công cụ thêm khối biểu mẫu"
      className={`border-line flex items-center gap-1 rounded-xl border bg-white p-1.5 shadow-xs lg:flex-col ${className}`}
    >
      <button
        type="button"
        onClick={onAddQuestion}
        title="Thêm quy tắc chấm điểm"
        aria-label="Thêm quy tắc chấm điểm"
        className="hover:bg-accent/10 hover:text-accent flex size-10 items-center justify-center rounded-lg text-slate-700 transition active:scale-95"
      >
        <Plus className="size-5" />
      </button>

      <button
        type="button"
        onClick={onAddText}
        title="Thêm khối tiêu đề và mô tả"
        aria-label="Thêm khối tiêu đề và mô tả"
        className="hover:bg-accent/10 hover:text-accent flex size-10 items-center justify-center rounded-lg text-slate-700 transition active:scale-95"
      >
        <Heading className="size-4" />
      </button>

      <button
        type="button"
        onClick={onAddSection}
        title="Thêm phần mới (Section)"
        aria-label="Thêm phần mới (Section)"
        className="hover:bg-accent/10 hover:text-accent flex size-10 items-center justify-center rounded-lg text-slate-700 transition active:scale-95"
      >
        <Rows className="size-4" />
      </button>

      {onAddEvidence && (
        <button
          type="button"
          onClick={onAddEvidence}
          title="Thêm hoặc cấu hình tệp minh chứng"
          aria-label="Thêm hoặc cấu hình tệp minh chứng"
          className="hover:bg-accent/10 hover:text-accent flex size-10 items-center justify-center rounded-lg text-slate-700 transition active:scale-95"
        >
          <Paperclip className="size-4" />
        </button>
      )}
    </div>
  );
}

