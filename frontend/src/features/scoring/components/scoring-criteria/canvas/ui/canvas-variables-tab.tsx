'use client';

import { ArrowUpRight, CheckCircle2, GripVertical, Link2, Plus, Sparkles, Tag } from 'lucide-react';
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
 * Ngăn gắn tiêu chí (tự động thêm nhanh + bấm 1 chạm + kéo thả)
 * hoặc chèn biến tự động (chế độ Thư viện mẫu), theo nền sáng / tối của người dùng.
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
    const assignedCount = criteria.length - unassignedCriteria.length;
    const progressPercent =
      criteria.length > 0 ? Math.round((assignedCount / criteria.length) * 100) : 100;
    const canAssignToActiveBlock = Boolean(
      activeBlock && CRITERION_ASSIGNABLE_BLOCK_TYPES.includes(activeBlock.type),
    );
    const activeBlockLabel = activeBlock ? getBlockDisplayLabel(activeBlock.type) : null;

    return (
      <div className="space-y-4">
        {/* Tiến độ gắn tiêu chí & nút tạo nhanh */}
        {criteria.length > 0 ? (
          <div className="bg-surface-2/85 rounded-xl p-3.5">
            <div className="flex items-center justify-between gap-2 text-[12px]">
              <span className="text-fg-muted font-medium">Tiến độ gắn tiêu chí</span>
              <span
                className={cn(
                  'font-semibold tabular-nums',
                  unassignedCriteria.length === 0 ? 'text-ok' : 'text-warn',
                )}
              >
                {assignedCount}/{criteria.length}
              </span>
            </div>

            <div className="bg-surface-3 mt-2 h-1.5 w-full overflow-hidden rounded-full">
              <div
                className={cn(
                  'h-full rounded-full transition-[width] duration-300',
                  unassignedCriteria.length === 0 ? 'bg-ok' : 'bg-warn',
                )}
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            {isDraft && unassignedCriteria.length > 0 ? (
              <button
                type="button"
                onClick={() => onAutoCreateUnassigned(unassignedCriteria)}
                className="bg-drive-blue hover:bg-drive-blue-hover text-drive-blue-on focus-visible:ring-accent/40 mt-3 inline-flex h-8.5 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 text-[12.5px] font-semibold transition-colors outline-none focus-visible:ring-2"
              >
                <Sparkles className="size-3.5 shrink-0" aria-hidden="true" />
                <span>Tự động tạo {unassignedCriteria.length} mục chưa gắn</span>
              </button>
            ) : null}
          </div>
        ) : null}

        {/* Gợi ý ngữ cảnh 1 dòng */}
        <div className="text-fg-muted flex items-start gap-2 px-1 text-[12px] leading-relaxed">
          {canAssignToActiveBlock && activeBlockLabel ? (
            <>
              <span aria-hidden="true" className="bg-ok mt-1.5 size-2 shrink-0 rounded-full" />
              <span>
                Đang chọn: <strong className="text-fg font-medium">{activeBlockLabel}</strong> — bấm
                gắn bên dưới hoặc kéo thả trực tiếp.
              </span>
            </>
          ) : (
            <>
              <Link2 className="text-fg-subtle mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span>Kéo thả tiêu chí vào tờ đơn hoặc bấm tạo dòng mới bên dưới.</span>
            </>
          )}
        </div>

        {/* Danh sách tiêu chí */}
        <div className="space-y-1.5">
          {criteria.length === 0 ? (
            <p className="bg-surface-2/70 text-fg-muted rounded-xl p-5 text-center text-[12.5px]">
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
                title={
                  isDraft ? 'Kéo thả vào dòng tương ứng hoặc dùng nút bấm nhanh' : criterion.name
                }
                className={cn(
                  'group rounded-xl px-3 py-2.5 transition-colors duration-150',
                  isDraft && 'cursor-grab active:cursor-grabbing',
                  isAssigned
                    ? 'bg-ok-soft/80 hover:bg-ok-soft'
                    : 'bg-surface-2/65 hover:bg-surface-2',
                  draggedCriterionCode === criterion.code && 'opacity-45',
                )}
              >
                <div className="flex items-start gap-2">
                  <GripVertical
                    className="text-fg-subtle group-hover:text-fg-muted mt-0.5 size-4 shrink-0 transition-colors"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-fg text-[13px] leading-snug font-medium">{criterion.name}</p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      {isAssigned ? (
                        <>
                          <span className="text-ok inline-flex items-center gap-1.5 text-[11.5px] font-medium">
                            <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
                            <span>Đã gắn</span>
                          </span>
                          <button
                            type="button"
                            draggable={false}
                            onClick={() => onJumpToCriterion(criterion.code)}
                            className="text-fg-muted hover:bg-drive-surface hover:text-fg focus-visible:ring-accent/40 inline-flex h-6.5 cursor-pointer items-center gap-1 rounded-md px-2 text-[11.5px] font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none"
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
                            'focus-visible:ring-accent/40 inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg px-2.5 text-[11.5px] font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none',
                            canAssignToActiveBlock
                              ? 'bg-ok text-ok-on hover:opacity-90'
                              : 'bg-drive-blue-container text-drive-blue-on-container hover:opacity-90',
                          )}
                        >
                          <Plus className="size-3.5 shrink-0" aria-hidden="true" />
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
    <div className="space-y-4">
      <p className="text-fg-muted px-1 text-[12px] leading-relaxed">
        Bấm chọn biến để chèn tự động mã{' '}
        <code className="bg-surface-2 text-fg rounded px-1.5 py-0.5 font-mono text-[11px]">
          {'{{tên_biến}}'}
        </code>{' '}
        vào vị trí con trỏ trên tờ đơn.
      </p>

      {/* Bộ lọc nhóm biến */}
      <div className="flex flex-wrap gap-1.5">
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
                'focus-visible:ring-accent/40 cursor-pointer rounded-lg px-2.5 py-1.5 text-[12px] font-medium tabular-nums transition-colors outline-none focus-visible:ring-2',
                active
                  ? 'bg-drive-blue-container text-drive-blue-on-container font-semibold'
                  : 'bg-surface-2 text-fg-muted hover:bg-surface-3/70 hover:text-fg',
              )}
            >
              {cat.label} ({cat.count})
            </button>
          );
        })}
      </div>

      {/* Danh sách các biến */}
      <div className="space-y-1">
        {filteredVariables.map((v) => {
          let tagColor = 'text-drive-blue';
          if (v.category === 'ACHIEVEMENT') {
            tagColor = 'text-warn';
          } else if (v.category === 'SYSTEM') {
            tagColor = 'text-ok';
          }

          return (
            <button
              key={v.key}
              type="button"
              onClick={() => onInsertVariable(v)}
              className="hover:bg-surface-2 active:bg-surface-3/70 focus-visible:ring-accent/40 group flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors duration-150 outline-none focus-visible:ring-2"
              title={`Bấm để chèn ${v.key} vào vị trí con trỏ hoặc sao chép`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Tag className={cn('size-3.5 shrink-0', tagColor)} aria-hidden="true" />
                  <span className="text-fg truncate text-[13px] font-medium">{v.label}</span>
                </div>
                <div className="text-fg-muted mt-0.5 truncate pl-5.5 font-mono text-[11px]">
                  {v.key}
                </div>
              </div>
              <span className="bg-surface-2 text-fg-muted group-hover:bg-drive-blue-container group-hover:text-drive-blue-on-container shrink-0 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors">
                + Chèn
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
