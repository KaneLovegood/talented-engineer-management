'use client';

import React from 'react';

import { DateInput } from '@/components/ui/date-input';
import type { StudyPlanItem } from '@/features/achievements/types/achievement.types';
import type { StudyPlanColumnConfig } from '@/features/achievements/types/study-plan-template.types';
import { formatStudyPlanTimeRange } from '@/features/achievements/utils/study-plan-date';

interface StudyPlanFormCellProps {
  item: StudyPlanItem;
  index: number;
  col: StudyPlanColumnConfig;
  readOnly: boolean;
  onItemChange: (index: number, field: keyof StudyPlanItem, value: string) => void;
  onCustomChange: (index: number, colId: string, value: string) => void;
}

export function StudyPlanFormCell({
  item,
  index,
  col,
  readOnly,
  onItemChange,
  onCustomChange,
}: StudyPlanFormCellProps) {
  if (col.fieldKey === 'dateRange' || col.type === 'dateRange') {
    const hasDateError = Boolean(
      item.startDate && item.endDate && new Date(item.startDate) > new Date(item.endDate),
    );
    if (readOnly) {
      return (
        <td
          key={col.id}
          className="border border-slate-400 p-2 text-center align-top text-xs whitespace-nowrap text-slate-800"
        >
          {formatStudyPlanTimeRange(item.startDate, item.endDate)}
        </td>
      );
    }
    return (
      <td key={col.id} className="border border-slate-400 p-2 align-top text-xs">
        <div className="space-y-1.5">
          <div>
            <label className="mb-0.5 block text-[10px] font-semibold text-slate-600">Từ ngày</label>
            <DateInput
              size="sm"
              max={item.endDate || undefined}
              value={item.startDate || ''}
              onChange={(val) => onItemChange(index, 'startDate', val)}
              placeholder="dd/mm/yyyy"
              className="border-slate-200 bg-white hover:border-slate-300"
            />
          </div>
          <div>
            <label className="mb-0.5 block text-[10px] font-semibold text-slate-600">
              Đến ngày
            </label>
            <DateInput
              size="sm"
              min={item.startDate || undefined}
              value={item.endDate || ''}
              onChange={(val) => onItemChange(index, 'endDate', val)}
              placeholder="dd/mm/yyyy"
              className="border-slate-200 bg-white hover:border-slate-300"
            />
          </div>
          {hasDateError && (
            <p className="text-[10px] leading-tight font-medium text-rose-600">
              ⚠️ Từ ngày phải ≤ Đến ngày
            </p>
          )}
        </div>
      </td>
    );
  }

  if (col.fieldKey === 'title_description') {
    if (readOnly) {
      return (
        <td key={col.id} className="border border-slate-400 p-2 align-top break-words">
          <div className="space-y-1 leading-relaxed break-words text-slate-900">
            {item.title && item.title !== (item.goals || item.description) && (
              <div className="font-semibold break-words text-slate-800">{item.title}</div>
            )}
            <div className="break-words whitespace-pre-line text-slate-800">
              {item.description || item.goals || item.title || '—'}
            </div>
          </div>
        </td>
      );
    }
    return (
      <td key={col.id} className="border border-slate-400 p-2 align-top break-words">
        <textarea
          rows={4}
          value={item.goals ?? item.description ?? item.title ?? ''}
          onChange={(e) => onItemChange(index, 'goals', e.target.value)}
          placeholder={
            col.placeholder ||
            'Nhập kế hoạch, nội dung chi tiết (môn học trọng tâm, đề tài NCKH, tham gia lab, thực tập...)'
          }
          className="focus:border-accent focus:ring-accent/15 w-full resize-y rounded border border-slate-200 bg-white p-2 text-xs text-slate-900 transition outline-none placeholder:text-slate-400 hover:border-slate-300 focus:ring-1"
        />
      </td>
    );
  }

  if (col.fieldKey === 'expectedOutcome') {
    if (readOnly) {
      return (
        <td key={col.id} className="border border-slate-400 p-2 align-top break-words">
          <div className="leading-relaxed break-words whitespace-pre-line text-slate-900">
            {item.expectedOutcome || '—'}
          </div>
        </td>
      );
    }
    return (
      <td key={col.id} className="border border-slate-400 p-2 align-top break-words">
        <textarea
          rows={4}
          value={item.expectedOutcome}
          onChange={(e) => onItemChange(index, 'expectedOutcome', e.target.value)}
          placeholder={col.placeholder || 'GPA ≥ 3.6, nộp bài báo...'}
          className="focus:border-accent focus:ring-accent/15 w-full resize-y rounded border border-slate-200 bg-white p-1.5 text-xs text-slate-900 transition outline-none placeholder:text-slate-400 hover:border-slate-300 focus:ring-1"
        />
      </td>
    );
  }

  // Custom Column
  const val = item.customValues?.[col.id] ?? (item[col.fieldKey] as string | undefined) ?? '';
  if (readOnly) {
    return (
      <td key={col.id} className="border border-slate-400 p-2 align-top break-words">
        <div className="leading-relaxed break-words whitespace-pre-line text-slate-900">
          {val || '—'}
        </div>
      </td>
    );
  }

  return (
    <td key={col.id} className="border border-slate-400 p-2 align-top break-words">
      {col.type === 'text' ? (
        <input
          type="text"
          value={val}
          onChange={(e) => onCustomChange(index, col.id, e.target.value)}
          placeholder={col.placeholder || `Nhập ${col.label.toLowerCase()}...`}
          className="focus:border-accent focus:ring-accent/15 h-8 w-full rounded border border-slate-200 bg-white px-2 text-xs text-slate-900 transition outline-none placeholder:text-slate-400 hover:border-slate-300 focus:ring-1"
        />
      ) : (
        <textarea
          rows={4}
          value={val}
          onChange={(e) => onCustomChange(index, col.id, e.target.value)}
          placeholder={col.placeholder || `Nhập ${col.label.toLowerCase()}...`}
          className="focus:border-accent focus:ring-accent/15 w-full resize-y rounded border border-slate-200 bg-white p-2 text-xs text-slate-900 transition outline-none placeholder:text-slate-400 hover:border-slate-300 focus:ring-1"
        />
      )}
    </td>
  );
}
