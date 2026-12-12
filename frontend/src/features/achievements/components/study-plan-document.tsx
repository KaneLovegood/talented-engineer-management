'use client';

import { Plus, Trash2 } from 'lucide-react';
import React from 'react';

import type { StudyPlanData, StudyPlanItem } from '@/features/achievements/types/achievement.types';
import {
  DEFAULT_STUDY_PLAN_TEMPLATE,
  resolveStudyPlanColumns,
  type StudyPlanColumnConfig,
  type StudyPlanTemplateConfig,
} from '@/features/achievements/types/study-plan-template.types';
import { formatStudyPlanTimeRange } from '@/features/achievements/utils/study-plan-date';
import { cn } from '@/lib/utils';

interface StudyPlanDocumentProps {
  fullWidth?: boolean;
  studyPlan: StudyPlanData | null | undefined;
  studentName?: string;
  studentCode?: string;
  submittedAt?: string | null;
  defaultProgramName?: string;
  defaultAcademicYear?: string;
  defaultCohortCode?: string;
  editable?: boolean;
  onTemplateConfigChange?: (config: StudyPlanTemplateConfig) => void;
}

function TemplateText({
  value,
  fallback = '',
  editable,
  onCommit,
  className = '',
}: {
  value?: string;
  fallback?: string;
  editable: boolean;
  onCommit: (value: string) => void;
  className?: string;
}) {
  const display = value || fallback;
  if (!editable) {
    return <span className={className}>{display}</span>;
  }
  return (
    <span
      contentEditable
      suppressContentEditableWarning
      onBlur={(event) => onCommit(event.currentTarget.textContent ?? '')}
      className={`cursor-text rounded-sm transition-colors outline-none hover:bg-blue-50 focus:bg-blue-50 focus:ring-1 focus:ring-blue-400 ${className}`}
    >
      {display}
    </span>
  );
}

function renderCellContent(item: StudyPlanItem, col: StudyPlanColumnConfig) {
  if (col.fieldKey === 'dateRange' || col.type === 'dateRange') {
    return formatStudyPlanTimeRange(item.startDate, item.endDate);
  }
  if (col.fieldKey === 'title_description') {
    return (
      <div className="space-y-1">
        {item.title && item.title !== (item.description || item.goals) && (
          <div className="font-semibold break-words text-slate-900">{item.title}</div>
        )}
        <div className="break-words whitespace-pre-line text-slate-800">
          {item.description || item.goals || item.title || '—'}
        </div>
      </div>
    );
  }
  if (col.fieldKey === 'expectedOutcome') {
    return (
      <div className="break-words whitespace-pre-line text-slate-900">
        {item.expectedOutcome || '—'}
      </div>
    );
  }
  const customVal = item.customValues?.[col.id] ?? (item[col.fieldKey] as string | undefined);
  return <div className="break-words whitespace-pre-line text-slate-900">{customVal || '—'}</div>;
}

export function StudyPlanDocument({
  fullWidth = false,
  studyPlan,
  studentName = '',
  studentCode = '',
  submittedAt,
  defaultProgramName = '',
  defaultAcademicYear = '',
  defaultCohortCode = '',
  editable = false,
  onTemplateConfigChange,
}: StudyPlanDocumentProps) {
  const programName = studyPlan?.programName || defaultProgramName || 'Chương trình KSTN';
  const academicYear = studyPlan?.academicYear || defaultAcademicYear || '';
  const cohortCode = studyPlan?.cohortCode || defaultCohortCode || '';
  const items = studyPlan?.items || [];
  const studyGoals = studyPlan?.studyGoals?.trim();
  const template = studyPlan?.templateConfig ?? DEFAULT_STUDY_PLAN_TEMPLATE;
  const columns = resolveStudyPlanColumns(template);
  // Keep the standard table in view. Extra columns can scroll within the editor.
  const tableMinWidth =
    fullWidth && columns.length > 3 ? `${2.5 + columns.length * 5.5}rem` : undefined;

  const templateText = (
    key: keyof StudyPlanTemplateConfig,
    fallback?: string,
    className?: string,
  ) => (
    <TemplateText
      value={(template[key] as string | undefined) ?? fallback}
      fallback={fallback}
      editable={editable}
      className={className}
      onCommit={(value) => onTemplateConfigChange?.({ ...template, [key]: value })}
    />
  );

  const handleAddColumn = () => {
    const colId = `col_${Date.now()}`;
    const newCol: StudyPlanColumnConfig = {
      id: colId,
      label: `Cột ${columns.length + 1}`,
      fieldKey: colId,
      type: 'textarea',
      placeholder: 'Nhập nội dung...',
      minWidth: '150px',
      required: false,
    };
    onTemplateConfigChange?.({
      ...template,
      columns: [...columns, newCol],
    });
  };

  const handleRemoveColumn = (colId: string) => {
    if (columns.length <= 1) {
      return;
    }
    const nextCols = columns.filter((col) => col.id !== colId);
    onTemplateConfigChange?.({
      ...template,
      columns: nextCols,
    });
  };

  const handleUpdateColumnLabel = (colId: string, nextLabel: string) => {
    const nextCols = columns.map((col) => (col.id === colId ? { ...col, label: nextLabel } : col));
    const syncLegacy: Partial<StudyPlanTemplateConfig> = {};
    const foundDate = nextCols.find((c) => c.id === 'date' || c.fieldKey === 'dateRange');
    if (foundDate) {
      syncLegacy.dateColumnLabel = foundDate.label;
    }
    const foundPlan = nextCols.find((c) => c.id === 'plan' || c.fieldKey === 'title_description');
    if (foundPlan) {
      syncLegacy.planColumnLabel = foundPlan.label;
    }
    const foundOutcome = nextCols.find(
      (c) => c.id === 'outcome' || c.fieldKey === 'expectedOutcome',
    );
    if (foundOutcome) {
      syncLegacy.outcomeColumnLabel = foundOutcome.label;
    }

    onTemplateConfigChange?.({
      ...template,
      ...syncLegacy,
      columns: nextCols,
    });
  };

  const handleCycleColumnType = (colId: string) => {
    const types: Array<'textarea' | 'text' | 'dateRange'> = ['textarea', 'text', 'dateRange'];
    const nextCols = columns.map((col) => {
      if (col.id !== colId) {
        return col;
      }
      const nextType = types[(types.indexOf(col.type) + 1) % types.length];
      return { ...col, type: nextType };
    });
    onTemplateConfigChange?.({
      ...template,
      columns: nextCols,
    });
  };

  const dateObj = submittedAt ? new Date(submittedAt) : new Date();
  const day = String(dateObj.getDate()).padStart(2, '0');
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const year = dateObj.getFullYear();

  return (
    <article
      id="kstn-study-plan-document"
      spellCheck={false}
      className={cn(
        'kstn-a4-paper @container mx-auto w-full bg-white text-slate-900 shadow-xl print:m-0 print:w-full print:max-w-none print:rounded-none print:border-none print:p-0 print:shadow-none',
        fullWidth
          ? 'kstn-paper-light rounded-sm border border-slate-300 p-4 wrap-anywhere sm:p-8 lg:p-10'
          : 'min-h-[1123px] max-w-[794px] p-6 sm:p-10',
      )}
      style={{
        boxSizing: 'border-box',
        fontFamily: '"Times New Roman", Times, serif',
      }}
    >
      {/* Quốc hiệu & Tiêu ngữ */}
      <div className="text-center">
        <p className="text-xs font-bold tracking-wider text-slate-900 uppercase">
          {templateText('countryHeader', DEFAULT_STUDY_PLAN_TEMPLATE.countryHeader)}
        </p>
        <p className="mt-0.5 text-xs font-semibold text-slate-700">
          {templateText('mottoHeader', DEFAULT_STUDY_PLAN_TEMPLATE.mottoHeader)}
        </p>
        <div className="mx-auto my-2 w-32 border-b border-slate-400" />
      </div>

      {/* Tiêu đề văn bản */}
      <div className="mt-4 text-center">
        <h2 className="text-base font-bold tracking-tight text-slate-900 uppercase sm:text-lg">
          {templateText('documentTitle')}
        </h2>
        <p className="mt-1 text-xs text-slate-500 italic">{templateText('documentSubtitle')}</p>
      </div>

      {/* Thông tin chung dạng văn bản có đường chấm dotted */}
      <div className="mt-5 space-y-3 text-xs text-slate-800">
        {/* Chương trình */}
        <div className="flex items-baseline gap-1.5">
          <span className="max-w-1/2 shrink-0 font-medium text-slate-600">
            {templateText('programLabel')}
          </span>
          <strong className="font-semibold text-slate-900">{programName}</strong>
          <span className="hidden min-w-[40px] flex-1 border-b border-dotted border-slate-300 @min-[24rem]:block" />
        </div>

        {/* Năm học & Niên khóa */}
        <div className="grid grid-cols-1 items-baseline gap-3 @min-[32rem]:grid-cols-2">
          <div className="flex items-baseline gap-1.5">
            <span className="max-w-1/2 shrink-0 font-medium text-slate-600">
              {templateText('academicYearLabel')}
            </span>
            <strong className="font-semibold text-slate-900">{academicYear || '—'}</strong>
            <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-300" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="max-w-1/2 shrink-0 font-medium text-slate-600">
              {templateText('cohortLabel')}
            </span>
            <strong className="font-semibold text-slate-900">{cohortCode || '—'}</strong>
            <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-300" />
          </div>
        </div>

        {/* Sinh viên & MSSV */}
        {(studentName || studentCode) && (
          <div className="grid grid-cols-1 items-baseline gap-3 @min-[32rem]:grid-cols-[7fr_5fr]">
            <div className="flex items-baseline gap-1.5">
              <span className="max-w-1/2 shrink-0 font-medium text-slate-600">
                {templateText('studentNameLabel')}
              </span>
              <strong className="font-semibold text-slate-900">{studentName || '—'}</strong>
              <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-300" />
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="max-w-1/2 shrink-0 font-medium text-slate-600">
                {templateText('studentCodeLabel')}
              </span>
              <strong className="font-mono font-semibold text-slate-900">
                {studentCode || '—'}
              </strong>
              <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-300" />
            </div>
          </div>
        )}

        {/* Mục tiêu học thuật chung */}
        <div className="pt-2">
          <div className="mb-1.5 flex items-baseline gap-1.5">
            <span className="font-semibold text-slate-800">{templateText('goalsHeading')}</span>
          </div>
          <div className="min-h-[44px] rounded-lg border border-slate-200 bg-slate-50/50 p-3 text-xs leading-relaxed whitespace-pre-line text-slate-800">
            {editable && !studyGoals ? (
              <TemplateText
                value={template.goalsPlaceholder || DEFAULT_STUDY_PLAN_TEMPLATE.goalsPlaceholder}
                fallback={DEFAULT_STUDY_PLAN_TEMPLATE.goalsPlaceholder}
                editable={editable}
                onCommit={(val) => onTemplateConfigChange?.({ ...template, goalsPlaceholder: val })}
              />
            ) : (
              studyGoals || '—'
            )}
          </div>
        </div>
      </div>

      {/* Bảng Kế hoạch học tập chi tiết */}
      <div className="mt-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-800">
            {templateText('planHeading')}
          </span>
          {editable && (
            <button
              type="button"
              onClick={handleAddColumn}
              className="text-accent hover:bg-accent/10 border-accent/40 inline-flex cursor-pointer items-center gap-1 rounded-md border border-dashed px-2 py-0.5 text-[11px] font-semibold transition"
            >
              <Plus className="size-3" />
              Thêm cột vào bảng
            </button>
          )}
        </div>

        <div className={tableMinWidth ? 'overflow-x-auto print:overflow-visible' : undefined}>
          <table
            className="w-full table-fixed border-collapse border border-slate-400 text-left text-xs print:min-w-0! @max-[28rem]:[&_td]:px-1 @max-[28rem]:[&_th]:px-1"
            style={{ minWidth: tableMinWidth }}
          >
            <thead className="[&_th]:wrap-anywhere [&_th]:whitespace-normal!">
              <tr className="bg-slate-100 text-center font-bold text-slate-800">
                <th className="w-8 border border-slate-400 p-2 text-center @min-[20rem]:w-10">
                  {templateText('indexColumnLabel', DEFAULT_STUDY_PLAN_TEMPLATE.indexColumnLabel)}
                </th>
                {columns.map((col) => {
                  const isDateCol = col.fieldKey === 'dateRange' || col.type === 'dateRange';
                  const isPlanCol = col.fieldKey === 'title_description' || col.id === 'plan';
                  const widthClass =
                    columns.length === 3 && isDateCol
                      ? 'w-[4.25rem] @min-[20rem]:w-[22%]'
                      : columns.length === 3 && isPlanCol
                        ? '@min-[20rem]:w-[44%]'
                        : isDateCol
                          ? 'w-[20%]'
                          : undefined;
                  return (
                    <th
                      key={col.id}
                      className={cn('border border-slate-400 p-2 text-center', widthClass)}
                    >
                      <div className="group relative flex flex-wrap items-center justify-center gap-1">
                        <TemplateText
                          value={col.label}
                          editable={editable}
                          onCommit={(val) => handleUpdateColumnLabel(col.id, val)}
                        />
                        {editable && (
                          <div className="inline-flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => handleCycleColumnType(col.id)}
                              title={`Kiểu: ${col.type === 'dateRange' ? 'Khoảng ngày' : col.type === 'text' ? 'Văn bản ngắn' : 'Văn bản nhiều dòng'}. Nhấn để đổi kiểu nhập.`}
                              className="cursor-pointer rounded bg-slate-200/80 px-1 py-0.5 text-[9px] font-normal text-slate-600 transition hover:bg-slate-300"
                            >
                              {col.type === 'dateRange'
                                ? 'Ngày'
                                : col.type === 'text'
                                  ? 'Text'
                                  : 'Mô tả'}
                            </button>
                            {columns.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveColumn(col.id)}
                                title={`Xóa cột "${col.label}"`}
                                className="cursor-pointer rounded p-0.5 text-slate-400 transition hover:bg-rose-100 hover:text-rose-600"
                              >
                                <Trash2 className="size-3" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length + 1}
                    className="border border-slate-400 p-6 text-center text-slate-400 italic"
                  >
                    {templateText('emptyTableHint', DEFAULT_STUDY_PLAN_TEMPLATE.emptyTableHint)}
                  </td>
                </tr>
              ) : (
                items.map((item, index) => (
                  <tr key={item.id || index} className="align-top">
                    <td className="border border-slate-400 p-2 text-center align-top font-medium text-slate-600">
                      {index + 1}
                    </td>
                    {columns.map((col) => (
                      <td
                        key={col.id}
                        className={`border border-slate-400 p-2 align-top text-xs break-words ${
                          col.fieldKey === 'dateRange' || col.type === 'dateRange'
                            ? 'text-center text-slate-800'
                            : 'text-slate-900'
                        }`}
                      >
                        {renderCellContent(item, col)}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Cam kết & Chữ ký Người lập kế hoạch */}
      <div className="mt-6 border-t border-slate-300 pt-4">
        <p className="text-xs text-slate-700 italic">{templateText('commitment')}</p>

        <div className="mt-5 flex justify-end">
          <div className="w-64 text-center text-xs leading-normal">
            <p className="text-slate-600 italic">
              {templateText('locationDatePrefix', DEFAULT_STUDY_PLAN_TEMPLATE.locationDatePrefix)}{' '}
              {day} tháng {month} năm {year}
            </p>
            <p className="mt-1 font-bold text-slate-900 uppercase">{templateText('signerLabel')}</p>
            <p className="text-[10px] text-slate-500 italic">{templateText('signerHint')}</p>
            <div className="h-10" />
            <p className="font-semibold text-slate-900">{studentName || '—'}</p>
          </div>
        </div>
      </div>
    </article>
  );
}
