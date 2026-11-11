'use client';

import React from 'react';

import type { StudyPlanData } from '@/features/achievements/types/achievement.types';
import {
  DEFAULT_STUDY_PLAN_TEMPLATE,
  type StudyPlanTemplateConfig,
} from '@/features/achievements/types/study-plan-template.types';
import { formatStudyPlanTimeRange } from '@/features/achievements/utils/study-plan-date';

interface StudyPlanDocumentProps {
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
  editable,
  onCommit,
}: {
  value: string;
  editable: boolean;
  onCommit: (value: string) => void;
}) {
  if (!editable) {
    return <>{value}</>;
  }
  return (
    <span
      contentEditable
      suppressContentEditableWarning
      onBlur={(event) => onCommit(event.currentTarget.textContent ?? '')}
      className="rounded-sm outline-none hover:bg-blue-50 focus:bg-blue-50 focus:ring-1 focus:ring-blue-400"
    >
      {value}
    </span>
  );
}

export function StudyPlanDocument({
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
  const templateText = (key: keyof StudyPlanTemplateConfig) => (
    <TemplateText
      value={template[key]}
      editable={editable}
      onCommit={(value) => onTemplateConfigChange?.({ ...template, [key]: value })}
    />
  );

  const dateObj = submittedAt ? new Date(submittedAt) : new Date();
  const day = String(dateObj.getDate()).padStart(2, '0');
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const year = dateObj.getFullYear();

  return (
    <article
      id="kstn-study-plan-document"
      spellCheck={false}
      className="kstn-a4-paper mx-auto w-full max-w-[794px] bg-white p-6 text-slate-900 shadow-xl sm:p-10 print:m-0 print:w-full print:max-w-none print:rounded-none print:border-none print:p-0 print:shadow-none"
      style={{
        boxSizing: 'border-box',
        fontFamily: '"Times New Roman", Times, serif',
        minHeight: '1123px',
      }}
    >
      {/* Quốc hiệu & Tiêu ngữ */}
      <div className="text-center">
        <p className="text-xs font-bold tracking-wider text-slate-900 uppercase">
          CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
        </p>
        <p className="mt-0.5 text-xs font-semibold text-slate-700">Độc lập – Tự do – Hạnh phúc</p>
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
          <span className="shrink-0 font-medium text-slate-600">
            {templateText('programLabel')}
          </span>
          <strong className="font-semibold text-slate-900">{programName}</strong>
          <span className="min-w-[40px] flex-1 border-b border-dotted border-slate-300" />
        </div>

        {/* Năm học & Niên khóa */}
        <div className="grid grid-cols-1 items-baseline gap-3 sm:grid-cols-12">
          <div className="flex items-baseline gap-1.5 sm:col-span-6">
            <span className="shrink-0 font-medium text-slate-600">
              {templateText('academicYearLabel')}
            </span>
            <strong className="font-semibold text-slate-900">{academicYear || '—'}</strong>
            <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-300" />
          </div>
          <div className="flex items-baseline gap-1.5 sm:col-span-6">
            <span className="shrink-0 font-medium text-slate-600">
              {templateText('cohortLabel')}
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
                {templateText('studentNameLabel')}
              </span>
              <strong className="font-semibold text-slate-900">{studentName || '—'}</strong>
              <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-300" />
            </div>
            <div className="flex items-baseline gap-1.5 sm:col-span-5">
              <span className="shrink-0 font-medium text-slate-600">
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
            {studyGoals || '—'}
          </div>
        </div>
      </div>

      {/* Bảng Kế hoạch học tập chi tiết */}
      <div className="mt-5">
        <div className="mb-2">
          <span className="text-xs font-semibold text-slate-800">
            {templateText('planHeading')}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-400 text-left text-xs">
            <thead>
              <tr className="bg-slate-100 text-center font-bold text-slate-800">
                <th className="w-10 border border-slate-400 p-2 text-center">STT</th>
                <th className="min-w-[170px] border border-slate-400 p-2 text-center whitespace-nowrap">
                  {templateText('dateColumnLabel')}
                </th>
                <th className="border border-slate-400 p-2 text-center">
                  {templateText('planColumnLabel')}
                </th>
                <th className="w-48 border border-slate-400 p-2 text-center">
                  {templateText('outcomeColumnLabel')}
                </th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="border border-slate-400 p-6 text-center text-slate-400 italic"
                  >
                    Chưa có thông tin kế hoạch học tập.
                  </td>
                </tr>
              ) : (
                items.map((item, index) => (
                  <tr key={item.id || index} className="align-top">
                    <td className="border border-slate-400 p-2 text-center align-top font-medium text-slate-600">
                      {index + 1}
                    </td>
                    <td className="border border-slate-400 p-2 text-center align-top text-xs whitespace-nowrap text-slate-800">
                      {formatStudyPlanTimeRange(item.startDate, item.endDate)}
                    </td>
                    <td className="border border-slate-400 p-2 align-top leading-relaxed break-words text-slate-900">
                      {item.title && item.title !== (item.description || item.goals) && (
                        <div className="font-semibold break-words text-slate-900">{item.title}</div>
                      )}
                      <div className="break-words whitespace-pre-line text-slate-800">
                        {item.description || item.goals || item.title || '—'}
                      </div>
                    </td>
                    <td className="border border-slate-400 p-2 align-top leading-relaxed break-words whitespace-pre-line text-slate-900">
                      {item.expectedOutcome || '—'}
                    </td>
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
              Ngày {day} tháng {month} năm {year}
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
