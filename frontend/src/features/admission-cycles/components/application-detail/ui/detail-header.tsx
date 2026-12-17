'use client';

import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  GraduationCap,
  List,
  RotateCcw,
} from 'lucide-react';
import Link from 'next/link';
import { Fragment, useState } from 'react';

import { BreadcrumbBack, type BreadcrumbItem } from '@/components/ui/breadcrumb-back';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { clearCycleApplicationsReturnState } from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-helpers';
import { useIsMobileViewport } from '@/hooks/use-is-mobile-viewport';
import { cn } from '@/lib/utils';

interface DetailHeaderProps {
  activeIndex?: number;
  canFinishReview: boolean;
  criterionTitle?: string;
  cycleId: string;
  detail: {
    outcomeStatus?: string | null;
    status?: string | null;
  };
  finishPending: boolean;
  fromCriterionFilter?: boolean;
  isStaleRevision: boolean;
  onBackToOverview?: () => void;
  onFinishClick: () => void;
  onNextCriterion?: () => void;
  onPrevCriterion?: () => void;
  onRejectEarly?: () => void;
  onReopenReview?: () => void;
  onShowLetter: () => void;
  onShowPlan: () => void;
  pendingCriterionNames?: string[];
  reopenPending?: boolean;
  studentCode?: string | null;
  totalCriteriaCount?: number;
  viewStage?: 'overview' | 'form';
}

/** Header điều hướng linh hoạt giữa Màn tổng quan tiêu chí và Màn Google Form toàn màn. */
export function DetailHeader({
  activeIndex = 0,
  canFinishReview,
  criterionTitle = 'Biểu mẫu tiêu chí',
  cycleId,
  detail,
  finishPending,
  fromCriterionFilter = false,
  isStaleRevision,
  onBackToOverview,
  onFinishClick,
  onNextCriterion,
  onPrevCriterion,
  onRejectEarly,
  onReopenReview,
  onShowLetter,
  onShowPlan,
  pendingCriterionNames = [],
  reopenPending,
  studentCode,
  totalCriteriaCount = 0,
  viewStage = 'overview',
}: DetailHeaderProps) {
  const isMobileViewport = useIsMobileViewport();
  const [showFinishBlockedModal, setShowFinishBlockedModal] = useState(false);
  const pendingCriterionCount = pendingCriterionNames.length;
  const finishBlocked = !canFinishReview && !isStaleRevision && !finishPending;
  const finishBlockedMessage =
    pendingCriterionCount > 0
      ? `Còn ${pendingCriterionCount} tiêu chí chưa chấm. Chấm hết các tiêu chí đã nộp để duyệt xong.`
      : 'Chấm hết các tiêu chí đã nộp để duyệt xong.';
  let finishTooltip = 'Hoàn tất duyệt và gửi kết quả cho sinh viên';
  if (isStaleRevision) {
    finishTooltip = 'Sinh viên đã cập nhật hồ sơ. Tải bản mới để tiếp tục duyệt.';
  } else if (finishBlocked) {
    finishTooltip = finishBlockedMessage;
  }

  const handleFinishButtonClick = () => {
    if (isStaleRevision || finishPending) {
      return;
    }
    if (!canFinishReview) {
      if (isMobileViewport) {
        setShowFinishBlockedModal(true);
      }
      return;
    }
    onFinishClick();
  };

  const isClassAssigned =
    detail?.outcomeStatus === 'CLASS_ASSIGNED' || detail?.status === 'CLASS_ASSIGNED';
  const isDecided =
    detail?.status === 'APPROVED' ||
    detail?.status === 'REJECTED' ||
    detail?.status === 'NEEDS_SUPPLEMENT' ||
    isClassAssigned;

  const breadcrumbCurrent = studentCode && studentCode !== 'N/A' ? studentCode : 'Chi tiết hồ sơ';
  const applicationsHref = `/dashboard/admission-cycles/${cycleId}/applications`;
  const cycleDetailHref = `/dashboard/admission-cycles/${cycleId}`;
  const breadcrumbAncestors: BreadcrumbItem[] = [
    {
      href: cycleDetailHref,
      label: 'Chi tiết',
      onClick: () => clearCycleApplicationsReturnState(cycleId),
    },
    {
      href: applicationsHref,
      label: 'Duyệt hồ sơ',
    },
  ];

  let primaryAction = null;
  if (!isDecided) {
    // Giữ nút có thể nhận hover/tap khi chưa đủ điều kiện: PC hiện tooltip,
    // mobile mở modal giải thích. Vì vậy dùng aria-disabled thay vì disabled.
    primaryAction = (
      <SimpleTooltip
        content={finishTooltip}
        side="bottom"
        align="end"
        contentClassName="max-w-64 whitespace-normal leading-relaxed"
      >
        <Button
          type="button"
          variant="drive-primary"
          shape="pill"
          size="pill"
          disabled={isStaleRevision || finishPending}
          aria-disabled={!canFinishReview || undefined}
          onClick={handleFinishButtonClick}
          className={cn(
            viewStage === 'overview' ? 'max-sm:h-10 max-sm:flex-1' : undefined,
            !canFinishReview &&
              'cursor-not-allowed opacity-50 hover:bg-(--theme-button-bg) active:translate-y-0',
          )}
        >
          {finishPending ? 'Đang xử lý...' : 'Duyệt xong'}
        </Button>
      </SimpleTooltip>
    );
  } else if (!isClassAssigned && onReopenReview) {
    primaryAction = (
      <Button
        type="button"
        variant="drive-outline-accent"
        shape="pill"
        size="pill"
        disabled={reopenPending}
        onClick={onReopenReview}
        className={viewStage === 'overview' ? 'max-sm:h-10 max-sm:flex-1' : undefined}
        title="Mở lại hồ sơ để chấm điểm lại"
      >
        <RotateCcw className="size-3.5 sm:size-4" aria-hidden="true" />
        <span>{reopenPending ? 'Đang mở...' : 'Chấm lại'}</span>
      </Button>
    );
  }

  let leftNavigation;
  let mobileBreadcrumbCurrent: string | null = null;
  if (viewStage === 'form' && !fromCriterionFilter && onBackToOverview) {
    leftNavigation = (
      <button
        type="button"
        onClick={onBackToOverview}
        className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full pr-3 pl-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 sm:text-sm dark:text-neutral-100 dark:hover:bg-neutral-800"
      >
        <ArrowLeft className="size-4 shrink-0" aria-hidden="true" />
        <span className="truncate">Quay lại</span>
      </button>
    );
  } else if (viewStage === 'form' && fromCriterionFilter) {
    mobileBreadcrumbCurrent = criterionTitle;
    leftNavigation = (
      <BreadcrumbBack
        ancestors={breadcrumbAncestors}
        href={applicationsHref}
        parentLabel="Duyệt hồ sơ"
        currentLabel={criterionTitle}
        backLabel="Quay lại danh sách hồ sơ"
      />
    );
  } else {
    mobileBreadcrumbCurrent = breadcrumbCurrent;
    leftNavigation = (
      <BreadcrumbBack
        ancestors={breadcrumbAncestors}
        href={applicationsHref}
        parentLabel="Duyệt hồ sơ"
        currentLabel={breadcrumbCurrent}
        currentClassName="tabular-nums"
        backLabel="Quay lại danh sách hồ sơ"
      />
    );
  }

  const canStep = viewStage === 'form' && totalCriteriaCount > 1;

  return (
    <div className="shrink-0 space-y-1.5 pb-2.5 sm:pb-3.5">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 sm:gap-3">
        <div
          className={`flex min-w-0 items-center gap-1.5 sm:gap-2 ${mobileBreadcrumbCurrent !== null ? 'max-sm:basis-full' : ''}`}
        >
          {leftNavigation}
          {mobileBreadcrumbCurrent !== null && (
            <nav
              aria-label="Đường dẫn trang trên di động"
              className="flex min-w-0 items-center gap-1 overflow-hidden text-xs font-medium whitespace-nowrap text-slate-500 sm:hidden dark:text-neutral-400"
            >
              {breadcrumbAncestors.map((item, idx) => (
                <Fragment key={`${item.label}-${idx}`}>
                  {item.href ? (
                    <Link
                      href={item.href}
                      onClick={item.onClick}
                      className="hover:text-drive-blue shrink-0 rounded-sm py-0.5 transition-colors"
                    >
                      {item.label}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={item.onClick}
                      className="hover:text-drive-blue shrink-0 cursor-pointer rounded-sm py-0.5 transition-colors"
                    >
                      {item.label}
                    </button>
                  )}
                  <ChevronRight
                    aria-hidden="true"
                    className="size-3.5 shrink-0 text-slate-400 dark:text-neutral-500"
                  />
                </Fragment>
              ))}
              <span
                aria-current="page"
                className="min-w-0 truncate py-0.5 font-semibold text-slate-800 tabular-nums dark:text-neutral-100"
                title={mobileBreadcrumbCurrent}
              >
                {mobileBreadcrumbCurrent}
              </span>
            </nav>
          )}
          {viewStage === 'form' && fromCriterionFilter && onBackToOverview && (
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              onClick={onBackToOverview}
              className="inline-flex"
              title="Xem toàn bộ danh sách tiêu chí của sinh viên"
            >
              <List className="mr-1 size-3.5 sm:mr-1.5" aria-hidden="true" />
              <span className="sm:hidden">Tất cả</span>
              <span className="hidden sm:inline">Tất cả tiêu chí</span>
            </Button>
          )}
        </div>

        <div
          className={cn(
            'ml-auto flex shrink-0 items-center gap-2',
            viewStage === 'overview' &&
              'max-sm:border-line max-sm:bg-drive-surface/95 max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-30 max-sm:ml-0 max-sm:border-t max-sm:px-4 max-sm:pt-2.5 max-sm:pb-[max(0.625rem,env(safe-area-inset-bottom))] max-sm:shadow-[0_-4px_16px_rgba(15,23,42,0.06)] max-sm:backdrop-blur-md',
          )}
        >
          {canStep && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={activeIndex <= 0}
                onClick={onPrevCriterion}
                aria-label="Tiêu chí trước"
                title="Tiêu chí trước"
                className="grid size-8 cursor-pointer place-items-center rounded-full border border-slate-200/90 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-35 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </button>
              <span className="min-w-9 text-center text-xs font-semibold text-slate-500 tabular-nums dark:text-neutral-400">
                {activeIndex + 1}/{totalCriteriaCount}
              </span>
              <button
                type="button"
                disabled={activeIndex >= totalCriteriaCount - 1}
                onClick={onNextCriterion}
                aria-label="Tiêu chí tiếp theo"
                title="Tiêu chí tiếp theo"
                className="grid size-8 cursor-pointer place-items-center rounded-full border border-slate-200/90 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-35 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {viewStage === 'overview' && (
            <DropdownMenu>
              <DropdownMenuTrigger
                type="button"
                title="Tài liệu giấy"
                aria-label="Tài liệu giấy"
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-slate-300/80 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-blue-500/35 focus-visible:outline-none max-sm:h-10 max-sm:flex-1 max-sm:justify-center sm:h-10 sm:px-4 sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
              >
                <FileText
                  className="text-drive-blue size-4 dark:text-blue-300"
                  aria-hidden="true"
                />
                <span>
                  Tài liệu<span className="hidden min-[380px]:inline"> giấy</span>
                </span>
                <ChevronDown
                  className="size-3.5 text-slate-500 dark:text-neutral-400"
                  aria-hidden="true"
                />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side="bottom"
                align="end"
                className="min-w-[210px] rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl dark:border-neutral-700 dark:bg-[#1e1f20]"
              >
                <DropdownMenuItem
                  onClick={onShowLetter}
                  className="rounded-xl px-3 py-2.5 text-xs sm:text-sm"
                >
                  <FileText
                    className="text-drive-blue size-4 dark:text-blue-300"
                    aria-hidden="true"
                  />
                  <span>Đơn xét tuyển</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={onShowPlan}
                  className="rounded-xl px-3 py-2.5 text-xs sm:text-sm"
                >
                  <GraduationCap
                    className="size-4 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <span>Kế hoạch học tập</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {primaryAction}
        </div>
      </div>

      {!isDecided && pendingCriterionCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          <p role="status" className="text-fg-muted text-xs tabular-nums">
            Đã chấm {totalCriteriaCount - pendingCriterionCount}/{totalCriteriaCount}
            {' · '}Còn {pendingCriterionCount} tiêu chí
          </p>
          {onRejectEarly && (
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill"
              className="max-sm:h-10"
              disabled={isStaleRevision || finishPending}
              onClick={onRejectEarly}
            >
              Chốt không đạt
            </Button>
          )}
        </div>
      )}

      <ConfirmationModal
        isOpen={showFinishBlockedModal}
        onClose={() => setShowFinishBlockedModal(false)}
        onConfirm={() => setShowFinishBlockedModal(false)}
        variant="warning"
        title="Chưa thể duyệt xong"
        description="Chấm hết các tiêu chí đã nộp để duyệt xong."
        confirmText="Đã hiểu"
        showCancel={false}
        closeOnBackdropClick
        maxWidth="md"
      >
        {pendingCriterionCount > 0 && (
          <div className="rounded-xl border border-amber-200/80 bg-amber-50/80 px-3.5 py-3 text-xs dark:border-amber-900/60 dark:bg-amber-950/40">
            <p className="font-semibold text-amber-900 dark:text-amber-100">
              Còn {pendingCriterionCount} tiêu chí chưa chấm
            </p>
            <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-amber-800 dark:text-amber-200">
              {pendingCriterionNames.slice(0, 5).map((name, index) => (
                <li key={`${name}-${index}`}>{name}</li>
              ))}
              {pendingCriterionCount > 5 && (
                <li>... và {pendingCriterionCount - 5} tiêu chí khác</li>
              )}
            </ul>
          </div>
        )}
      </ConfirmationModal>
    </div>
  );
}

export function StaleRevisionBanner({ onReload }: { onReload: () => void }) {
  return (
    <DismissibleNotice
      role="alert"
      className="flex flex-col gap-3 rounded-2xl border border-amber-300/80 bg-amber-50/90 px-4 py-3 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between sm:text-sm dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-100"
    >
      <p className="font-medium">Sinh viên đã cập nhật hồ sơ. Tải bản mới để tiếp tục duyệt.</p>
      <Button
        type="button"
        shape="pill"
        size="pill-sm"
        onClick={onReload}
        className="w-full shrink-0 bg-amber-700 text-white hover:bg-amber-800 sm:w-auto"
      >
        Tải bản mới
      </Button>
    </DismissibleNotice>
  );
}
