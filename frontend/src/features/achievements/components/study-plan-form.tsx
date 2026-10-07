'use client';

import { Plus, Trash2 } from 'lucide-react';
import React, { useId } from 'react';

import { Button } from '@/components/ui/button';
import type { StudyPlanData, StudyPlanItem } from '@/features/achievements/types/achievement.types';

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
}: StudyPlanFormProps) {
  const instanceId = useId();

  const programName = data.programName || defaultProgramName || 'Chương trình KSTN';
  const academicYear = data.academicYear || defaultAcademicYear || '';
  const cohortCode = data.cohortCode || defaultCohortCode || '';
  const items = data.items || [];

  const handleFieldChange = <K extends keyof StudyPlanData>(field: K, value: StudyPlanData[K]) => {
    onChange({
      ...data,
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
    } else if (field === 'description') {
      updated.goals = value;
    }
    nextItems[index] = updated;
    onChange({
      ...data,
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
    };
    onChange({
      ...data,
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
        <div className="animate-in fade-in rounded-xl border border-rose-200 bg-rose-50/90 p-4 text-xs leading-relaxed text-rose-800">
          <p className="font-bold text-rose-900">⚠️ Vui lòng hoàn thiện Kế hoạch học tập:</p>
          <p className="mt-1 text-rose-700">
            Bạn cần nhập ít nhất một nội dung kế hoạch học tập chi tiết trước khi tiếp tục.
          </p>
        </div>
      )}

      {/* Form Letter Container - Thiết kế dạng trang giấy A4 trang nhã */}
      <div
        className="mx-auto max-w-[680px] border border-slate-300 bg-white p-6 text-slate-900 shadow-md sm:p-10"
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

        {/* Thông tin chung dạng văn bản có đường chấm dotted (như Bước 1) */}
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
            {readOnly ? (
              <p className="rounded-lg border border-slate-200 bg-slate-50/50 p-3 text-xs leading-relaxed whitespace-pre-line text-slate-800">
                {data.studyGoals || '—'}
              </p>
            ) : (
              <textarea
                rows={2}
                value={data.studyGoals || ''}
                onChange={(e) => handleFieldChange('studyGoals', e.target.value)}
                placeholder="Tóm tắt định hướng học thuật, chuyên sâu chuyên môn, định hướng nghiên cứu khoa học hoặc dự án thực tế..."
                className="focus:border-accent focus:ring-accent/20 w-full rounded-lg border border-slate-300 bg-slate-50/30 p-2.5 text-xs text-slate-900 transition outline-none placeholder:text-slate-400 focus:bg-white focus:ring-1"
              />
            )}
          </div>
        </div>

        {/* Bảng Kế hoạch học tập chi tiết */}
        <div className="mt-6">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800">
              2. Kế hoạch học tập chi tiết theo từng giai đoạn / học kỳ:
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-400 text-left text-xs">
              <thead>
                <tr className="bg-slate-100 text-center font-bold text-slate-800">
                  <th className="w-12 border border-slate-400 p-2 text-center">STT</th>
                  <th className="border border-slate-400 p-2 text-center">
                    Kế hoạch / Nội dung học tập <span className="text-rose-500">*</span>
                  </th>
                  <th className="w-56 border border-slate-400 p-2 text-center">Kết quả dự kiến</th>
                  {!readOnly && (
                    <th className="w-12 border border-slate-400 p-2 text-center">Xóa</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={readOnly ? 3 : 4}
                      className="border border-slate-400 p-6 text-center text-slate-400 italic"
                    >
                      {readOnly
                        ? 'Chưa có thông tin kế hoạch học tập.'
                        : 'Chưa có dòng nào. Nhấn "+ Thêm dòng" ở trên để bắt đầu lập kế hoạch.'}
                    </td>
                  </tr>
                ) : (
                  items.map((item, index) => {
                    const hasDateError = Boolean(
                      item.startDate &&
                      item.endDate &&
                      new Date(item.startDate) > new Date(item.endDate),
                    );
                    return (
                      <tr key={item.id || index} className="align-top">
                        {/* STT */}
                        <td className="border border-slate-400 p-2 text-center font-medium text-slate-600">
                          {index + 1}
                        </td>

                        {/* Goals / Plan */}
                        <td className="border border-slate-400 p-2">
                          {readOnly ? (
                            <div className="space-y-1 leading-relaxed text-slate-900">
                              {(item.title || item.stage) && (
                                <div className="font-semibold text-slate-800">
                                  {item.title || item.stage}
                                </div>
                              )}
                              {(item.startDate || item.endDate) && (
                                <div className="text-[11px] text-slate-500 italic">
                                  Thời gian:{' '}
                                  {item.startDate
                                    ? item.startDate.split('-').reverse().join('/')
                                    : '—'}{' '}
                                  đến{' '}
                                  {item.endDate ? item.endDate.split('-').reverse().join('/') : '—'}
                                </div>
                              )}
                              <div className="whitespace-pre-line text-slate-800">
                                {item.description || item.goals || '—'}
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <div>
                                <label className="mb-0.5 block text-[10px] font-semibold text-slate-600">
                                  Tên kế hoạch / Giai đoạn
                                </label>
                                <input
                                  type="text"
                                  value={item.title ?? item.stage ?? ''}
                                  onChange={(e) => handleItemChange(index, 'title', e.target.value)}
                                  placeholder="Ví dụ: Học kỳ 5, NCKH Lab AI, Thực tập..."
                                  className="focus:border-accent focus:ring-accent/15 h-7 w-full rounded border border-slate-200 bg-white px-2 text-xs text-slate-900 transition outline-none placeholder:text-slate-400 hover:border-slate-300 focus:ring-1"
                                />
                              </div>
                              <div className="grid grid-cols-2 gap-2">
                                <div>
                                  <label className="mb-0.5 block text-[10px] font-semibold text-slate-600">
                                    Từ ngày
                                  </label>
                                  <input
                                    type="date"
                                    value={item.startDate || ''}
                                    onChange={(e) =>
                                      handleItemChange(index, 'startDate', e.target.value)
                                    }
                                    className="focus:border-accent focus:ring-accent/15 h-7 w-full rounded border border-slate-200 bg-white px-1.5 text-xs text-slate-900 transition outline-none hover:border-slate-300 focus:ring-1"
                                  />
                                </div>
                                <div>
                                  <label className="mb-0.5 block text-[10px] font-semibold text-slate-600">
                                    Đến ngày
                                  </label>
                                  <input
                                    type="date"
                                    value={item.endDate || ''}
                                    onChange={(e) =>
                                      handleItemChange(index, 'endDate', e.target.value)
                                    }
                                    className="focus:border-accent focus:ring-accent/15 h-7 w-full rounded border border-slate-200 bg-white px-1.5 text-xs text-slate-900 transition outline-none hover:border-slate-300 focus:ring-1"
                                  />
                                </div>
                              </div>
                              {hasDateError && (
                                <p className="text-[10px] font-medium text-rose-600">
                                  ⚠️ Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc
                                </p>
                              )}
                              <div>
                                <label className="mb-0.5 block text-[10px] font-semibold text-slate-600">
                                  Nội dung chi tiết <span className="text-rose-500">*</span>
                                </label>
                                <textarea
                                  rows={2}
                                  value={item.goals ?? item.description ?? ''}
                                  onChange={(e) => handleItemChange(index, 'goals', e.target.value)}
                                  placeholder="Môn học trọng tâm, đề tài NCKH, tham gia lab, thực tập, chứng chỉ..."
                                  className="focus:border-accent focus:ring-accent/15 w-full resize-y rounded border border-slate-200 bg-white p-1.5 text-xs text-slate-900 transition outline-none placeholder:text-slate-400 hover:border-slate-300 focus:ring-1"
                                />
                              </div>
                            </div>
                          )}
                        </td>

                        {/* Expected Outcome */}
                        <td className="border border-slate-400 p-2">
                          {readOnly ? (
                            <div className="leading-relaxed text-slate-900">
                              {item.expectedOutcome || '—'}
                            </div>
                          ) : (
                            <textarea
                              rows={2}
                              value={item.expectedOutcome}
                              onChange={(e) =>
                                handleItemChange(index, 'expectedOutcome', e.target.value)
                              }
                              placeholder="GPA ≥ 3.6, nộp bài báo..."
                              className="focus:border-accent focus:ring-accent/15 w-full resize-y rounded border border-slate-200 bg-white p-1.5 text-xs text-slate-900 transition outline-none placeholder:text-slate-400 hover:border-slate-300 focus:ring-1"
                            />
                          )}
                        </td>

                        {/* Delete */}
                        {!readOnly && (
                          <td className="border border-slate-400 p-1.5 text-center">
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(index)}
                              title="Xóa dòng"
                              className="mt-1 inline-flex size-6 items-center justify-center rounded text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })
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
      </div>
    </div>
  );
}
