'use client';

import { ArrowDown, ArrowUp, ArrowUpDown, FileText, Info, UserPlus } from 'lucide-react';
import type { ReactNode, RefObject } from 'react';
import { createPortal } from 'react-dom';

import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { PinnedPaginationFooter } from '@/components/ui/pagination';
import type { ViewMode } from '@/components/ui/view-mode-switch';
import type { SortDimension } from '@/features/admission-cycles/components/applications-filter-card';
import type { CycleTableSortColumn } from '@/features/admission-cycles/components/cycle-applications/hooks/use-cycle-applications-filters';
import type { CycleApplicationItemProps } from '@/features/admission-cycles/components/cycle-applications/lib/cycle-application-item';
import {
  type AppListTab,
  REVIEWER_PAGE_SIZE,
} from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-constants';
import { CycleApplicationCard } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-application-card';
import { CycleApplicationRow } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-application-row';
import { CycleApplicationsSkeleton } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-applications-skeleton';

interface CycleApplicationsTableProps {
  appListTab: AppListTab;
  isCycleEnded?: boolean;
  onOpenRemindModal?: (app: any) => void;
  bulkConfirmTargets: any[];
  canApprove: boolean;
  canConfirmApp: (app: any) => boolean;
  confirmActionLabel: string;
  criterionDisplayFields: any[];
  criterionSubmissionByAppId: Map<string, any>;
  hasUpdatePermission: boolean;
  isCriteriaLoading: boolean;
  isCriteriaError: boolean;
  isFullViewport?: boolean;
  onRetryCriteria: () => void;
  isCriterionMode: boolean;
  loadingDocId: string | null;
  onBulkConfirmOpen: () => void;
  onConfirmOutcome: (app: any) => void;
  onBeforeOpenApplication?: () => void;
  onOpenPaperDialog: (studentCode: string) => void;
  onQuickFinish?: (appId: string) => void;
  onQuickReopen?: (appId: string) => void;
  readyForClassIds?: Set<string>;
  quickFinishAppId?: string | null;
  quickReopenAppId?: string | null;
  onOpenLetter: (app: any) => void;
  onOpenPlan: (app: any) => void;
  onReceiptConfirm: (app: any) => void;
  onSort: (column: CycleTableSortColumn) => void;
  onPageChange: (page: number) => void;
  page: number;
  pageSize?: number;
  paginationHost?: HTMLDivElement | null;
  onPageSizeChange?: (pageSize: number) => void;
  isPageLoading: boolean;
  reviewerAppsIsPending: boolean;
  reviewerAppsIsFetching?: boolean;
  selectedCriterion: any;
  sortAttrKey: string | null;
  sortDimension: SortDimension;
  sortDirection: 'asc' | 'desc';
  statusBar?: ReactNode;
  tableColumnOf: (
    dimension: SortDimension,
  ) => 'student' | 'submittedAt' | 'score' | 'status' | null;
  tabTotal: number;
  tableScrollRef?: RefObject<HTMLDivElement | null>;
  viewMode?: ViewMode;
  visibleApps: any[];
  cycleId: string;
}

// Bảng danh sách hồ sơ chuẩn Google Drive + phân trang cố định chân khung
export function CycleApplicationsTable({
  appListTab,
  bulkConfirmTargets,
  canApprove,
  canConfirmApp,
  confirmActionLabel,
  criterionDisplayFields,
  criterionSubmissionByAppId,
  cycleId,
  hasUpdatePermission,
  isCriteriaLoading,
  isCriteriaError,
  isCycleEnded = false,
  isFullViewport = false,
  onRetryCriteria,
  isCriterionMode,
  loadingDocId,
  onBulkConfirmOpen,
  onConfirmOutcome,
  onBeforeOpenApplication,
  onOpenLetter,
  onOpenPaperDialog,
  onOpenPlan,
  onReceiptConfirm,
  onOpenRemindModal,
  onQuickFinish,
  onQuickReopen,
  quickFinishAppId,
  quickReopenAppId,
  readyForClassIds,
  onSort,
  onPageChange,
  page,
  pageSize,
  paginationHost,
  onPageSizeChange,
  isPageLoading,
  reviewerAppsIsPending,
  reviewerAppsIsFetching = false,
  selectedCriterion,
  sortAttrKey,
  sortDimension,
  sortDirection,
  statusBar,
  tableColumnOf,
  tabTotal,
  tableScrollRef,
  viewMode = 'list',
  visibleApps,
}: CycleApplicationsTableProps) {
  const effectivePageSize = pageSize ?? REVIEWER_PAGE_SIZE;
  const isUpdating = isPageLoading || reviewerAppsIsFetching || isCriteriaLoading;
  const isInitialLoading =
    visibleApps.length === 0 &&
    (reviewerAppsIsPending || isPageLoading || (isCriterionMode && isCriteriaLoading));

  const renderTableSortIcon = (column: CycleTableSortColumn) => {
    const isActive = column.startsWith('attr:')
      ? sortDimension === 'criterionAttr' && sortAttrKey === column.slice('attr:'.length)
      : tableColumnOf(sortDimension) === column;

    if (!isActive) {
      return (
        <ArrowUpDown className="size-3.5 shrink-0 opacity-55 transition-opacity group-hover/sort:opacity-100" />
      );
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="size-3.5 shrink-0 stroke-[2.5]" />
    ) : (
      <ArrowDown className="size-3.5 shrink-0 stroke-[2.5]" />
    );
  };

  const showStatusColumn = appListTab !== 'PENDING';
  const criterionFieldCount = isCriterionMode ? Math.max(criterionDisplayFields.length, 1) : 0;
  const actionColumnWidth = isCriterionMode ? 244 : 216;
  const tableMinWidth = Math.max(
    900,
    220 +
      136 +
      164 +
      144 +
      (showStatusColumn ? 164 : 0) +
      (isCriterionMode ? 224 + criterionFieldCount * 168 : 0) +
      actionColumnWidth,
  );

  const totalPages = Math.max(1, Math.ceil(tabTotal / effectivePageSize));
  const skeletonColumns =
    (showStatusColumn ? 5 : 4) + (isCriterionMode ? 1 + criterionFieldCount : 0);

  const emptyTitle =
    tabTotal === 0
      ? appListTab === 'ALL'
        ? 'Chưa có hồ sơ nào'
        : appListTab === 'UNSUBMITTED'
          ? 'Không có sinh viên nào chưa nộp hồ sơ'
          : appListTab === 'PENDING'
            ? isCycleEnded
              ? 'Chưa có hồ sơ nào không đạt'
              : 'Chưa có hồ sơ nào chờ duyệt'
            : isCycleEnded
              ? 'Chưa có hồ sơ nào đạt'
              : 'Chưa có hồ sơ nào đã duyệt'
      : 'Không có hồ sơ nào phù hợp với bộ lọc hiện tại';

  const emptySubtitle =
    tabTotal === 0
      ? 'Khi sinh viên nộp hồ sơ trực tuyến hoặc cán bộ ghi nhận đơn giấy, danh sách sẽ hiển thị tại đây.'
      : 'Thử thay đổi từ khóa hoặc xóa bớt bộ lọc để tìm kiếm lại.';

  const buildItemProps = (app: any): CycleApplicationItemProps => ({
    app,
    canApprove,
    canConfirmApp,
    canReviewCriterion:
      canApprove &&
      (appListTab === 'PENDING' || appListTab === 'ALL') &&
      !isCriteriaError &&
      !isCriteriaLoading,
    confirmActionLabel,
    criterionDisplayFields,
    criterionSubmissionByAppId,
    cycleId,
    hasUpdatePermission,
    isCriterionMode,
    isCycleEnded,
    isFinishing: quickFinishAppId === app.id,
    isReadyForClass: readyForClassIds ? readyForClassIds.has(app.id) : false,
    isReopening: quickReopenAppId === app.id,
    loadingDocId,
    onBeforeOpenApplication,
    onConfirmOutcome,
    onOpenLetter,
    onOpenPaperDialog,
    onOpenPlan,
    onOpenRemindModal,
    onQuickFinish,
    onQuickReopen,
    onReceiptConfirm,
    selectedCriterion,
    showStatusColumn: appListTab !== 'PENDING',
  });

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 pt-1">
      {isCycleEnded && appListTab === 'UNSUBMITTED' && (
        <DismissibleNotice
          role="status"
          dismissKey={cycleId}
          className="flex shrink-0 items-center gap-2.5 rounded-2xl border border-blue-200/70 bg-blue-50/60 px-4 py-3 text-xs text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300"
        >
          <Info className="size-4 shrink-0 text-blue-600 dark:text-blue-400" />
          <span>
            Đợt xét duyệt đã kết thúc. Những sinh viên chưa nộp hồ sơ sẽ không được đưa vào danh
            sách xét lên lớp mới và được giữ lại để theo dõi/thống kê.
          </span>
        </DismissibleNotice>
      )}

      {isCriterionMode && isCriteriaError && (
        <DismissibleNotice
          role="alert"
          className="border-danger/20 bg-danger-soft text-danger flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border p-4 text-sm"
        >
          <span>Không thể tải minh chứng và kết quả duyệt tiêu chí.</span>
          <button
            type="button"
            onClick={onRetryCriteria}
            className="focus-visible:ring-ring cursor-pointer rounded-full px-3 py-1.5 font-semibold underline focus-visible:ring-2"
          >
            Thử lại
          </button>
        </DismissibleNotice>
      )}

      {/* Nút xác nhận nhanh toàn bộ hồ sơ đạt trong danh sách đang hiển thị */}
      {canApprove && bulkConfirmTargets.length > 0 && (
        <DismissibleNotice
          role="status"
          dismissKey={bulkConfirmTargets.length}
          className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-2.5 dark:border-emerald-900/60 dark:bg-emerald-950/40"
        >
          <p className="text-xs text-emerald-900 dark:text-emerald-200">
            Có <strong>{bulkConfirmTargets.length}</strong> hồ sơ Đạt và chờ xếp lớp trong danh sách
            đang hiển thị. Cho vào lớp tất cả cùng lúc.
          </p>
          <button
            type="button"
            onClick={onBulkConfirmOpen}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 text-xs font-semibold whitespace-nowrap text-white transition-colors hover:bg-emerald-700"
          >
            <UserPlus className="size-3.5" />
            {confirmActionLabel}
          </button>
        </DismissibleNotice>
      )}

      {statusBar}

      {paginationHost &&
        !isInitialLoading &&
        (visibleApps.length > 0 || totalPages > 1) &&
        createPortal(
          <PinnedPaginationFooter
            fixedBelowLg
            page={page}
            totalPages={totalPages}
            totalItems={tabTotal}
            itemLabel="hồ sơ"
            pageSize={effectivePageSize}
            pageSizeOptions={[10, 20, 50]}
            onPageSizeChange={onPageSizeChange}
            onPageChange={onPageChange}
          />,
          paginationHost,
        )}

      {isInitialLoading ? (
        <CycleApplicationsSkeleton
          rows={effectivePageSize}
          skeletonColumns={skeletonColumns}
          viewMode={viewMode}
        />
      ) : visibleApps.length === 0 ? (
        <div className="flex flex-col gap-3">
          <div className="border-line-strong/70 bg-drive-surface/50 flex flex-col items-center justify-center rounded-2xl border border-dashed p-8 text-center sm:p-12 dark:bg-neutral-900/40">
            <div
              aria-hidden="true"
              className="bg-drive-blue-container text-drive-blue grid size-14 place-items-center rounded-2xl shadow-2xs"
            >
              <FileText className="size-7" />
            </div>
            <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-neutral-100">
              {emptyTitle}
            </h3>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500 sm:text-sm dark:text-neutral-400">
              {emptySubtitle}
            </p>
          </div>
        </div>
      ) : (
        <div aria-busy={isUpdating} className="flex min-h-0 flex-1 flex-col gap-3">
          {/* Mobile luôn hiển thị dạng thẻ; Desktop hiển thị dạng thẻ khi chọn chế độ lưới */}
          <div
            ref={viewMode === 'grid' ? tableScrollRef : undefined}
            className={
              isFullViewport
                ? `min-h-0 w-full flex-1 overflow-y-auto overscroll-contain ${viewMode === 'list' ? 'md:hidden' : ''}`
                : `w-full ${viewMode === 'list' ? 'md:hidden' : ''}`
            }
          >
            <div
              className={
                viewMode === 'grid'
                  ? 'grid grid-cols-1 gap-3 pb-1 md:grid-cols-2 xl:grid-cols-3'
                  : 'space-y-2.5 pb-1'
              }
            >
              {visibleApps.map((app: any) => (
                <CycleApplicationCard key={app.id} {...buildItemProps(app)} />
              ))}
            </div>
          </div>

          {/* Desktop: bảng dữ liệu chuẩn Google Drive */}
          {viewMode === 'list' && (
            <div className="hidden min-h-0 flex-1 flex-col overflow-hidden rounded-t-2xl md:flex">
              <div
                ref={tableScrollRef}
                role="region"
                aria-label="Danh sách hồ sơ xét tuyển"
                tabIndex={0}
                className={`w-full overflow-auto focus-visible:-outline-offset-2 [&::-webkit-scrollbar]:h-3 [&::-webkit-scrollbar-thumb:horizontal]:bg-(--scrollbar-thumb-active) [&::-webkit-scrollbar-track:horizontal]:bg-(--scrollbar-track-main) ${
                  isFullViewport
                    ? 'min-h-0 flex-1 overscroll-contain'
                    : 'max-h-[60dvh] lg:max-h-[max(12rem,calc(100cqh-3.5rem))]'
                }`}
              >
                <table
                  style={{ minWidth: `${tableMinWidth}px` }}
                  className="w-full table-fixed border-collapse text-left text-sm [&_td]:py-1.5 [&_th]:py-1.5"
                >
                  <colgroup>
                    <col />
                    <col className="w-[136px]" />
                    <col className="w-[164px]" />
                    {isCriterionMode && <col className="w-[224px]" />}
                    {isCriterionMode &&
                      (criterionDisplayFields.length > 0 ? (
                        criterionDisplayFields.map((field: any) => (
                          <col key={field?.code || field?.key} className="w-[168px]" />
                        ))
                      ) : (
                        <col className="w-[168px]" />
                      ))}
                    <col className="w-[144px]" />
                    {showStatusColumn && <col className="w-[164px]" />}
                    <col style={{ width: `${actionColumnWidth}px` }} />
                  </colgroup>
                  <thead className="table-header-brand sticky top-0 z-10 border-b text-xs font-semibold select-none sm:text-sm">
                    <tr>
                      <th scope="col" className="px-4 py-2.5 text-left whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSort('student')}
                          className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                        >
                          <span className="whitespace-nowrap">Sinh viên</span>
                          {renderTableSortIcon('student')}
                        </button>
                      </th>
                      <th scope="col" className="px-4 py-2.5 text-left whitespace-nowrap">
                        Hình thức nộp
                      </th>
                      <th scope="col" className="px-4 py-2.5 text-left whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSort('submittedAt')}
                          className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                        >
                          <span className="whitespace-nowrap">Thời điểm nộp</span>
                          {renderTableSortIcon('submittedAt')}
                        </button>
                      </th>
                      {isCriterionMode && (
                        <th scope="col" className="px-4 py-2.5 text-left whitespace-nowrap">
                          Minh chứng
                        </th>
                      )}
                      {isCriterionMode &&
                        (criterionDisplayFields.length > 0 ? (
                          criterionDisplayFields.map((field: any) => {
                            const label = String(field?.label || field?.code || field?.key || '')
                              .replace(/\s*\(\s*\*\s*\)\s*/g, '')
                              .replace(/\s*\*\s*/g, '')
                              .trim();
                            const attrKey = String(field?.code || field?.key || '');
                            const attrColumn = `attr:${attrKey}` as const;
                            return (
                              <th
                                key={field?.code || field?.key}
                                scope="col"
                                className="overflow-hidden px-4 py-2.5 text-left whitespace-nowrap"
                                title={selectedCriterion?.name}
                              >
                                {attrKey ? (
                                  <button
                                    type="button"
                                    onClick={() => onSort(attrColumn)}
                                    className="group/sort -ml-2 inline-flex max-w-full min-w-0 cursor-pointer items-center gap-1.5 overflow-hidden rounded-full px-2 py-1 text-left text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                                    title={`Sắp xếp theo ${label || 'nội dung nộp'}`}
                                  >
                                    <span className="min-w-0 truncate">
                                      {label || 'Nội dung nộp'}
                                    </span>
                                    <span className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap">
                                      {field.required && <span className="text-rose-500">*</span>}
                                      {renderTableSortIcon(attrColumn)}
                                    </span>
                                  </button>
                                ) : (
                                  <span className="inline-flex max-w-full min-w-0 items-center gap-0.5 overflow-hidden whitespace-nowrap">
                                    <span className="min-w-0 truncate">
                                      {label || 'Nội dung nộp'}
                                    </span>
                                    {field.required && (
                                      <span className="ml-0.5 shrink-0 text-rose-500">*</span>
                                    )}
                                  </span>
                                )}
                              </th>
                            );
                          })
                        ) : (
                          <th scope="col" className="px-4 py-2.5 text-left whitespace-nowrap">
                            Nội dung nộp
                          </th>
                        ))}
                      <th scope="col" className="px-4 py-2.5 text-left whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSort('score')}
                          className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                          title={
                            isCriterionMode && selectedCriterion
                              ? `Tổng điểm (tiêu chí: ${selectedCriterion.name})`
                              : 'Điểm tổng hệ thống'
                          }
                        >
                          <span className="whitespace-nowrap">Tổng điểm</span>
                          {renderTableSortIcon('score')}
                        </button>
                      </th>
                      {showStatusColumn && (
                        <th scope="col" className="px-4 py-2.5 text-left whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onSort('status')}
                            className="group/sort -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold whitespace-nowrap transition-colors select-none sm:text-sm"
                            title="Sắp xếp theo trạng thái"
                          >
                            <span className="whitespace-nowrap">Trạng thái</span>
                            {renderTableSortIcon('status')}
                          </button>
                        </th>
                      )}
                      <th scope="col" className="px-4 py-2.5 text-right whitespace-nowrap">
                        Thao tác
                      </th>
                    </tr>
                  </thead>
                  <tbody className="w-full">
                    {visibleApps.map((app: any) => (
                      <CycleApplicationRow key={app.id} {...buildItemProps(app)} />
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
