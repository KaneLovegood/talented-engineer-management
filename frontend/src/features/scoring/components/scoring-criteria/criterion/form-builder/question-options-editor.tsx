'use client';

import { Circle, Plus, Square, X } from 'lucide-react';
import React from 'react';

import type { QuestionControl } from '@/features/scoring/types/scoring.types';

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
  const OptionIcon = isMultiSelect ? Square : Circle;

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
      <div className="border-line space-y-3 rounded-lg border bg-slate-50/70 p-3.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-800">
            Các mốc của thang điểm ({currentOptions.length} mốc)
          </span>
          <button
            type="button"
            disabled={disabled}
            onClick={handleAddOption}
            className="text-accent hover:bg-accent/10 flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition"
          >
            <Plus className="size-3.5" />
            <span>Thêm mốc</span>
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {currentOptions.map((opt, idx) => (
            <div
              key={idx}
              className="border-line flex items-center gap-1.5 rounded-lg border bg-white px-2.5 py-1 text-xs shadow-2xs"
            >
              <input
                type="text"
                disabled={disabled}
                value={opt}
                onChange={(e) => handleOptionChange(idx, e.target.value)}
                className="w-16 bg-transparent text-center font-medium text-slate-900 outline-none"
              />
              {currentOptions.length > 1 && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => handleRemoveOption(idx)}
                  className="rounded p-0.5 text-slate-400 transition hover:text-rose-600"
                >
                  <X className="size-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {currentOptions.map((opt, idx) => (
        <div key={idx} className="group/opt flex items-center gap-2.5">
          <OptionIcon className="size-4 shrink-0 text-slate-400" />
          <input
            type="text"
            disabled={disabled}
            value={opt}
            onChange={(e) => handleOptionChange(idx, e.target.value)}
            placeholder={`Tùy chọn ${idx + 1}`}
            className="hover:border-line focus:border-accent flex-1 border-b border-transparent bg-transparent py-1 text-xs text-slate-900 transition outline-none placeholder:text-slate-400 focus:border-b-2"
          />
          {(currentOptions.length > 1 || allowOther) && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => handleRemoveOption(idx)}
              title="Xóa lựa chọn này"
              className="rounded-full p-1 text-slate-400 opacity-80 transition hover:bg-slate-100 hover:text-slate-700 hover:opacity-100"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      ))}

      {allowOther && (
        <div className="group/opt flex items-center gap-2.5">
          <OptionIcon className="size-4 shrink-0 text-slate-400" />
          <span className="flex-1 py-1 text-xs text-slate-500">Mục khác...</span>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onToggleAllowOther?.(false)}
            title="Xóa mục khác"
            className="rounded-full p-1 text-slate-400 opacity-80 transition hover:bg-slate-100 hover:text-slate-700 hover:opacity-100"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
        <OptionIcon className="size-4 shrink-0 text-slate-300" />
        <button
          type="button"
          disabled={disabled}
          onClick={handleAddOption}
          className="text-slate-500 transition hover:text-slate-900"
        >
          <span>Thêm tùy chọn</span>
        </button>
        {!allowOther && onToggleAllowOther && (
          <>
            <span className="text-slate-400">hoặc</span>
            <button
              type="button"
              disabled={disabled}
              onClick={() => onToggleAllowOther(true)}
              className="font-medium text-blue-600 transition hover:underline"
            >
              thêm &quot;Câu trả lời khác&quot;
            </button>
          </>
        )}
      </div>
    </div>
  );
}
