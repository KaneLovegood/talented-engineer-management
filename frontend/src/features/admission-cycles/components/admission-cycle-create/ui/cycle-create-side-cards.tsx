'use client';

import { BookOpenCheck, CheckCircle2, Eye, Layers, Plus, RefreshCw, Search } from 'lucide-react';
import Link from 'next/link';
import { useMemo } from 'react';

import { CriteriaDetailModal } from '@/features/admission-cycles/components/criteria-detail-modal';
import {
  type AdmissionCycleType,
  type CycleCreationOption,
  type CycleCriteriaVersionOption,
  REVIEW_CYCLE_TYPE_LABELS,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { useOpenChildWorkspaceTab } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';
import { cn, toLocalDatetimeString } from '@/lib/utils';

import { getScopeLabel } from '../lib/cycle-create-utils';

interface CycleCreateSideCardsProps {
  availableVersions: CycleCriteriaVersionOption[];
  criteriaSearch: string;
  endDate: string;
  filteredVersions: CycleCriteriaVersionOption[];
  inspectingVersion: CycleCriteriaVersionOption | null;
  isRefreshing: boolean;
  onCriteriaSearchChange: (value: string) => void;
  onInspectVersion: (version: CycleCriteriaVersionOption | null) => void;
  onRefreshOptions: () => void;
  onSelectVersion: (versionId: string) => void;
  scoringCreateHref: string;
  scoringRuleSetVersionId: string;
  selectedProgram: CycleCreationOption | undefined;
  startDate: string;
  type: AdmissionCycleType;
  onEndDateChange: (value: string) => void;
  onStartDateChange: (value: string) => void;
}

export function CycleCreateSideCards({
  availableVersions,
  criteriaSearch,
  endDate,
  filteredVersions,
  inspectingVersion,
  isRefreshing,
  onCriteriaSearchChange,
  onEndDateChange,
  onInspectVersion,
  onRefreshOptions,
  onSelectVersion,
  onStartDateChange,
  scoringCreateHref,
  scoringRuleSetVersionId,
  selectedProgram,
  startDate,
  type,
}: CycleCreateSideCardsProps) {
  const openChildTab = useOpenChildWorkspaceTab();

  const handleOpenScoringCreate = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (!event.ctrlKey && !event.metaKey && event.button === 0) {
      event.preventDefault();
      openChildTab(scoringCreateHref);
    }
  };

  const todayMin = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return toLocalDatetimeString(d);
  }, []);

  const isStartInPast = useMemo(() => {
    if (!startDate) {
      return false;
    }
    const startTime = new Date(startDate).getTime();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return !isNaN(startTime) && startTime < today.getTime();
  }, [startDate]);

  const isEndBeforeStart = useMemo(() => {
    if (!startDate || !endDate) {
      return false;
    }
    const startTime = new Date(startDate).getTime();
    const endTime = new Date(endDate).getTime();
    return !isNaN(startTime) && !isNaN(endTime) && endTime <= startTime;
  }, [startDate, endDate]);

  return (
    <div className="flex h-full flex-col gap-5 lg:col-span-5">
      {/* Card 1: Bộ tiêu chí áp dụng */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-accent text-xs font-bold tracking-wider uppercase sm:text-sm">
            Bộ tiêu chí áp dụng <span className="text-rose-600">*</span>
          </h2>
          {selectedProgram && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onRefreshOptions}
                disabled={isRefreshing}
                className="inline-flex h-7.5 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
              >
                <RefreshCw
                  className={`size-3.5 ${isRefreshing ? 'text-accent animate-spin' : ''}`}
                />
                Làm mới
              </button>
              <Link
                href={scoringCreateHref}
                onClick={handleOpenScoringCreate}
                className="inline-flex h-7.5 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
              >
                <Plus className="size-3.5" />
                <span>Tạo bộ mới</span>
              </Link>
            </div>
          )}
        </div>

        {/* Criteria Content */}
        <div className="mt-3">
          {isRefreshing && availableVersions.length === 0 ? (
            <div className="border-accent/30 bg-accent-soft/70 rounded-xl border border-dashed p-4 text-center">
              <RefreshCw className="text-accent mx-auto size-5 animate-spin" />
              <p className="text-accent mt-2 text-xs font-bold">
                Đang đồng bộ dữ liệu bộ tiêu chí...
              </p>
            </div>
          ) : !selectedProgram ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/50 px-4 py-6 text-center">
              <span className="grid size-9 place-items-center rounded-full bg-slate-100 text-slate-500">
                <Layers className="size-4.5" />
              </span>
              <p className="mt-2 text-xs font-semibold text-slate-800 sm:text-sm">
                Chưa chọn chương trình học
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 sm:text-xs">
                Vui lòng chọn chương trình ở cột bên trái để tải các bộ tiêu chí phù hợp.
              </p>
            </div>
          ) : availableVersions.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/50 p-4 text-center">
              <span className="bg-accent-soft text-accent grid size-9 place-items-center rounded-full">
                <BookOpenCheck className="size-4.5" />
              </span>
              <h3 className="mt-2 text-xs font-semibold text-slate-900 sm:text-sm">
                Chưa có bộ tiêu chí {REVIEW_CYCLE_TYPE_LABELS[type].toLowerCase()} đã công bố
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Yêu cầu bộ tiêu chí thuộc loại &quot;{REVIEW_CYCLE_TYPE_LABELS[type]}&quot;, khóa{' '}
                {selectedProgram.entryCohortCode} và cùng phạm vi của chương trình.
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={onRefreshOptions}
                  disabled={isRefreshing}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50"
                >
                  <RefreshCw
                    className={`size-3.5 ${isRefreshing ? 'text-accent animate-spin' : ''}`}
                  />
                  Làm mới
                </button>
                <Link
                  href={scoringCreateHref}
                  onClick={handleOpenScoringCreate}
                  className="bg-accent hover:bg-accent-strong inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white shadow-2xs"
                >
                  <Plus className="size-3.5" />
                  <span>Tạo mới</span>
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {availableVersions.length > 2 && (
                <div className="relative">
                  <Search className="absolute top-2.5 left-2.5 size-4 text-slate-400" />
                  <input
                    type="text"
                    value={criteriaSearch}
                    onChange={(e) => onCriteriaSearchChange(e.target.value)}
                    placeholder="Tìm kiếm bộ tiêu chí..."
                    className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 outline-none sm:text-sm"
                  />
                </div>
              )}

              <div className="max-h-[220px] space-y-2 overflow-y-auto pr-0.5">
                {filteredVersions.map((version) => {
                  const isSelected = scoringRuleSetVersionId === version.id;
                  return (
                    <div
                      key={version.id}
                      onClick={() => onSelectVersion(version.id)}
                      className={cn(
                        'group relative flex cursor-pointer flex-col justify-between rounded-xl border p-3.5 transition-all select-none',
                        isSelected
                          ? 'border-accent bg-surface'
                          : 'border-line bg-surface hover:border-line-strong hover:bg-surface-2',
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            {isSelected ? (
                              <CheckCircle2 className="text-accent size-4 shrink-0" />
                            ) : (
                              <div className="border-line-strong group-hover:border-accent size-4 shrink-0 rounded-full border transition-colors" />
                            )}
                            <p className="text-fg truncate text-xs font-semibold sm:text-sm">
                              {version.name}
                            </p>
                          </div>
                          <p className="text-fg-muted mt-1 text-[11px] sm:text-xs">
                            Phiên bản v{version.versionNumber} · {version.criterionCount} tiêu chí
                          </p>
                        </div>
                      </div>

                      <div className="border-line mt-2.5 flex items-center justify-between border-t pt-2">
                        <span className="text-fg-subtle text-[11px] font-medium">
                          {getScopeLabel(version.publicationScope)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onInspectVersion(version);
                          }}
                          className="text-fg-muted hover:text-accent hover:bg-surface-2 inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors"
                          title="Xem chi tiết các tiêu chí"
                        >
                          <Eye className="size-3.5" />
                          <span>Xem chi tiết</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {filteredVersions.length === 0 && (
                <p className="py-2.5 text-center text-xs text-slate-500">
                  Không tìm thấy bộ tiêu chí nào khớp.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Card 2: Khung thời gian tổ chức đợt */}
      <div className="flex flex-1 flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
        <div>
          <h2 className="text-accent text-xs font-bold tracking-wider uppercase sm:text-sm">
            Khung thời gian tổ chức đợt
          </h2>

          <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
            <div>
              <label
                className="block text-xs font-semibold text-slate-700 uppercase"
                htmlFor="cycle-start"
              >
                BẮT ĐẦU <span className="text-rose-600">*</span>
              </label>
              <input
                id="cycle-start"
                type="datetime-local"
                value={startDate}
                min={todayMin}
                onChange={(e) => onStartDateChange(e.target.value)}
                className={cn(
                  'mt-1.5 h-10 w-full rounded-lg border bg-white px-3 text-xs text-slate-900 outline-none sm:text-sm',
                  isStartInPast
                    ? 'border-rose-300 focus:border-rose-500'
                    : 'focus:border-accent border-slate-200',
                )}
              />
              {isStartInPast ? (
                <p className="mt-1 text-[11px] font-medium text-rose-600">
                  Thời gian bắt đầu không được ở trong quá khứ.
                </p>
              ) : (
                <p className="mt-1 text-[11px] text-slate-500">Tối thiểu từ ngày hôm nay.</p>
              )}
            </div>

            <div>
              <label
                className="block text-xs font-semibold text-slate-700 uppercase"
                htmlFor="cycle-end"
              >
                KẾT THÚC <span className="text-rose-600">*</span>
              </label>
              <input
                id="cycle-end"
                type="datetime-local"
                value={endDate}
                min={startDate || todayMin}
                onChange={(e) => onEndDateChange(e.target.value)}
                className={cn(
                  'mt-1.5 h-10 w-full rounded-lg border bg-white px-3 text-xs text-slate-900 outline-none sm:text-sm',
                  isEndBeforeStart
                    ? 'border-rose-300 focus:border-rose-500'
                    : 'focus:border-accent border-slate-200',
                )}
              />
              {isEndBeforeStart ? (
                <p className="mt-1 text-[11px] font-medium text-rose-600">
                  Thời gian kết thúc phải sau ngày bắt đầu.
                </p>
              ) : (
                <p className="mt-1 text-[11px] text-slate-500">Không được trước ngày bắt đầu.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modal xem chi tiết bộ tiêu chí */}
      <CriteriaDetailModal
        version={inspectingVersion}
        isOpen={Boolean(inspectingVersion)}
        isSelected={scoringRuleSetVersionId === inspectingVersion?.id}
        onClose={() => onInspectVersion(null)}
        onSelect={(selectedId) => onSelectVersion(selectedId)}
      />
    </div>
  );
}
