'use client';

import { Plus, X } from 'lucide-react';
import React from 'react';

import type { QuestionControl } from '@/features/scoring/types/scoring.types';

import { GoogleFormUnderlineInput } from './builder/ui/google-form-primitives';

export interface QuestionOptionsEditorProps {
  options: string[];
  control: QuestionControl;
  onChangeOptions: (options: string[]) => void;
  disabled?: boolean;
  isMultiSelect?: boolean;
  allowOther?: boolean;
  onToggleAllowOther?: (allow: boolean) => void;
}

export function QuestionOptionsEditor({
  allowOther = false,
  control,
  disabled = false,
  isMultiSelect = false,
  onChangeOptions,
  onToggleAllowOther,
  options,
}: QuestionOptionsEditorProps) {
  const currentOptions = options.length > 0 ? options : ['Lựa chọn 1'];
  const markerClass = isMultiSelect
    ? 'border-line-strong/65 size-[18px] shrink-0 rounded-[3px] border-2'
    : 'border-line-strong/65 size-[18px] shrink-0 rounded-full border-2';

  const handleOptionChange = (index: number, value: string) => {
    const next = [...currentOptions];
    next[index] = value;
    onChangeOptions(next);
  };

  const handleAddOption = () => {
    const nextLabel = `Lựa chọn ${currentOptions.length + 1}`;
    onChangeOptions([...currentOptions, nextLabel]);
  };

  const handleRemoveOption = (index: number) => {
    if (currentOptions.length <= 1 && !allowOther) {
      return;
    }
    const next = currentOptions.filter((_, i) => i !== index);
    onChangeOptions(next);
  };

  if (control === 'scale') {
    return (
      <div className="border-line/70 bg-surface-2/40 space-y-3 rounded-lg border p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-fg text-xs font-medium">
            Các mốc của thang điểm ({currentOptions.length} mốc)
          </span>
          <button
            type="button"
            disabled={disabled}
            onClick={handleAddOption}
            className="text-accent hover:bg-accent-soft/50 inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            <span>Thêm mốc</span>
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {currentOptions.map((opt, idx) => (
            <div
              key={idx}
              className="border-line/80 bg-surface flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs shadow-2xs"
            >
              <input
                type="text"
                disabled={disabled}
                value={opt}
                onChange={(e) => handleOptionChange(idx, e.target.value)}
                className="text-fg w-16 bg-transparent text-center font-medium outline-none"
              />
              {currentOptions.length > 1 && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => handleRemoveOption(idx)}
                  aria-label={`Xóa mốc ${opt}`}
                  className="text-fg-subtle hover:text-danger cursor-pointer rounded-full p-0.5 transition-colors"
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {currentOptions.map((opt, idx) => (
        <div key={idx} className="group/opt flex items-center gap-3">
          {control === 'dropdown' ? (
            <span className="text-fg-muted w-5 shrink-0 text-right text-xs tabular-nums">
              {idx + 1}.
            </span>
          ) : (
            <span aria-hidden="true" className={markerClass} />
          )}
          <GoogleFormUnderlineInput
            type="text"
            disabled={disabled}
            value={opt}
            onChange={(e) => handleOptionChange(idx, e.target.value)}
            placeholder={`Tùy chọn ${idx + 1}`}
            subtleRestingLine
            className="py-1.5 text-[13px]"
          />
          {(currentOptions.length > 1 || allowOther) && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => handleRemoveOption(idx)}
              title="Xóa lựa chọn này"
              aria-label={`Xóa lựa chọn ${opt || idx + 1}`}
              className="text-fg-subtle hover:bg-surface-2 hover:text-fg flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full opacity-75 transition-all group-focus-within/opt:opacity-100 group-hover/opt:opacity-100"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
      ))}

      {allowOther && (
        <div className="group/opt flex items-center gap-3">
          {control === 'dropdown' ? (
            <span className="text-fg-muted w-5 shrink-0 text-right text-xs tabular-nums">
              {currentOptions.length + 1}.
            </span>
          ) : (
            <span aria-hidden="true" className={markerClass} />
          )}
          <span className="border-line-strong/60 text-fg-subtle flex-1 border-b border-dotted py-1.5 text-[13px]">
            Mục khác...
          </span>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onToggleAllowOther?.(false)}
            title="Xóa mục khác"
            aria-label="Xóa mục khác"
            className="text-fg-subtle hover:bg-surface-2 hover:text-fg flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full opacity-75 transition-all hover:opacity-100"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1.5 text-[13px]">
        {control === 'dropdown' ? (
          <span className="text-fg-subtle w-5 shrink-0 text-right text-xs tabular-nums">
            {currentOptions.length + (allowOther ? 2 : 1)}.
          </span>
        ) : (
          <span aria-hidden="true" className={`${markerClass} opacity-50`} />
        )}
        <button
          type="button"
          disabled={disabled}
          onClick={handleAddOption}
          className="text-fg-subtle hover:border-line-strong/70 hover:text-fg cursor-pointer border-b border-transparent py-0.5 transition-colors"
        >
          Thêm tùy chọn
        </button>
        {!allowOther && onToggleAllowOther && (
          <>
            <span className="text-fg-subtle text-xs">hoặc</span>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onToggleAllowOther(true)}
              className="text-accent hover:bg-accent-soft/45 cursor-pointer rounded px-1.5 py-0.5 font-medium transition-colors"
            >
              thêm &quot;Câu trả lời khác&quot;
            </button>
          </>
        )}
      </div>
    </div>
  );
}
