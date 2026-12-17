'use client';

import { Plus, Trash2 } from 'lucide-react';
import React, { useId } from 'react';

import { Button } from '@/components/ui/button';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { StudyPlanFormCell } from '@/features/achievements/components/study-plan-form-cell';
import type { StudyPlanData, StudyPlanItem } from '@/features/achievements/types/achievement.types';
import {
  DEFAULT_STUDY_PLAN_TEMPLATE,
  resolveStudyPlanColumns,
  type StudyPlanTemplateConfig,
} from '@/features/achievements/types/study-plan-template.types';

interface StudyPlanFormProps {
  data: StudyPlanData;
  onChange: (updated: StudyPlanData) => void;
  readOnly?: boolean;
  defaultProgramName?: string;
  defaultAcademicYear?: string;
  defaultCohortCode?: string;
  studentName?: string;
  studentCode?: string;
  showValidationErrors?: boolean;
  templateConfig?: StudyPlanTemplateConfig;
}

export function StudyPlanForm({
  data,
  onChange,
  readOnly = false,
  defaultProgramName = '',
  defaultAcademicYear = '',
  defaultCohortCode = '',
  studentName = '',
  studentCode = '',
  showValidationErrors = false,
  templateConfig: cycleTemplateConfig,
}: StudyPlanFormProps) {
  const instanceId = useId();

  const programName = data.programName || defaultProgramName || 'Chương trình KSTN';
  const academicYear = data.academicYear || defaultAcademicYear || '';
  const cohortCode = data.cohortCode || defaultCohortCode || '';
  const items = data.items || [];
  const templateConfig = data.templateConfig ?? cycleTemplateConfig ?? DEFAULT_STUDY_PLAN_TEMPLATE;
  const columns = resolveStudyPlanColumns(templateConfig);

  const handleFieldChange = <K extends keyof StudyPlanData>(field: K, value: StudyPlanData[K]) => {
    onChange({
      ...data,
      templateConfig,
      programName,
      academicYear,
      cohortCode,
      [field]: value,
    });
  };

  const handleItemChange = (index: number, field: keyof StudyPlanItem, value: string) => {
    const nextItems = [...items];
    const updated = {
      ...nextItems[index],
      [field]: value,
    };
    if (field === 'title') {
      updated.stage = value;
    } else if (field === 'stage') {
      updated.title = value;
    } else if (field === 'goals') {
      updated.description = value;
      updated.title = value.split('\n')[0].slice(0, 80);
      updated.stage = updated.title;
    } else if (field === 'description') {
      updated.goals = value;
    } else if (field === 'startDate') {
      if (updated.endDate && value && value > updated.endDate) {
        updated.endDate = '';
      }
    }
    nextItems[index] = updated;
    onChange({
      ...data,
      templateConfig,
      programName,
      academicYear,
      cohortCode,
      items: nextItems,
    });
  };

  const handleCustomChange = (index: number, colId: string, val: string) => {
    const nextItems = [...items];
    const currentItem = nextItems[index];
    const nextCustom = { ...(currentItem.customValues || {}), [colId]: val };
    nextItems[index] = { ...currentItem, customValues: nextCustom };
    onChange({
      ...data,
      templateConfig,
      programName,
      academicYear,
      cohortCode,
      items: nextItems,
    });
  };

  const handleAddItem = () => {
    const newItem: StudyPlanItem = {
      id: `${instanceId}-${Date.now()}-${items.length + 1}`,
      stage: '',
      title: '',
      goals: '',
      description: '',
      startDate: '',
      endDate: '',
      expectedOutcome: '',
      notes: '',
      customValues: {},
    };
    onChange({
      ...data,
      templateConfig,
      programName,
      academicYear,
      cohortCode,
      items: [...items, newItem],
    });
  };

  const handleDeleteItem = (index: number) => {
    const nextItems = items.filter((_, idx) => idx !== index);
    onChange({
      ...data,
      templateConfig,
      programName,
      academicYear,
      cohortCode,
      items: nextItems,
    });
  };

  const isItemsEmpty = showValidationErrors && items.length === 0;

  const now = new Date();
  const day = String(now.getDate()).padStart(2, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const year = now.getFullYear();

  return (
    <div className="space-y-6">
      {/* Validation alert */}
      {isItemsEmpty && (
        <DismissibleNotice
          role="alert"
          className="animate-in fade-in rounded-xl border border-rose-200 bg-rose-50/90 p-4 text-xs leading-relaxed text-rose-800"
        >
          <p className="font-bold text-rose-900">⚠️ Vui lòng hoàn thiện Kế hoạch học tập:</p>
          <p className="mt-1 text-rose-700">
            Bạn cần nhập ít nhất một nội dung kế hoạch học tập chi tiết trước khi tiếp tục.
          </p>
        </DismissibleNotice>
      )}

      {/* Form Letter Container - Trang A4 */}
      <div
        className="mx-auto max-w-[760px] border border-slate-300 bg-white p-6 text-slate-900 shadow-md sm:max-w-[800px] sm:p-10"
        style={{ fontFamily: '"Times New Roman", Times, serif' }}
      >
        {/* Quốc hiệu & Tiêu ngữ */}
        <div className="text-center">
          <p className="text-xs font-bold tracking-wider text-slate-900 uppercase">
            {templateConfig.countryHeader || DEFAULT_STUDY_PLAN_TEMPLATE.countryHeader}
          </p>
          <p className="mt-0.5 text-xs font-semibold text-slate-700">
            {templateConfig.mottoHeader || DEFAULT_STUDY_PLAN_TEMPLATE.mottoHeader}
          </p>
          <div className="mx-auto my-2 w-32 border-b border-slate-400" />
        </div>

        {/* Tiêu đề văn bản */}
        <div className="mt-5 text-center">
          <h2 className="text-base font-bold tracking-tight text-slate-900 uppercase sm:text-lg">
            {templateConfig.documentTitle}
          </h2>
          <p className="mt-1 text-xs text-slate-500 italic">{templateConfig.documentSubtitle}</p>
        </div>

        {/* Thông tin chung */}
        <div className="mt-6 space-y-3.5 text-xs text-slate-800">
          {/* Chương trình */}
          <div className="flex items-baseline gap-1.5">
            <span className="shrink-0 font-medium text-slate-600">
              {templateConfig.programLabel}
            </span>
            <strong className="font-semibold text-slate-900">{programName}</strong>
            <span className="min-w-[40px] flex-1 border-b border-dotted border-slate-300" />
          </div>

          {/* Năm học & Niên khóa */}
          <div className="grid grid-cols-1 items-baseline gap-3 sm:grid-cols-12">
            <div className="flex items-baseline gap-1.5 sm:col-span-6">
              <span className="shrink-0 font-medium text-slate-600">
                {templateConfig.academicYearLabel}
              </span>
              <strong className="font-semibold text-slate-900">{academicYear || '—'}</strong>
              <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-300" />
            </div>
            <div className="flex items-baseline gap-1.5 sm:col-span-6">
              <span className="shrink-0 font-medium text-slate-600">
                {templateConfig.cohortLabel}
              </span>
              <strong className="font-semibold text-slate-900">{cohortCode || '—'}</strong>
              <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-300" />
            </div>
          </div>

          {/* Sinh viên & MSSV */}
          {(studentName || studentCode) && (
            <div className="grid grid-cols-1 items-baseline gap-3 sm:grid-cols-12">
              <div className="flex items-baseline gap-1.5 sm:col-span-7">
                <span className="shrink-0 font-medium text-slate-600">
                  {templateConfig.studentNameLabel}
                </span>
                <strong className="font-semibold text-slate-900">{studentName || '—'}</strong>
                <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-300" />
              </div>
              <div className="flex items-baseline gap-1.5 sm:col-span-5">
                <span className="shrink-0 font-medium text-slate-600">
                  {templateConfig.studentCodeLabel}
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
              <span className="font-semibold text-slate-800">{templateConfig.goalsHeading}</span>
            </div>
            {readOnly ? (
              <p className="rounded-lg border border-slate-200 bg-slate-50/50 p-3 text-xs leading-relaxed whitespace-pre-line text-slate-800">
                {data.studyGoals || '—'}
              </p>
            ) : (
              <textarea
                rows={2}
                value={data.studyGoals || ''}
                onChange={(e) => handleFieldChange('studyGoals', e.target.value)}
                placeholder={
                  templateConfig.goalsPlaceholder ||
                  'Tóm tắt định hướng học thuật, chuyên sâu chuyên môn, nghiên cứu khoa học hoặc dự án thực tế...'
                }
                className="focus:border-accent focus:ring-accent/20 w-full rounded-lg border border-slate-300 bg-slate-50/30 p-2.5 text-xs text-slate-900 transition outline-none placeholder:text-slate-400 focus:bg-white focus:ring-1"
              />
            )}
          </div>
        </div>

        {/* Bảng Kế hoạch học tập chi tiết */}
        <div className="mt-6">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800">
              {templateConfig.planHeading}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-400 text-left text-xs">
              <thead>
                <tr className="bg-slate-100 text-center font-bold text-slate-800">
                  <th className="w-10 border border-slate-400 p-2 text-center">
                    {templateConfig.indexColumnLabel || 'STT'}
                  </th>
                  {columns.map((col) => (
                    <th
                      key={col.id}
                      className="border border-slate-400 p-2 text-center"
                      style={{ minWidth: col.minWidth || '140px' }}
                    >
                      {col.label}{' '}
                      {!readOnly && col.required && <span className="text-rose-500">*</span>}
                    </th>
                  ))}
                  {!readOnly && (
                    <th className="w-10 border border-slate-400 p-2 text-center">Xóa</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={readOnly ? columns.length + 1 : columns.length + 2}
                      className="border border-slate-400 p-6 text-center text-slate-400 italic"
                    >
                      {readOnly
                        ? templateConfig.emptyTableHint || 'Chưa có thông tin kế hoạch học tập.'
                        : 'Chưa có dòng nào. Nhấn "+ Thêm dòng tiếp theo" ở dưới để bắt đầu lập kế hoạch.'}
                    </td>
                  </tr>
                ) : (
                  items.map((item, index) => (
                    <tr key={item.id || index} className="align-top">
                      <td className="border border-slate-400 p-2 text-center align-top font-medium text-slate-600">
                        {index + 1}
                      </td>
                      {columns.map((col) => (
                        <StudyPlanFormCell
                          key={col.id}
                          item={item}
                          index={index}
                          col={col}
                          readOnly={readOnly}
                          onItemChange={handleItemChange}
                          onCustomChange={handleCustomChange}
                        />
                      ))}
                      {!readOnly && (
                        <td className="border border-slate-400 p-1.5 text-center align-top">
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(index)}
                            title="Xóa dòng"
                            className="mt-1 inline-flex size-6 cursor-pointer items-center justify-center rounded text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {!readOnly && items.length > 0 && (
            <div className="mt-2.5 flex items-center justify-between">
              <span className="text-[11px] text-slate-500 italic">
                * Có thể thêm hoặc xóa bớt các dòng cho phù hợp với kế hoạch học tập cá nhân.
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleAddItem}
                className="text-accent hover:bg-accent/5 hover:text-accent-strong h-6 cursor-pointer text-[11px] font-semibold"
              >
                <Plus className="mr-1 size-3" /> Thêm dòng tiếp theo
              </Button>
            </div>
          )}
        </div>

        {/* Cam kết & Chữ ký */}
        <div className="mt-8 border-t border-slate-300 pt-5">
          <p className="text-xs text-slate-700 italic">{templateConfig.commitment}</p>

          <div className="mt-6 flex justify-end">
            <div className="w-64 text-center text-xs leading-normal">
              <p className="text-slate-600 italic">
                {templateConfig.locationDatePrefix || 'Ngày'} {day} tháng {month} năm {year}
              </p>
              <p className="mt-1 font-bold text-slate-900 uppercase">
                {templateConfig.signerLabel}
              </p>
              <p className="text-[10px] text-slate-500 italic">{templateConfig.signerHint}</p>
              <div className="h-14" />
              <p className="font-semibold text-slate-900">{studentName || '—'}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
