'use client';

import { GripVertical, HelpCircle, Link2, Tag } from 'lucide-react';
import type { DragEvent } from 'react';

import {
  AVAILABLE_FORM_VARIABLES,
  type FormVariableItem,
} from '@/features/admission-cycles/types/application-form-template.types';
import type { AssignableCriterionOption } from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-types';

interface CanvasVariablesTabProps {
  activeVariableCategory: 'ALL' | 'STUDENT' | 'ACHIEVEMENT' | 'SYSTEM';
  assignedByBlock: ReadonlyMap<string, string[]>;
  criteria: AssignableCriterionOption[];
  criteriaMode: boolean;
  draggedCriterionCode: string | null;
  filteredVariables: FormVariableItem[];
  isDraft: boolean;
  onCategoryChange: (category: 'ALL' | 'STUDENT' | 'ACHIEVEMENT' | 'SYSTEM') => void;
  onCriterionDragEnd: () => void;
  onCriterionDragStart: (code: string, e: DragEvent) => void;
  onInsertVariable: (variable: FormVariableItem) => void;
}

// Tab gán tiêu chí / biến tự động, tách từ application-form-canvas.tsx.
export function CanvasVariablesTab({
  activeVariableCategory,
  assignedByBlock,
  criteria,
  criteriaMode,
  draggedCriterionCode,
  filteredVariables,
  isDraft,
  onCategoryChange,
  onCriterionDragEnd,
  onCriterionDragStart,
  onInsertVariable,
}: CanvasVariablesTabProps) {
  if (criteriaMode) {
    return (
      <div className="space-y-3">
        <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-2.5 text-[11.5px] leading-relaxed text-slate-700">
          <div className="flex items-center gap-1 font-bold text-emerald-900">
            <Link2 className="size-3.5 shrink-0" />
            <span>Kéo thả tiêu chí vào các trường:</span>
          </div>
          <p className="mt-1">Kéo thả các tiêu chí vào các trường mà bạn muốn nó gán vào.</p>
        </div>

        <div className="max-h-[380px] space-y-2 overflow-y-auto pr-1">
          {criteria.length === 0 && (
            <p className="rounded-lg bg-slate-50 p-3 text-center text-xs text-slate-500">
              Bộ tiêu chí này chưa có tiêu chí nào để gán.
            </p>
          )}
          {criteria.map((criterion) => {
            const upper = criterion.code.toUpperCase();
            const isAssigned = Array.from(assignedByBlock.values()).some((codes) =>
              codes.includes(upper),
            );
            return (
              <div
                key={criterion.code}
                draggable={isDraft}
                onDragStart={(e) => onCriterionDragStart(criterion.code, e)}
                onDragEnd={onCriterionDragEnd}
                title={isDraft ? 'Kéo thả vào trường tương ứng trong lá đơn' : criterion.name}
                className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs transition-all ${
                  isDraft ? 'cursor-grab active:cursor-grabbing' : ''
                } ${
                  isAssigned
                    ? 'border-emerald-200 bg-emerald-50/60'
                    : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/50'
                } ${draggedCriterionCode === criterion.code ? 'opacity-50' : ''}`}
              >
                <GripVertical className="mt-0.5 size-4 shrink-0 text-slate-400" />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-slate-900">{criterion.name}</p>
                  {isAssigned && (
                    <p className="mt-0.5 text-[10.5px] font-semibold text-emerald-700">
                      Đã gán vào đơn
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      <div className="text-accent rounded-xl border border-blue-100 bg-blue-50/70 p-2.5 text-[11.5px] leading-relaxed">
        <div className="flex items-center gap-1 font-bold">
          <HelpCircle className="size-3.5 shrink-0" />
          <span>Cơ chế lấy thông tin tự động:</span>
        </div>
        <p className="mt-1 text-slate-700">
          Khi sinh viên nộp đơn, hệ thống sẽ tự động đối soát và điền thông tin thật của sinh viên
          vào các vị trí chứa mã biến{' '}
          <code className="rounded bg-blue-100 px-1 font-mono text-[10.5px]">{'{{tên_biến}}'}</code>
          .
        </p>
      </div>

      {/* Filter buttons */}
      <div className="flex flex-wrap gap-1">
        <button
          type="button"
          onClick={() => onCategoryChange('ALL')}
          className={`cursor-pointer rounded-md px-2 py-0.5 text-[10.5px] font-semibold ${
            activeVariableCategory === 'ALL'
              ? 'bg-accent text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          Tất cả ({AVAILABLE_FORM_VARIABLES.length})
        </button>
        <button
          type="button"
          onClick={() => onCategoryChange('STUDENT')}
          className={`cursor-pointer rounded-md px-2 py-0.5 text-[10.5px] font-semibold ${
            activeVariableCategory === 'STUDENT'
              ? 'bg-blue-700 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          Sinh viên (10)
        </button>
        <button
          type="button"
          onClick={() => onCategoryChange('ACHIEVEMENT')}
          className={`cursor-pointer rounded-md px-2 py-0.5 text-[10.5px] font-semibold ${
            activeVariableCategory === 'ACHIEVEMENT'
              ? 'bg-amber-700 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          Thành tích (4)
        </button>
        <button
          type="button"
          onClick={() => onCategoryChange('SYSTEM')}
          className={`cursor-pointer rounded-md px-2 py-0.5 text-[10.5px] font-semibold ${
            activeVariableCategory === 'SYSTEM'
              ? 'bg-emerald-700 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          Đợt & Ngày (4)
        </button>
      </div>

      {/* Danh sách các biến */}
      <div className="max-h-[380px] space-y-1.5 overflow-y-auto pr-1">
        {filteredVariables.map((v) => {
          let badgeColor = 'bg-blue-50 border-blue-200 text-blue-900 hover:bg-blue-100';
          if (v.category === 'ACHIEVEMENT') {
            badgeColor = 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100';
          } else if (v.category === 'SYSTEM') {
            badgeColor = 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100';
          }

          return (
            <div
              key={v.key}
              onClick={() => onInsertVariable(v)}
              className={`group flex cursor-pointer items-center justify-between rounded-lg border p-2 text-xs transition-all ${badgeColor}`}
              title={`Click để chèn ${v.key} vào vị trí con trỏ hoặc sao chép`}
            >
              <div className="min-w-0 pr-2">
                <div className="flex items-center gap-1.5">
                  <Tag className="size-3 shrink-0 opacity-60" />
                  <span className="font-bold">{v.label}</span>
                </div>
                <div className="mt-0.5 truncate font-mono text-[10.5px] text-slate-600">
                  {v.key}
                </div>
              </div>
              <span className="group-hover:bg-accent shrink-0 rounded bg-white/80 px-1.5 py-0.5 text-[10px] font-semibold shadow-2xs transition-colors group-hover:text-white">
                + Chèn
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
