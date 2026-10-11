'use client';

import { Grid3X3, Settings2, Trash2 } from 'lucide-react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import { CriterionScoringGroupEditor } from '@/features/scoring/components/scoring-criteria/criterion/criterion-scoring-group-editor';
import type { ScoringGroup } from '@/features/scoring/types/scoring.types';

interface MatrixGroupsSectionProps {
  fields: AchievementAttributeField[];
  matrixGroups: ScoringGroup[];
  expandedMatrixId: string | null;
  setExpandedMatrixId: (id: string | null) => void;
  onScoringGroupChange: (group: ScoringGroup) => void;
  onScoringGroupRemove: (groupId: string) => void;
}

export function MatrixGroupsSection({
  expandedMatrixId,
  fields,
  matrixGroups,
  onScoringGroupChange,
  onScoringGroupRemove,
  setExpandedMatrixId,
}: MatrixGroupsSectionProps) {
  if (matrixGroups.length === 0) {
    return null;
  }
  return (
    <div className="space-y-2.5 pt-2">
      <div className="flex items-center gap-2">
        <Grid3X3 className="size-3.5 text-slate-700" />
        <h5 className="text-xs font-bold tracking-wider text-slate-700 uppercase">
          Quy tắc ma trận phối hợp 2 trường ({matrixGroups.length})
        </h5>
      </div>
      <div className="space-y-3">
        {matrixGroups.map((mg) => {
          const pField = fields.find((f) => f.key === mg.fieldKey) ?? {
            key: mg.fieldKey,
            label: mg.fieldKey,
            type: 'select',
          };
          const sField = fields.find((f) => f.key === mg.secondaryFieldKey);
          const isExpanded = expandedMatrixId === mg.id;

          return (
            <div
              key={mg.id}
              className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-2xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/60 p-3 sm:px-4">
                <div className="flex items-center gap-2">
                  <span className="rounded border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-bold text-slate-800">
                    {pField.label} × {sField?.label ?? mg.secondaryFieldKey ?? 'Chưa chọn'}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">
                    ({(mg.matrix ?? []).length} ô điểm)
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <SimpleTooltip
                    content={isExpanded ? 'Thu gọn bảng ma trận' : 'Mở bảng chỉnh sửa ma trận'}
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedMatrixId(isExpanded ? null : mg.id)}
                      className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium transition ${
                        isExpanded
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      <Settings2 className="size-3" />
                      <span>{isExpanded ? 'Thu gọn' : 'Chỉnh sửa ma trận'}</span>
                    </button>
                  </SimpleTooltip>
                  <SimpleTooltip content="Xóa ma trận này">
                    <button
                      type="button"
                      onClick={() => {
                        onScoringGroupRemove(mg.id);
                        if (isExpanded) {
                          setExpandedMatrixId(null);
                        }
                      }}
                      className="grid size-7 place-items-center rounded text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </SimpleTooltip>
                </div>
              </div>
              {isExpanded && (
                <div className="p-4">
                  <CriterionScoringGroupEditor
                    field={pField}
                    allFields={fields}
                    group={mg}
                    onChange={onScoringGroupChange}
                    onRemove={() => {
                      onScoringGroupRemove(mg.id);
                      setExpandedMatrixId(null);
                    }}
                    onDone={() => setExpandedMatrixId(null)}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
