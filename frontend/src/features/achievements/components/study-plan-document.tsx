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
  const studyGoals = studyPlan?.studyGoals || '';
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
        <h2 className="text-[14pt] font-bold tracking-tight uppercase">LỘ TRÌNH HỌC TẬP</h2>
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

        <div className="pt-2">
          <span className="block font-bold">Mục tiêu học tập:</span>
          <p className="mt-1 rounded border border-slate-200 bg-slate-50/50 p-2 text-justify text-[11.5pt] whitespace-pre-line">
            {studyGoals || 'Chưa cập nhật mục tiêu học tập.'}
          </p>
        </div>
      </div>

      {/* Tabular Roadmap Table */}
      <div className="mt-6">
        <h3 className="text-[12pt] font-bold">Chi tiết lộ trình các giai đoạn:</h3>
        <table className="mt-2 w-full border-collapse border border-slate-400 text-left text-[11pt]">
          <thead>
            <tr className="bg-slate-100 text-center font-bold">
              <th className="w-10 border border-slate-400 p-2 text-center">STT</th>
              <th className="w-36 border border-slate-400 p-2 text-center">Giai đoạn / Học kỳ</th>
              <th className="border border-slate-400 p-2">Kế hoạch & Nhiệm vụ trọng tâm</th>
              <th className="w-44 border border-slate-400 p-2">Kết quả dự kiến</th>
              <th className="w-28 border border-slate-400 p-2">Ghi chú</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="border border-slate-400 p-4 text-center text-slate-500 italic"
                >
                  Không có dữ liệu lộ trình học tập.
                </td>
              </tr>
            ) : (
              items.map((item, idx) => (
                <tr key={item.id || idx}>
                  <td className="border border-slate-400 p-2 text-center font-medium">{idx + 1}</td>
                  <td className="border border-slate-400 p-2 font-bold">{item.stage || '—'}</td>
                  <td className="border border-slate-400 p-2 whitespace-pre-line">
                    {item.goals || '—'}
                  </td>
                  <td className="border border-slate-400 p-2">{item.expectedOutcome || '—'}</td>
                  <td className="border border-slate-400 p-2 text-slate-600">
                    {item.notes || '—'}
                  </td>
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
          <p className="mt-1 font-bold uppercase">Người lập lộ trình</p>
          <p className="text-[10pt] text-slate-500 italic">(Ký và ghi rõ họ tên)</p>
          <div className="h-16" />
          <p className="font-bold">{studentName}</p>
        </div>
      </div>
    </article>
  );
}
