'use client';

import { AlertCircle, BookOpenCheck, ExternalLink, Plus, RefreshCw, Search } from 'lucide-react';
import Link from 'next/link';

import { Button, buttonVariants } from '@/components/ui/button';
import {
  type AdmissionCycleType,
  type CycleCreationOption,
  type CycleCriteriaVersionOption,
  REVIEW_CYCLE_TYPE_LABELS,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { useOpenChildWorkspaceTab } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';
import { cn } from '@/lib/utils';

import { getScopeLabel } from '../lib/cycle-create-utils';
import { CycleQuestionCard } from './cycle-question-card';

interface CycleCreateStepCriteriaProps {
  availableVersions: CycleCriteriaVersionOption[];
  criteriaSearch: string;
  errorMessage?: string | null;
  filteredVersions: CycleCriteriaVersionOption[];
  isActive: boolean;
  isCompleted: boolean;
  isError?: boolean;
  isRefreshing: boolean;
  isWarning: boolean;
  onCriteriaSearchChange: (value: string) => void;
  onRefreshOptions: () => void;
  onSelectVersion: (versionId: string) => void;
  scoringCreateHref: string;
  scoringRuleSetVersionId: string;
  selectedProgram?: CycleCreationOption;
  type: AdmissionCycleType;
}

/** Câu 3: Clean Google Forms radio list for picking the published scoring criteria version. */
export function CycleCreateStepCriteria({
  availableVersions,
  criteriaSearch,
  errorMessage,
  filteredVersions,
  isActive,
  isCompleted,
  isError = false,
  isRefreshing,
  isWarning,
  onCriteriaSearchChange,
  onRefreshOptions,
  onSelectVersion,
  scoringCreateHref,
  scoringRuleSetVersionId,
  selectedProgram,
  type,
}: CycleCreateStepCriteriaProps) {
  const openChildTab = useOpenChildWorkspaceTab();

  const handleOpenChildTab =
    (href: string, stopPropagation = false) =>
    (event: React.MouseEvent<HTMLAnchorElement>) => {
      if (stopPropagation) {
        event.stopPropagation();
      }
      if (!event.ctrlKey && !event.metaKey && event.button === 0) {
        event.preventDefault();
        openChildTab(href);
      }
    };

  return (
    <CycleQuestionCard
      id="create-step-3"
      isActive={isActive}
      isCompleted={isCompleted}
      isWarning={isWarning}
      question="Áp dụng bộ tiêu chí xét duyệt nào?"
      required
      hint={
        isWarning
          ? 'Bạn vừa đổi chương trình hoặc loại đợt — vui lòng chọn lại bộ tiêu chí phù hợp.'
          : undefined
      }
      headerActionSlot={
        selectedProgram ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isRefreshing}
              onClick={onRefreshOptions}
              className="hover:bg-drive-bg inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2.5 text-xs font-medium text-slate-600 transition-colors disabled:opacity-50 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              <RefreshCw className={cn('size-3', isRefreshing && 'animate-spin')} />
              <span>Làm mới</span>
            </button>
            <Link
              href={scoringCreateHref}
              onClick={handleOpenChildTab(scoringCreateHref)}
              className="text-drive-blue hover:bg-drive-blue-container/60 inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-semibold transition-colors dark:text-blue-300"
            >
              <Plus className="size-3" />
              <span>Tạo mới</span>
            </Link>
          </div>
        ) : undefined
      }
    >
      {isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <span className="flex items-center gap-2 font-medium">
            <AlertCircle className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>{errorMessage || 'Không thể tải danh sách bộ tiêu chí.'}</span>
          </span>
          <button
            type="button"
            onClick={onRefreshOptions}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 shadow-2xs transition-colors hover:bg-rose-100/70 dark:bg-neutral-900 dark:text-rose-300"
          >
            <RefreshCw className="size-3" />
            <span>Thử lại</span>
          </button>
        </div>
      ) : isRefreshing && availableVersions.length === 0 ? (
        <div className="flex items-center gap-2 py-3 text-xs text-slate-500 dark:text-neutral-400">
          <RefreshCw className="text-drive-blue size-3.5 animate-spin" />
          <span>Đang đồng bộ danh sách bộ tiêu chí...</span>
        </div>
      ) : !selectedProgram ? (
        <p className="py-2 text-xs text-slate-500 dark:text-neutral-400">
          Vui lòng chọn chương trình ở câu trên trước.
        </p>
      ) : availableVersions.length === 0 ? (
        <div className="bg-drive-bg flex flex-col items-center justify-center rounded-xl px-4 py-5 text-center dark:bg-neutral-800/60">
          <BookOpenCheck className="text-drive-blue size-5" />
          <p className="mt-2 text-xs font-semibold text-slate-800 sm:text-sm dark:text-neutral-100">
            Chưa có bộ tiêu chí {REVIEW_CYCLE_TYPE_LABELS[type].toLowerCase()} đã công bố
          </p>
          <p className="mt-0.5 max-w-md text-xs text-slate-500 dark:text-neutral-400">
            Khóa {selectedProgram.entryCohortCode} · loại &quot;{REVIEW_CYCLE_TYPE_LABELS[type]}
            &quot;.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              disabled={isRefreshing}
              onClick={onRefreshOptions}
              className="h-8 px-3 text-xs"
            >
              <RefreshCw className={cn('size-3.5', isRefreshing && 'animate-spin')} />
              <span>Làm mới</span>
            </Button>
            <Link
              href={scoringCreateHref}
              onClick={handleOpenChildTab(scoringCreateHref)}
              className={cn(
                buttonVariants({ variant: 'drive-primary', shape: 'pill', size: 'pill-sm' }),
                'h-8 px-3.5 text-xs',
              )}
            >
              <Plus className="size-3.5" />
              <span>Tạo bộ tiêu chí mới</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {availableVersions.length > 2 && (
            <div className="relative">
              <Search className="absolute top-2.5 left-0 size-4 text-slate-400" />
              <input
                type="text"
                value={criteriaSearch}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                  }
                }}
                onChange={(e) => onCriteriaSearchChange(e.target.value)}
                placeholder="Tìm kiếm bộ tiêu chí..."
                className="focus:border-drive-blue h-9 w-full border-0 border-b border-slate-200 bg-transparent pr-2 pl-6 text-xs text-slate-900 outline-none focus:border-b-2 sm:text-sm dark:border-neutral-700 dark:text-neutral-100"
              />
            </div>
          )}

          <div
            role="radiogroup"
            aria-label="Bộ tiêu chí áp dụng"
            className="max-h-64 space-y-1 overflow-y-auto pr-0.5"
          >
            {filteredVersions.map((version) => {
              const isSelected = scoringRuleSetVersionId === version.id;
              const inspectHref = `/dashboard/scoring?action=manage&ruleSetId=${version.scoringRuleSetId}&versionId=${version.id}`;
              return (
                <div
                  key={version.id}
                  role="radio"
                  aria-checked={isSelected}
                  tabIndex={0}
                  onClick={() => onSelectVersion(version.id)}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) {
                      return;
                    }
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectVersion(version.id);
                    }
                  }}
                  className={cn(
                    'flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-2 transition-colors select-none',
                    isSelected
                      ? 'bg-drive-blue-container/40 dark:bg-blue-950/40'
                      : 'hover:bg-drive-bg dark:hover:bg-neutral-800/70',
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden="true"
                      className={cn(
                        'grid size-4.5 shrink-0 place-items-center rounded-full border-2 transition-colors',
                        isSelected
                          ? 'border-drive-blue dark:border-blue-400'
                          : 'border-slate-400/80 dark:border-neutral-600',
                      )}
                    >
                      {isSelected && (
                        <span className="bg-drive-blue size-2 rounded-full dark:bg-blue-400" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-neutral-100">
                        {version.name}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-neutral-400">
                        v{version.versionNumber} · {version.criterionCount} tiêu chí ·{' '}
                        {getScopeLabel(version.publicationScope)}
                      </p>
                    </div>
                  </div>

                  <Link
                    href={inspectHref}
                    onClick={handleOpenChildTab(inspectHref, true)}
                    className="text-drive-blue hover:bg-drive-blue-container/60 inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full px-2.5 text-xs font-semibold transition-colors dark:text-blue-300"
                    title="Mở bộ tiêu chí trong thẻ hệ thống mới"
                  >
                    <span>Xem</span>
                    <ExternalLink className="size-3" />
                  </Link>
                </div>
              );
            })}
          </div>

          {filteredVersions.length === 0 && (
            <p className="py-2 text-center text-xs text-slate-500 dark:text-neutral-400">
              Không tìm thấy bộ tiêu chí nào khớp.
            </p>
          )}
        </div>
      )}
    </CycleQuestionCard>
  );
}
