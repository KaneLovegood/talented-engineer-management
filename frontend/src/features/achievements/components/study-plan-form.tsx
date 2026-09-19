'use client';

import { Plus, Sparkles, Trash2 } from 'lucide-react';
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
  showValidationErrors?: boolean;
}

const DEFAULT_STAGES = [
  'Học kỳ 5 (Năm 3)',
  'Học kỳ 6 (Năm 3)',
  'Học kỳ 7 (Năm 4)',
  'Học kỳ 8 & Khóa luận tốt nghiệp',
];

export function StudyPlanForm({
  data,
  onChange,
  readOnly = false,
  defaultProgramName = '',
  defaultAcademicYear = '',
  defaultCohortCode = '',
  showValidationErrors = false,
}: StudyPlanFormProps) {
  const instanceId = useId();

  const programName = data.programName || defaultProgramName;
  const academicYear = data.academicYear || defaultAcademicYear;
  const cohortCode = data.cohortCode || defaultCohortCode;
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
    nextItems[index] = {
      ...nextItems[index],
      [field]: value,
    };
    onChange({
      ...data,
      programName,
      academicYear,
      cohortCode,
      items: nextItems,
    });
  };

  const handleAddItem = (stageName = '') => {
    const newItem: StudyPlanItem = {
      id: `${instanceId}-${Date.now()}-${items.length + 1}`,
      stage: stageName || `Giai đoạn ${items.length + 1}`,
      goals: '',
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

  const handleApplyPresetStages = () => {
    const presetItems: StudyPlanItem[] = DEFAULT_STAGES.map((stage, idx) => ({
      id: `${instanceId}-preset-${idx}`,
      stage,
      goals: '',
      expectedOutcome: '',
      notes: '',
    }));
    onChange({
      ...data,
      programName,
      academicYear,
      cohortCode,
      items: presetItems,
    });
  };

  const isGoalsEmpty = showValidationErrors && (!data.studyGoals || !data.studyGoals.trim());
  const isItemsEmpty = showValidationErrors && items.length === 0;

  return (
    <section aria-labelledby="study-plan-title" className="space-y-6">
      {/* Header Banner */}
      <div className="shadow-3xs rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50/80 to-indigo-50/50 p-5 text-xs text-blue-950">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3
              id="study-plan-title"
              className="font-[family-name:var(--font-hanken)] text-base font-bold text-[#002b6b]"
            >
              Lộ trình & Kế hoạch học tập KSTN
            </h3>
            <p className="mt-1 text-slate-600">
              {readOnly
                ? 'Kế hoạch học tập và mục tiêu phát triển học thuật đã được lưu trong hồ sơ.'
                : 'Xác định mục tiêu và xây dựng các giai đoạn học tập trọng tâm trong chương trình Kỹ sư Tài năng.'}
            </p>
          </div>
          {!readOnly && items.length === 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleApplyPresetStages}
              className="shadow-3xs inline-flex shrink-0 cursor-pointer items-center gap-1.5 border-[#002b6b]/30 bg-white text-xs font-semibold text-[#002b6b] hover:bg-[#edf3ff]"
            >
              <Sparkles className="size-3.5 text-[#002b6b]" />
              Điền khung 4 học kỳ mẫu
            </Button>
          )}
        </div>
      </div>

      {/* Fixed Information Card (Phần thông tin cố định) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <h4 className="border-b border-slate-100 pb-3 text-xs font-bold tracking-wider text-slate-500 uppercase">
          1. Thông tin chung
        </h4>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600">Chương trình:</label>
            <div className="mt-1.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs font-bold text-slate-900">
              {programName || 'Chương trình Kỹ sư Tài năng'}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600">Năm học:</label>
            <div className="mt-1.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs font-bold text-slate-900">
              {academicYear || '—'}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600">Niên khóa:</label>
            <div className="mt-1.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs font-bold text-slate-900">
              {cohortCode || '—'}
            </div>
          </div>
        </div>

        <div className="mt-5">
          <label
            htmlFor="studyGoals"
            className="flex items-center justify-between text-xs font-semibold text-slate-700"
          >
            <span>
              Mục tiêu học tập tổng quát <span className="text-rose-500">*</span>
            </span>
            {isGoalsEmpty && (
              <span className="text-[11px] font-medium text-rose-600">
                Vui lòng nêu mục tiêu học tập
              </span>
            )}
          </label>
          {readOnly ? (
            <p className="mt-1.5 min-h-[44px] rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs whitespace-pre-line text-slate-800">
              {data.studyGoals || '—'}
            </p>
          ) : (
            <textarea
              id="studyGoals"
              rows={3}
              value={data.studyGoals || ''}
              onChange={(e) => handleFieldChange('studyGoals', e.target.value)}
              placeholder="Nêu tóm tắt mục tiêu học thuật, định hướng chuyên sâu hoặc nghiên cứu khoa học (ví dụ: Tốt nghiệp loại Xuất sắc, tham gia Lab AI, công bố bài báo khoa học, đạt chuẩn ngoại ngữ IELTS...)"
              className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-xs text-slate-900 transition-colors outline-none focus:bg-white focus:ring-2 focus:ring-[#002b6b]/20 ${
                isGoalsEmpty
                  ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500'
                  : 'border-slate-200 bg-[#fbfcfd] focus:border-[#002b6b]'
              }`}
            />
          )}
        </div>
      </div>

      {/* Dynamic Tabular Study Plan Section (Phần lộ trình dạng bảng) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h4 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
              2. Kế hoạch & Lộ trình thực hiện chi tiết
            </h4>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Nhập kế hoạch theo từng giai đoạn / học kỳ và kết quả dự kiến đạt được.
            </p>
          </div>

          {!readOnly && (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => handleAddItem()}
                className="h-8 cursor-pointer bg-[#002b6b] px-3 text-xs font-semibold text-white shadow-2xs hover:bg-[#1a428a]"
              >
                <Plus className="mr-1 size-3.5" />
                Thêm dòng
              </Button>
            </div>
          )}
        </div>

        {isItemsEmpty && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            Vui lòng thêm ít nhất một dòng giai đoạn / học kỳ trong lộ trình học tập.
          </div>
        )}

        {/* Tabular Table */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
                <th className="w-12 px-3 py-2.5 text-center">STT</th>
                <th className="w-44 px-3 py-2.5">Giai đoạn / Học kỳ</th>
                <th className="min-w-[240px] px-3 py-2.5">
                  Kế hoạch & Nhiệm vụ trọng tâm <span className="text-rose-500">*</span>
                </th>
                <th className="w-56 px-3 py-2.5">Kết quả dự kiến</th>
                <th className="w-40 px-3 py-2.5">Ghi chú</th>
                {!readOnly && <th className="w-12 px-2 py-2.5 text-center">Xóa</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.length === 0 ? (
                <tr>
                  <td
                    colSpan={readOnly ? 5 : 6}
                    className="px-4 py-8 text-center text-slate-400 italic"
                  >
                    {readOnly
                      ? 'Chưa có thông tin lộ trình học tập.'
                      : 'Chưa có dòng nào. Nhấn "+ Thêm dòng" hoặc "Điền khung 4 học kỳ mẫu" ở trên để bắt đầu.'}
                  </td>
                </tr>
              ) : (
                items.map((item, index) => (
                  <tr key={item.id || index} className="transition-colors hover:bg-slate-50/60">
                    {/* STT */}
                    <td className="px-3 py-2 text-center font-semibold text-slate-500">
                      {index + 1}
                    </td>

                    {/* Stage / Semester */}
                    <td className="px-3 py-2">
                      {readOnly ? (
                        <span className="font-semibold text-slate-900">{item.stage || '—'}</span>
                      ) : (
                        <input
                          type="text"
                          value={item.stage}
                          onChange={(e) => handleItemChange(index, 'stage', e.target.value)}
                          placeholder="Ví dụ: Học kỳ 5"
                          className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 transition-colors outline-none focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b]/30"
                        />
                      )}
                    </td>

                    {/* Goals / Tasks */}
                    <td className="px-3 py-2">
                      {readOnly ? (
                        <p className="whitespace-pre-line text-slate-800">{item.goals || '—'}</p>
                      ) : (
                        <textarea
                          rows={2}
                          value={item.goals}
                          onChange={(e) => handleItemChange(index, 'goals', e.target.value)}
                          placeholder="Môn học trọng tâm, đề tài NCKH, tham gia lab, thực tập..."
                          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 transition-colors outline-none focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b]/30"
                        />
                      )}
                    </td>

                    {/* Expected Outcome */}
                    <td className="px-3 py-2">
                      {readOnly ? (
                        <span className="text-slate-800">{item.expectedOutcome || '—'}</span>
                      ) : (
                        <input
                          type="text"
                          value={item.expectedOutcome}
                          onChange={(e) =>
                            handleItemChange(index, 'expectedOutcome', e.target.value)
                          }
                          placeholder="GPA >= 3.6, nộp bài báo..."
                          className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 transition-colors outline-none focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b]/30"
                        />
                      )}
                    </td>

                    {/* Notes */}
                    <td className="px-3 py-2">
                      {readOnly ? (
                        <span className="text-slate-500">{item.notes || '—'}</span>
                      ) : (
                        <input
                          type="text"
                          value={item.notes || ''}
                          onChange={(e) => handleItemChange(index, 'notes', e.target.value)}
                          placeholder="Tùy chọn..."
                          className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 transition-colors outline-none focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b]/30"
                        />
                      )}
                    </td>

                    {/* Delete action */}
                    {!readOnly && (
                      <td className="px-2 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(index)}
                          title="Xóa dòng này"
                          className="inline-flex size-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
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
          <div className="mt-3 flex items-center justify-between">
            <span className="text-[11px] text-slate-500">Tổng cộng {items.length} giai đoạn</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleAddItem()}
              className="h-7 cursor-pointer border-slate-200 px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
            >
              <Plus className="mr-1 size-3" /> Thêm dòng tiếp theo
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
