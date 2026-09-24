'use client';

import React from 'react';

import type { StudyPlanData } from '@/features/achievements/types/achievement.types';

interface StudyPlanDocumentProps {
  studyPlan: StudyPlanData | null | undefined;
  studentName?: string;
  studentCode?: string;
  submittedAt?: string | null;
  defaultProgramName?: string;
  defaultAcademicYear?: string;
  defaultCohortCode?: string;
}

export function StudyPlanDocument({
  studyPlan,
  studentName = '',
  studentCode = '',
  submittedAt,
  defaultProgramName = '',
  defaultAcademicYear = '',
  defaultCohortCode = '',
}: StudyPlanDocumentProps) {
  const programName = studyPlan?.programName || defaultProgramName || 'Chương trình KSTN';
  const academicYear = studyPlan?.academicYear || defaultAcademicYear || '';
  const cohortCode = studyPlan?.cohortCode || defaultCohortCode || '';
  const items = studyPlan?.items || [];

  const dateObj = submittedAt ? new Date(submittedAt) : new Date();
  const day = String(dateObj.getDate()).padStart(2, '0');
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const year = dateObj.getFullYear();

  return (
    <article
      id="kstn-study-plan-document"
      spellCheck={false}
      className="mx-auto max-w-[680px] border border-slate-300 bg-white p-6 text-slate-900 shadow-md sm:p-10 print:m-0 print:max-w-none print:rounded-none print:border-none print:p-0 print:shadow-none"
      style={{ fontFamily: '"Times New Roman", Times, serif' }}
    >
      {/* Title */}
      <div className="text-center">
        <h2 className="text-[14pt] font-bold tracking-tight uppercase">KẾ HOẠCH HỌC TẬP</h2>
        <p className="mt-1 text-[11pt] text-slate-700 italic">
          (Đính kèm Đơn xin xét tuyển chương trình Kỹ sư Tài năng)
        </p>
      </div>

      {/* Header Info */}
      <div className="mt-6 space-y-1.5 text-[12pt] leading-relaxed">
        <div className="flex items-baseline">
          <span className="w-36 shrink-0 font-bold">Chương trình:</span>
          <span className="flex-1 font-semibold">{programName}</span>
        </div>

        <div className="flex items-baseline">
          <span className="w-36 shrink-0 font-bold">Năm học:</span>
          <span className="flex-1">{academicYear || '—'}</span>
        </div>

        {studentName && (
          <div className="flex items-baseline">
            <span className="w-36 shrink-0 font-bold">Sinh viên:</span>
            <span className="flex-1">
              {studentName} {studentCode ? `(MSSV: ${studentCode})` : ''}
            </span>
          </div>
        )}
      </div>

      {/* Tabular Roadmap Table */}
      <div className="mt-6">
        <h3 className="text-[12pt] font-bold">Chi tiết kế hoạch học tập:</h3>
        <table className="mt-2 w-full border-collapse border border-slate-400 text-left text-[11pt]">
          <thead>
            <tr className="bg-slate-100 text-center font-bold">
              <th className="w-12 border border-slate-400 p-2 text-center">STT</th>
              <th className="border border-slate-400 p-2 text-center">Kế hoạch học tập</th>
              <th className="w-56 border border-slate-400 p-2 text-center">Kết quả dự kiến</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td className="h-10 border border-slate-400 p-2 text-center">&nbsp;</td>
                <td className="border border-slate-400 p-2">&nbsp;</td>
                <td className="border border-slate-400 p-2">&nbsp;</td>
              </tr>
            ) : (
              items.map((item, idx) => (
                <tr key={item.id || idx}>
                  <td className="border border-slate-400 p-2 text-center font-medium">{idx + 1}</td>
                  <td className="border border-slate-400 p-2 whitespace-pre-line">
                    {item.goals || '—'}
                  </td>
                  <td className="border border-slate-400 p-2">{item.expectedOutcome || '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Signature Section */}
      <div className="mt-8 flex justify-end">
        <div className="w-64 text-center text-[11.5pt] leading-normal">
          <p className="italic">
            Ngày {day} tháng {month} năm {year}
          </p>
          <p className="mt-1 font-bold uppercase">Người lập kế hoạch</p>
          <p className="text-[10pt] text-slate-500 italic">(Ký và ghi rõ họ tên)</p>
          <div className="h-16" />
          <p className="font-bold">{studentName}</p>
        </div>
      </div>
    </article>
  );
}
