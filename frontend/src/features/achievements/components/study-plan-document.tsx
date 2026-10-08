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
  const studyGoals = studyPlan?.studyGoals?.trim();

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
      {/* Quốc hiệu & Tiêu ngữ */}
      <div className="text-center">
        <p className="text-xs font-bold tracking-wider text-slate-900 uppercase">
          CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
        </p>
        <p className="mt-0.5 text-xs font-semibold text-slate-700">Độc lập – Tự do – Hạnh phúc</p>
        <div className="mx-auto my-2 w-32 border-b border-slate-400" />
      </div>

      {/* Tiêu đề văn bản */}
      <div className="mt-5 text-center">
        <h2 className="text-base font-bold tracking-tight text-slate-900 uppercase sm:text-lg">
          BẢN KẾ HOẠCH HỌC TẬP
        </h2>
        <p className="mt-1 text-xs text-slate-500 italic">
          (Đính kèm Đơn xin xét tuyển chương trình Kỹ sư Tài năng)
        </p>
      </div>

      {/* Thông tin chung dạng văn bản có đường chấm dotted */}
      <div className="mt-6 space-y-3.5 text-xs text-slate-800">
        {/* Chương trình */}
        <div className="flex items-baseline gap-1.5">
          <span className="shrink-0 font-medium text-slate-600">Chương trình đào tạo:</span>
          <strong className="font-semibold text-slate-900">{programName}</strong>
          <span className="min-w-[40px] flex-1 border-b border-dotted border-slate-300" />
        </div>

        {/* Năm học & Niên khóa */}
        <div className="grid grid-cols-1 items-baseline gap-3 sm:grid-cols-12">
          <div className="flex items-baseline gap-1.5 sm:col-span-6">
            <span className="shrink-0 font-medium text-slate-600">Năm học:</span>
            <strong className="font-semibold text-slate-900">{academicYear || '—'}</strong>
            <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-300" />
          </div>
          <div className="flex items-baseline gap-1.5 sm:col-span-6">
            <span className="shrink-0 font-medium text-slate-600">Khóa học / Niên khóa:</span>
            <strong className="font-semibold text-slate-900">{cohortCode || '—'}</strong>
            <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-300" />
          </div>
        </div>

        {/* Sinh viên & MSSV */}
        {(studentName || studentCode) && (
          <div className="grid grid-cols-1 items-baseline gap-3 sm:grid-cols-12">
            <div className="flex items-baseline gap-1.5 sm:col-span-7">
              <span className="shrink-0 font-medium text-slate-600">Sinh viên lập kế hoạch:</span>
              <strong className="font-semibold text-slate-900">{studentName || '—'}</strong>
              <span className="min-w-[20px] flex-1 border-b border-dotted border-slate-300" />
            </div>
            <div className="flex items-baseline gap-1.5 sm:col-span-5">
              <span className="shrink-0 font-medium text-slate-600">MSSV:</span>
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
            <span className="font-semibold text-slate-800">
              1. Mục tiêu học thuật & định hướng phát triển (tùy chọn):
            </span>
          </div>
          <div className="min-h-[44px] rounded-lg border border-slate-200 bg-slate-50/50 p-3 text-xs leading-relaxed whitespace-pre-line text-slate-800">
            {studyGoals || '—'}
          </div>
        </div>
      </div>

      {/* Bảng Kế hoạch học tập chi tiết */}
      <div className="mt-6">
        <div className="mb-2">
          <span className="text-xs font-semibold text-slate-800">
            2. Kế hoạch học tập chi tiết theo từng giai đoạn / học kỳ:
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-400 text-left text-xs">
            <thead>
              <tr className="bg-slate-100 text-center font-bold text-slate-800">
                <th className="w-10 border border-slate-400 p-2 text-center">STT</th>
                <th className="w-36 border border-slate-400 p-2 text-center">
                  Thời gian thực hiện
                </th>
                <th className="border border-slate-400 p-2 text-center">
                  Kế hoạch / Nội dung học tập
                </th>
                <th className="w-48 border border-slate-400 p-2 text-center">Kết quả dự kiến</th>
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
                    <td className="border border-slate-400 p-2 text-center font-medium text-slate-600">
                      {index + 1}
                    </td>
                    <td className="border border-slate-400 p-2 text-xs text-slate-800">
                      {item.startDate || item.endDate ? (
                        <div className="space-y-0.5">
                          <div>
                            <span className="text-[11px] text-slate-500">Từ:</span>{' '}
                            {item.startDate ? item.startDate.split('-').reverse().join('/') : '—'}
                          </div>
                          <div>
                            <span className="text-[11px] text-slate-500">Đến:</span>{' '}
                            {item.endDate ? item.endDate.split('-').reverse().join('/') : '—'}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="border border-slate-400 p-2 leading-relaxed text-slate-900">
                      {item.title && item.title !== (item.description || item.goals) && (
                        <div className="font-semibold text-slate-900">{item.title}</div>
                      )}
                      <div className="whitespace-pre-line text-slate-800">
                        {item.description || item.goals || item.title || '—'}
                      </div>
                    </td>
                    <td className="border border-slate-400 p-2 leading-relaxed whitespace-pre-line text-slate-900">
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
      <div className="mt-8 border-t border-slate-300 pt-5">
        <p className="text-xs text-slate-700 italic">
          Tôi xin cam kết sẽ chủ động thực hiện đúng kế hoạch học tập đã đăng ký nếu được trúng
          tuyển vào chương trình Kỹ sư Tài năng.
        </p>

        <div className="mt-6 flex justify-end">
          <div className="w-64 text-center text-xs leading-normal">
            <p className="text-slate-600 italic">
              Ngày {day} tháng {month} năm {year}
            </p>
            <p className="mt-1 font-bold text-slate-900 uppercase">Người lập kế hoạch</p>
            <p className="text-[10px] text-slate-500 italic">(Ký và ghi rõ họ tên)</p>
            <div className="h-14" />
            <p className="font-semibold text-slate-900">{studentName || '—'}</p>
          </div>
        </div>
      </div>
    </article>
  );
}
