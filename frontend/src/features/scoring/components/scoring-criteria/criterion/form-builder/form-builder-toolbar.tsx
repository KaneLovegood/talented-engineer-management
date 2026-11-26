'use client';

import { CirclePlus } from 'lucide-react';
import React from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export interface FormBuilderToolbarProps {
  onAddQuestion: () => void;
  className?: string;
}

export function FormBuilderToolbar({ className = '', onAddQuestion }: FormBuilderToolbarProps) {
  return (
    <div
      role="toolbar"
      aria-label="Công cụ thêm khối biểu mẫu"
      className={cn(
        'border-line/70 bg-surface inline-flex flex-row items-center gap-1 rounded-lg border p-1.5 shadow-[0_2px_6px_rgba(60,64,67,0.16),0_1px_2px_rgba(60,64,67,0.1)] lg:flex-col dark:shadow-[0_4px_14px_rgba(0,0,0,0.45)]',
        className,
      )}
    >
      <SimpleTooltip content="Thêm quy tắc" side="right">
        <button
          type="button"
          onClick={onAddQuestion}
          aria-label="Thêm quy tắc"
          className="text-fg-muted hover:bg-surface-2 hover:text-accent focus-visible:ring-accent/40 flex size-9 cursor-pointer items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 active:scale-95"
        >
          <CirclePlus className="size-5 stroke-[1.85]" aria-hidden="true" />
        </button>
      </SimpleTooltip>
    </div>
  );
}
