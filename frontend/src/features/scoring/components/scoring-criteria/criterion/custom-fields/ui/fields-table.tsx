'use client';

import { ArrowDown, ArrowUp, Edit2, Plus, Settings2, Trash2 } from 'lucide-react';
import React from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import type { AchievementAttributeField } from '@/features/achievements/types/achievement.types';
import { CriterionScoringGroupEditor } from '@/features/scoring/components/scoring-criteria/criterion/criterion-scoring-group-editor';
import type { ScoringGroup } from '@/features/scoring/types/scoring.types';

import { FIELD_TYPE_LABELS } from '../lib/field-key-utils';
import { getScoringRuleSummary } from '../lib/scoring-summary';

interface FieldsTableProps {
  fields: AchievementAttributeField[];
  fieldScoringGroups: Map<string, ScoringGroup>;
  expandedFieldKey: string | null;
  setExpandedFieldKey: (key: string | null) => void;
  onMove: (index: number, direction: 'up' | 'down') => void;
  onDelete: (index: number) => void;
  onEdit: (index: number) => void;
  onToggleScoring: (field: AchievementAttributeField, checked: boolean) => void;
  onScoringGroupChange: (group: ScoringGroup) => void;
  onScoringGroupRemove: (groupId: string) => void;
}

export function CustomFieldsTable({
  expandedFieldKey,
  fieldScoringGroups,
  fields,
  onDelete,
  onEdit,
  onMove,
  onScoringGroupChange,
  onScoringGroupRemove,
  onToggleScoring,
  setExpandedFieldKey,
}: FieldsTableProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-2xs">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            <tr>
              <th scope="col" className="w-12 px-3 py-3 text-center">
                #
              </th>
              <th scope="col" className="min-w-[180px] px-4 py-3">
                Trường thông tin
              </th>
              <th scope="col" className="w-28 px-3 py-3">
                Kiểu dữ liệu
              </th>
              <th scope="col" className="w-24 px-3 py-3 text-center">
                Bắt buộc
              </th>
              <th scope="col" className="min-w-[260px] px-4 py-3">
                Quy tắc tính điểm
              </th>
              <th scope="col" className="w-28 px-3 py-3 text-right">
                Thao tác
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {fields.map((field, index) => {
              const isScoreable = field.type === 'number' || field.type === 'select';
              const scoringGroup = fieldScoringGroups.get(field.key);
              const isScored = Boolean(scoringGroup);
              const isExpanded = expandedFieldKey === field.key;
              const ruleSummary = scoringGroup
                ? getScoringRuleSummary(scoringGroup, field, fields)
                : '';

              return (
                <React.Fragment key={field.key}>
                  <tr className={isExpanded ? 'bg-slate-50/50' : 'bg-surface'}>
                    <td className="px-3 py-3 text-center font-mono text-xs text-slate-400">
                      {index + 1}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-900">{field.label}</span>
                        <span className="font-mono text-[10px] text-slate-400">
                          ({field.key})
                        </span>
                      </div>
                      {field.placeholder ? (
                        <div
                          className="mt-0.5 max-w-[240px] truncate text-[11px] text-slate-400"
                          title={field.placeholder}
                        >
                          Gợi ý: {field.placeholder}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {FIELD_TYPE_LABELS[field.type]}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-center whitespace-nowrap">
                      {field.required ? (
                        <span className="rounded border border-rose-100 bg-rose-50 px-1.5 py-0.5 text-[10px] font-medium text-rose-700">
                          Bắt buộc
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">Tùy chọn</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {!isScoreable ? (
                        <span className="text-[11px] text-slate-300 italic">Không áp dụng</span>
                      ) : !isScored ? (
                        <SimpleTooltip content="Thiết lập quy tắc tính điểm cho trường này">
                          <button
                            type="button"
                            onClick={() => {
                              onToggleScoring(field, true);
                              setExpandedFieldKey(field.key);
                            }}
                            className="inline-flex items-center gap-1 rounded border border-dashed border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:border-slate-500 hover:text-slate-900"
                          >
                            <Plus className="size-3 text-slate-400" />
                            <span>Thiết lập điểm</span>
                          </button>
                        </SimpleTooltip>
                      ) : scoringGroup ? (
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 flex-1 items-center gap-1.5">
                            <span className="shrink-0 rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-800">
                              {scoringGroup.method === 'TIERS'
                                ? 'Mức điểm cố định'
                                : scoringGroup.method === 'LINEAR'
                                  ? 'Mức điểm tăng/giảm'
                                  : 'Bảng tra 2 điều kiện'}
                            </span>
                            <span
                              className="truncate font-mono text-[11px] text-slate-600"
                              title={ruleSummary}
                            >
                              {ruleSummary}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <SimpleTooltip
                              content={
                                isExpanded
                                  ? 'Thu gọn bảng quy tắc'
                                  : 'Mở cấu hình quy tắc tính điểm'
                              }
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedFieldKey(isExpanded ? null : field.key)
                                }
                                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition ${
                                  isExpanded
                                    ? 'border-slate-900 bg-slate-900 text-white'
                                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                                }`}
                              >
                                <Settings2 className="size-3" />
                                <span>{isExpanded ? 'Thu gọn' : 'Chỉnh sửa'}</span>
                              </button>
                            </SimpleTooltip>
                            <SimpleTooltip content="Xóa quy tắc tính điểm này">
                              <button
                                type="button"
                                onClick={() => {
                                  onScoringGroupRemove(scoringGroup.id);
                                  if (isExpanded) {
                                    setExpandedFieldKey(null);
                                  }
                                }}
                                className="grid size-6 place-items-center rounded text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 aria-hidden="true" className="size-3" />
                              </button>
                            </SimpleTooltip>
                          </div>
                        </div>
                      ) : null}
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-0.5">
                        <SimpleTooltip content="Di chuyển trường lên trên">
                          <button
                            type="button"
                            onClick={() => onMove(index, 'up')}
                            disabled={index === 0}
                            className="grid size-6 place-items-center rounded text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-20"
                          >
                            <ArrowUp className="size-3.5" />
                          </button>
                        </SimpleTooltip>
                        <SimpleTooltip content="Di chuyển trường xuống dưới">
                          <button
                            type="button"
                            onClick={() => onMove(index, 'down')}
                            disabled={index === fields.length - 1}
                            className="grid size-6 place-items-center rounded text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-20"
                          >
                            <ArrowDown className="size-3.5" />
                          </button>
                        </SimpleTooltip>
                        <SimpleTooltip content="Chỉnh sửa thông tin trường">
                          <button
                            type="button"
                            onClick={() => onEdit(index)}
                            className="grid size-6 place-items-center rounded text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                          >
                            <Edit2 className="size-3.5" />
                          </button>
                        </SimpleTooltip>
                        <SimpleTooltip content="Xóa trường thông tin này">
                          <button
                            type="button"
                            onClick={() => onDelete(index)}
                            className="grid size-6 place-items-center rounded text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </SimpleTooltip>
                      </div>
                    </td>
                  </tr>
                  {isExpanded && scoringGroup && (
                    <tr className="border-b border-slate-200 bg-slate-50/70">
                      <td colSpan={6} className="p-3 sm:p-4">
                        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
                          <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-slate-900">
                                Thiết lập chi tiết quy tắc tính điểm cho:
                              </span>
                              <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-800">
                                {field.label}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setExpandedFieldKey(null)}
                              className="rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                            >
                              Thu gọn
                            </button>
                          </div>
                          <CriterionScoringGroupEditor
                            field={field}
                            allFields={fields}
                            group={scoringGroup}
                            onChange={onScoringGroupChange}
                            onRemove={() => {
                              onScoringGroupRemove(scoringGroup.id);
                              setExpandedFieldKey(null);
                            }}
                            onDone={() => setExpandedFieldKey(null)}
                          />
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
