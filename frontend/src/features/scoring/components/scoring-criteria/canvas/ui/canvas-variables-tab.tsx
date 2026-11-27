'use client';

import {
  ArrowUpRight,
  CheckCircle2,
  GripVertical,
  HelpCircle,
  Link2,
  Plus,
  Sparkles,
  Tag,
} from 'lucide-react';
import type { DragEvent } from 'react';

import {
  AVAILABLE_FORM_VARIABLES,
  type CanvasDocumentBlock,
  type FormVariableItem,
} from '@/features/admission-cycles/types/application-form-template.types';
import { getBlockDisplayLabel } from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-block-catalog';
import type { AssignableCriterionOption } from '@/features/scoring/components/scoring-criteria/canvas/lib/canvas-types';
import { CRITERION_ASSIGNABLE_BLOCK_TYPES } from '@/features/scoring/components/scoring-criteria/canvas/lib/criterion-assign';
import { cn } from '@/lib/utils';

interface CanvasVariablesTabProps {
  activeBlock: CanvasDocumentBlock | undefined;
  activeVariableCategory: 'ALL' | 'STUDENT' | 'ACHIEVEMENT' | 'SYSTEM';
  assignedByBlock: ReadonlyMap<string, string[]>;
  criteria: AssignableCriterionOption[];
  criteriaMode: boolean;
  draggedCriterionCode: string | null;
  filteredVariables: FormVariableItem[];
  isDraft: boolean;
  onAssignToActiveBlock: (code: string) => void;
  onAutoCreateUnassigned: (criteria: AssignableCriterionOption[]) => void;
  onCategoryChange: (category: 'ALL' | 'STUDENT' | 'ACHIEVEMENT' | 'SYSTEM') => void;
  onCreateBlockForCriterion: (criterion: AssignableCriterionOption) => void;
  onCriterionDragEnd: () => void;
  onCriterionDragStart: (code: string, e: DragEvent) => void;
  onInsertVariable: (variable: FormVariableItem) => void;
  onJumpToCriterion: (code: string) => void;
}

/**
 * Tab gắn tiêu chí (hỗ trợ tự động tạo mục + bấm 1 chạm + kéo thả)
 * hoặc chèn biến tự động (chế độ Thư viện mẫu).
 */
export function CanvasVariablesTab({
  activeBlock,
  activeVariableCategory,
  assignedByBlock,
  criteria,
  criteriaMode,
  draggedCriterionCode,
  filteredVariables,
  isDraft,
  onAssignToActiveBlock,
  onAutoCreateUnassigned,
  onCategoryChange,
  onCreateBlockForCriterion,
  onCriterionDragEnd,
  onCriterionDragStart,
  onInsertVariable,
  onJumpToCriterion,
}: CanvasVariablesTabProps) {
  if (criteriaMode) {
    const assignedCodeSet = new Set<string>();
    for (const codes of assignedByBlock.values()) {
      for (const code of codes) {
        assignedCodeSet.add(code.toUpperCase());
      }
    }
    const unassignedCriteria = criteria.filter(
      (criterion) => !assignedCodeSet.has(criterion.code.toUpperCase()),
    );
    const canAssignToActiveBlock = Boolean(
      activeBlock && CRITERION_ASSIGNABLE_BLOCK_TYPES.includes(activeBlock.type),
    );
    const activeBlockLabel = activeBlock ? getBlockDisplayLabel(activeBlock.type) : null;

    return (
      <div className="space-y-3">
        {isDraft && unassignedCriteria.length > 0 ? (
          <div className="rounded-xl border border-amber-200/90 bg-amber-50/85 p-3 dark:border-amber-800/70 dark:bg-amber-950/40">
            <p className="text-xs font-semibold text-amber-900 dark:text-amber-100">
              Còn {unassignedCriteria.length} tiêu chí chưa có trên tờ đơn
            </p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-amber-800/90 dark:text-amber-200/85">
              Tự động thêm sẵn các dòng tương ứng ngay dưới phần thành tích của tờ đơn.
            </p>
            <button
              type="button"
              onClick={() => onAutoCreateUnassigned(unassignedCriteria)}
              className="bg-drive-blue hover:bg-drive-blue-hover focus-visible:ring-accent/40 mt-2.5 inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold text-white shadow-2xs transition-colors outline-none focus-visible:ring-2"
            >
              <Sparkles className="size-3.5 shrink-0" aria-hidden="true" />
              <span>Tự động tạo mục cho {unassignedCriteria.length} tiêu chí</span>
            </button>
          </div>
        ) : null}

        <div className="border-line/80 bg-surface-1 text-fg-muted rounded-xl border p-2.5 text-[11.5px] leading-relaxed">
          <div className="text-fg flex items-center gap-1.5 font-semibold">
            <Link2 className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>
              {canAssignToActiveBlock && activeBlockLabel
                ? `Đang chọn: ${activeBlockLabel}`
                : 'Cách gắn tiêu chí nhanh'}
            </span>
          </div>
          <p className="mt-1">
            {canAssignToActiveBlock
              ? 'Bấm "+ Gắn vào mục này" ở bên dưới hoặc kéo thả trực tiếp vào dòng mong muốn.'
              : 'Chọn 1 dòng thành tích trên đơn để gắn trực tiếp, hoặc bấm "+ Tạo dòng mới" / kéo thả.'}
          </p>
        </div>

        <div className="max-h-[420px] space-y-2 overflow-y-auto pr-0.5">
          {criteria.length === 0 ? (
            <p className="border-line/70 bg-surface-1 text-fg-muted rounded-xl border p-4 text-center text-xs">
              Bộ tiêu chí này chưa có tiêu chí nào để gắn lên đơn.
            </p>
          ) : null}

          {criteria.map((criterion) => {
            const upper = criterion.code.toUpperCase();
            const isAssigned = assignedCodeSet.has(upper);
            return (
              <div
                key={criterion.code}
                draggable={isDraft}
                onDragStart={(e) => onCriterionDragStart(criterion.code, e)}
                onDragEnd={onCriterionDragEnd}
                title={isDraft ? 'Kéo thả vào dòng tương ứng hoặc dùng nút bấm nhanh' : criterion.name}
                className={cn(
                  'rounded-xl border p-2.5 text-xs transition-all',
                  isDraft && 'cursor-grab active:cursor-grabbing',
                  isAssigned
                    ? 'border-emerald-200/90 bg-emerald-50/60 dark:border-emerald-800/70 dark:bg-emerald-950/35'
                    : 'border-line bg-drive-surface hover:border-emerald-400/70',
                  draggedCriterionCode === criterion.code && 'opacity-50',
                )}
              >
                <div className="flex items-start gap-2">
                  <GripVertical className="text-fg-muted mt-0.5 size-4 shrink-0 opacity-60" />
                  <div className="min-w-0 flex-1">
                    <p className="text-fg leading-snug font-semibold">{criterion.name}</p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
                      {isAssigned ? (
                        <>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
                            <span>Đã gắn</span>
                          </span>
                          <button
                            type="button"
                            draggable={false}
                            onClick={() => onJumpToCriterion(criterion.code)}
                            className="border-line bg-drive-surface text-fg hover:bg-surface-2 inline-flex h-6.5 cursor-pointer items-center gap-0.5 rounded-full border px-2 text-[11px] font-semibold transition-colors"
                          >
                            <span>Đi tới</span>
                            <ArrowUpRight className="size-3 shrink-0" aria-hidden="true" />
                          </button>
                        </>
                      ) : isDraft ? (
                        <button
                          type="button"
                          draggable={false}
                          onClick={() => {
                            if (canAssignToActiveBlock) {
                              onAssignToActiveBlock(criterion.code);
                            } else {
                              onCreateBlockForCriterion(criterion);
                            }
                          }}
                          className={cn(
                            'inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-colors',
                            canAssignToActiveBlock
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400'
                              : 'bg-drive-blue-container text-drive-blue-on-container hover:opacity-90',
                          )}
                        >
                          <Plus className="size-3 shrink-0" aria-hidden="true" />
                          <span>{canAssignToActiveBlock ? 'Gắn vào mục này' : 'Tạo dòng mới'}</span>
                        </button>
                      ) : null}
                    </div>
                  </div>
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
      <div className="border-line bg-surface-1 text-fg-muted rounded-xl border p-2.5 text-[11.5px] leading-relaxed">
        <div className="text-fg flex items-center gap-1.5 font-semibold">
          <HelpCircle className="text-accent size-3.5 shrink-0" />
          <span>Điền thông tin tự động</span>
        </div>
        <p className="mt-1">
          Khi sinh viên nộp đơn, hệ thống tự động điền thông tin thật vào các vị trí có mã{' '}
          <code className="bg-surface-2 text-fg rounded px-1 font-mono text-[10.5px]">
            {'{{tên_biến}}'}
          </code>
          .
        </p>
      </div>

      {/* Bộ lọc nhóm biến */}
      <div className="flex flex-wrap gap-1">
        {(
          [
            { count: AVAILABLE_FORM_VARIABLES.length, id: 'ALL' as const, label: 'Tất cả' },
            { count: 10, id: 'STUDENT' as const, label: 'Sinh viên' },
            { count: 4, id: 'ACHIEVEMENT' as const, label: 'Thành tích' },
            { count: 4, id: 'SYSTEM' as const, label: 'Đợt & Ngày' },
          ] as const
        ).map((cat) => {
          const active = activeVariableCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onCategoryChange(cat.id)}
              className={cn(
                'cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors',
                active
                  ? 'bg-drive-blue-container text-drive-blue-on-container'
                  : 'bg-surface-2 text-fg-muted hover:text-fg',
              )}
            >
              {cat.label} ({cat.count})
            </button>
          );
        })}
      </div>

      {/* Danh sách các biến */}
      <div className="max-h-[400px] space-y-1.5 overflow-y-auto pr-0.5">
        {filteredVariables.map((v) => {
          let badgeTone =
            'border-line bg-surface-1 text-fg hover:border-drive-blue/40 hover:bg-drive-blue-container/35';
          if (v.category === 'ACHIEVEMENT') {
            badgeTone =
              'border-amber-200/80 bg-amber-50/55 text-fg hover:bg-amber-50 dark:border-amber-800/60 dark:bg-amber-950/30 dark:hover:bg-amber-950/50';
          } else if (v.category === 'SYSTEM') {
            badgeTone =
              'border-emerald-200/80 bg-emerald-50/55 text-fg hover:bg-emerald-50 dark:border-emerald-800/60 dark:bg-emerald-950/30 dark:hover:bg-emerald-950/50';
          }

          return (
            <button
              key={v.key}
              type="button"
              onClick={() => onInsertVariable(v)}
              className={cn(
                'group flex w-full cursor-pointer items-center justify-between rounded-xl border p-2.5 text-left text-xs transition-all',
                badgeTone,
              )}
              title={`Bấm để chèn ${v.key} vào vị trí con trỏ hoặc sao chép`}
            >
              <div className="min-w-0 pr-2">
                <div className="flex items-center gap-1.5">
                  <Tag className="text-fg-muted size-3 shrink-0 opacity-70" />
                  <span className="text-fg truncate font-semibold">{v.label}</span>
                </div>
                <div className="text-fg-muted mt-0.5 truncate font-mono text-[10.5px]">
                  {v.key}
                </div>
              </div>
              <span className="bg-drive-surface text-fg group-hover:bg-drive-blue-container group-hover:text-drive-blue-on-container shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold shadow-2xs transition-colors">
                + Chèn
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
