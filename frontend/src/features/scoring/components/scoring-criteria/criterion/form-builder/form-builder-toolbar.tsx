'use client';

import { Plus } from 'lucide-react';
import React from 'react';

export interface FormBuilderToolbarProps {
  onAddQuestion: () => void;
  className?: string;
}

export function FormBuilderToolbar({ className = '', onAddQuestion }: FormBuilderToolbarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Công cụ thêm khối biểu mẫu"
      className={`border-line flex items-center rounded-xl border bg-white p-1.5 shadow-md ${className}`}
    >
      <button
        type="button"
        onClick={onAddQuestion}
        title="Thêm quy tắc"
        aria-label="Thêm quy tắc"
        className="hover:bg-accent/10 hover:text-accent flex size-10 items-center justify-center rounded-lg text-slate-700 transition active:scale-95"
      >
        <Plus className="size-5" />
      </button>
    </div>
  );
}
