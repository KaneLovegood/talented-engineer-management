'use client';

import { useQuery } from '@tanstack/react-query';
import { Archive, ChevronRight, FileCheck2, Sparkles, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';

import { sortCriteriaMandatoryFirst } from '@/features/achievements/components/student-application-stepper/lib/stepper-helpers';
import { admissionCyclesQueryOptions } from '@/features/achievements/hooks/achievements.queries';
import type {
  ActiveCycle,
  ActiveCycleCriterion,
  WarehouseSummary,
} from '@/features/achievements/types/achievement.types';
import { openOfficialCriterionForm } from '@/features/scoring/utils/criterion-preview';

interface DeclareAchievementChoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  summary?: WarehouseSummary | null;
}

export function DeclareAchievementChoiceModal({
  isOpen,
  onClose,
  summary,
}: DeclareAchievementChoiceModalProps) {
  const router = useRouter();
  const [selectedCycleId, setSelectedCycleId] = useState<string | null>(null);

  const cyclesQuery = useQuery(admissionCyclesQueryOptions(isOpen));
  const cycles = (cyclesQuery.data ?? []).filter(
    (cycle) => cycle.status === 'PUBLISHED' || cycle.status === 'APPLYING',
  );

  const selectedCycle: ActiveCycle | null = cycles.find((c) => c.id === selectedCycleId) ?? null;

  const selectableCriteria: ActiveCycleCriterion[] = sortCriteriaMandatoryFirst(
    (selectedCycle?.criteria ?? []).filter((criterion) => criterion.requiresStudentSelection),
  );

  if (!isOpen) {
    return null;
  }

  const handleSelectCriterion = (criterion: ActiveCycleCriterion) => {
    if (!selectedCycle) {
      return;
    }
    onClose();
    openOfficialCriterionForm({
      criterion,
      cycleId: selectedCycle.id,
      returnHref: window.location.pathname,
      navigate: (href) => router.push(href),
    });
  };

  const handleGoToPersonalWarehouse = () => {
    onClose();
    router.push('/dashboard/achievements/declare');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="declare-choice-modal-title"
      className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs duration-200"
    >
      <div className="relative flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/50 p-5">
          <div className="flex items-center gap-2.5">
            <div className="grid size-10 place-items-center rounded-2xl bg-blue-50 text-blue-700">
              <Sparkles className="size-5" />
            </div>
            <div>
              <h3 id="declare-choice-modal-title" className="text-base font-bold text-slate-900">
                {selectedCycle ? 'Chọn tiêu chí xét tuyển' : 'Thêm thành tích'}
              </h3>
              <p className="text-xs text-slate-500">
                {selectedCycle ? selectedCycle.name : 'Nộp cho đợt xét tuyển hoặc lưu vào kho'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Đóng"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="space-y-3.5 overflow-y-auto p-5">
          {selectedCycle ? (
            /* Criterion Selection Step */
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setSelectedCycleId(null)}
                className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                ← Quay lại chọn đợt khác
              </button>
              <p className="text-xs text-slate-600">
                Chọn tiêu chí để mở biểu mẫu nộp minh chứng cho đợt{' '}
                <strong>{selectedCycle.name}</strong>:
              </p>

              {selectableCriteria.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
                  Đợt này không có tiêu chí nào cần nộp minh chứng thủ công.
                </div>
              ) : (
                <div className="space-y-2">
                  {selectableCriteria.map((crit) => (
                    <button
                      key={crit.code}
                      type="button"
                      onClick={() => handleSelectCriterion(crit)}
                      className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 p-3.5 text-left transition hover:border-blue-400 hover:bg-blue-50/30"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900">{crit.name}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              crit.isMandatory
                                ? 'border border-rose-200 bg-rose-50 text-rose-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {crit.isMandatory ? 'Bắt buộc' : 'Tùy chọn'}
                          </span>
                        </div>
                        {crit.description && (
                          <p className="line-clamp-1 text-[11px] text-slate-500">
                            {crit.description}
                          </p>
                        )}
                      </div>
                      <ChevronRight className="size-4 shrink-0 text-slate-400 transition group-hover:text-blue-600" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* Two Primary Choices */
            <div className="space-y-3">
              {/* Choice 1: Nộp cho đợt xét tuyển */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 transition-all hover:border-blue-300 hover:shadow-xs">
                <div className="flex items-start gap-3">
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700">
                    <FileCheck2 className="size-5" />
                  </div>
                  <div className="flex-1 space-y-1">
                    <h4 className="text-sm font-bold text-slate-900">Nộp cho đợt xét tuyển</h4>
                    <p className="text-xs leading-relaxed text-slate-500">
                      Nộp minh chứng theo mẫu và tiêu chí của đợt xét tuyển. Minh chứng này phục vụ
                      hồ sơ và không chiếm dung lượng kho cá nhân (trừ khi bạn chọn lưu thêm vào
                      kho).
                    </p>
                  </div>
                </div>

                <div className="mt-3 border-t border-slate-100 pt-3">
                  {cyclesQuery.isPending ? (
                    <p className="text-xs text-slate-400">Đang tải danh sách đợt xét tuyển...</p>
                  ) : cycles.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">
                      Hiện không có đợt xét tuyển nào đang mở nhận hồ sơ.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-semibold text-slate-600">
                        Chọn đợt đang mở:
                      </span>
                      {cycles.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedCycleId(c.id)}
                          className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs font-semibold text-slate-800 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                        >
                          <span className="truncate">{c.name}</span>
                          <ChevronRight className="size-3.5 shrink-0 text-slate-400" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Choice 2: Lưu vào kho cá nhân */}
              <button
                type="button"
                onClick={handleGoToPersonalWarehouse}
                disabled={summary ? !summary.canStore : false}
                className={`group flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition-all ${
                  summary && !summary.canStore
                    ? 'cursor-not-allowed border-slate-200 bg-slate-50/70 opacity-60'
                    : 'border-slate-200 bg-white hover:border-indigo-300 hover:shadow-xs'
                }`}
              >
                <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-700">
                  <Archive className="size-5" />
                </div>
                <div className="flex-1 space-y-1">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-slate-900 transition group-hover:text-indigo-700">
                      Lưu vào kho cá nhân
                    </h4>
                    {summary && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          summary.canStore
                            ? 'bg-slate-100 text-slate-700'
                            : 'border border-rose-200 bg-rose-50 text-rose-700'
                        }`}
                      >
                        {summary.used}/{summary.limit} mục
                      </span>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-slate-500">
                    Thành tích được lưu để sử dụng sau. Khi nộp vào một đợt xét tuyển, bạn có thể
                    cần bổ sung thông tin theo yêu cầu của tiêu chí.
                  </p>
                  {summary && !summary.canStore && (
                    <p className="mt-1 text-[11px] font-medium text-rose-600">
                      Kho cá nhân đã đầy ({summary.limit}/{summary.limit} mục). Vui lòng xóa bớt mục
                      trước khi lưu thêm.
                    </p>
                  )}
                </div>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
