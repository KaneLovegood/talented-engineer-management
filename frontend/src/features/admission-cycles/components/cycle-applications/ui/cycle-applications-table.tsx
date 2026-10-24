'use client';

import { ArrowDown, ArrowUp, ArrowUpDown, FileText, Info, UserPlus } from 'lucide-react';

import { Pagination } from '@/components/ui/pagination';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import type { SortDimension } from '@/features/admission-cycles/components/applications-filter-card';
import type { CycleTableSortColumn } from '@/features/admission-cycles/components/cycle-applications/hooks/use-cycle-applications-filters';
import { REVIEWER_PAGE_SIZE } from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-constants';
import { CycleApplicationRow } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-application-row';

interface CycleApplicationsTableProps {
  appListTab: 'PENDING' | 'DECIDED' | 'UNSUBMITTED';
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
  onRetryCriteria: () => void;
  isCriterionMode: boolean;
  loadingDocId: string | null;
  onBulkConfirmOpen: () => void;
  onConfirmOutcome: (app: any) => void;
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
  onPageSizeChange?: (pageSize: number) => void;
  isPageLoading: boolean;
  reviewerAppsIsPending: boolean;
  reviewerAppsIsFetching?: boolean;
  selectedCriterion: any;
  sortAttrKey: string | null;
  sortDimension: SortDimension;
  sortDirection: 'asc' | 'desc';
  tableColumnOf: (dimension: SortDimension) => 'student' | 'submittedAt' | 'score' | null;
  tabTotal: number;
  visibleApps: any[];
  cycleId: string;
}

// Bảng danh sách hồ sơ + phân trang, tách từ admission-cycle-applications-view.tsx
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
  onRetryCriteria,
  isCriterionMode,
  loadingDocId,
  onBulkConfirmOpen,
  onConfirmOutcome,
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
  onPageSizeChange,
  isPageLoading,
  reviewerAppsIsPending,
  reviewerAppsIsFetching = false,
  selectedCriterion,
  sortAttrKey,
  sortDimension,
  sortDirection,
  tableColumnOf,
  tabTotal,
  visibleApps,
}: CycleApplicationsTableProps) {
  const effectivePageSize = pageSize ?? REVIEWER_PAGE_SIZE;
  const isUpdating = isPageLoading || reviewerAppsIsFetching || isCriteriaLoading;
  const renderTableSortIcon = (column: CycleTableSortColumn) => {
    // Cột thuộc tính so theo mã trường đang sort, cột cố định so theo chiều.
    if (column.startsWith('attr:')) {
      if (sortDimension !== 'criterionAttr' || sortAttrKey !== column.slice('attr:'.length)) {
        return (
          <ArrowUpDown className="ml-1 inline size-3 text-slate-400 group-hover:text-slate-600" />
        );
      }
    } else if (tableColumnOf(sortDimension) !== column) {
      return (
        <ArrowUpDown className="ml-1 inline size-3 text-slate-400 group-hover:text-slate-600" />
      );
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="text-accent ml-1 inline size-3 font-bold" />
    ) : (
      <ArrowDown className="text-accent ml-1 inline size-3 font-bold" />
    );
  };

  const totalPages = Math.max(1, Math.ceil(tabTotal / effectivePageSize));

  return (
    <div className="space-y-6">
      {isCycleEnded && appListTab === 'UNSUBMITTED' && (
        <div className="flex items-center gap-2.5 rounded-xl border border-blue-200/70 bg-blue-50/60 px-4 py-3 text-xs text-blue-800 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300">
          <Info className="size-4 shrink-0 text-blue-600 dark:text-blue-400" />
          <span>
            Đợt xét duyệt đã kết thúc. Những sinh viên chưa nộp hồ sơ sẽ không được đưa vào danh
            sách xét lên lớp mới và được giữ lại để theo dõi/thống kê.
          </span>
        </div>
      )}

      {isCriterionMode && isCriteriaError && (
        <div
          role="alert"
          className="border-danger/20 bg-danger-soft text-danger flex flex-wrap items-center justify-between gap-2 rounded-xl border p-4 text-sm"
        >
          <span>Không thể tải minh chứng và kết quả duyệt tiêu chí.</span>
          <button
            type="button"
            onClick={onRetryCriteria}
            className="focus-visible:ring-ring cursor-pointer rounded-lg px-3 py-2 font-semibold underline focus-visible:ring-2"
          >
            Thử lại
          </button>
        </div>
      )}

      {/* Nút xác nhận nhanh toàn bộ hồ sơ đạt trong danh sách đang hiển thị */}
      {canApprove && bulkConfirmTargets.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-2.5">
          <p className="text-xs text-emerald-900">
            Có <strong>{bulkConfirmTargets.length}</strong> hồ sơ Đạt và chờ xếp lớp trong danh sách
            đang hiển thị. Cho vào lớp tất cả cùng lúc.
          </p>
          <button
            type="button"
            onClick={onBulkConfirmOpen}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold whitespace-nowrap text-white transition-colors hover:bg-emerald-700"
          >
            <UserPlus className="size-3.5" />
            {confirmActionLabel}
          </button>
        </div>
      )}

      {/* Applications Table View (Minimalist Design Matching Programs) */}
      <div
        aria-busy={isUpdating}
        className={`relative overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs transition-opacity duration-200 ${
          isUpdating ? 'opacity-70' : 'opacity-100'
        }`}
      >
        {isUpdating && (
          <div className="bg-accent absolute top-0 right-0 left-0 z-20 h-0.5 animate-pulse" />
        )}
        {/* Danh sách cuộn dọc trong khung cố định để không phải cuộn cả
            trang; thanh tổng + nút tải thêm nằm ngoài nên luôn thấy được. */}
        <div className="max-h-[62vh] overflow-auto">
          <table className="w-full min-w-[880px] border-collapse text-left text-xs sm:text-sm">
            <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider whitespace-nowrap text-slate-500 uppercase">
              <tr>
                <th scope="col" className="w-12 px-2.5 py-3 text-center">
                  STT
                </th>
                <th scope="col" className="max-w-[240px] min-w-[170px] px-3 py-3 text-left">
                  <button
                    type="button"
                    onClick={() => onSort('student')}
                    className="group inline-flex cursor-pointer items-center gap-1 font-semibold uppercase transition-colors hover:text-slate-900"
                  >
                    <span>Sinh viên</span>
                    {renderTableSortIcon('student')}
                  </button>
                </th>
                <th scope="col" className="w-28 px-3 py-3 text-center">
                  Hình thức nộp
                </th>
                <th scope="col" className="w-36 px-3 py-3 text-center">
                  <button
                    type="button"
                    onClick={() => onSort('submittedAt')}
                    className="group inline-flex cursor-pointer items-center justify-center gap-1 font-semibold uppercase transition-colors hover:text-slate-900"
                  >
                    <span>Thời điểm nộp</span>
                    {renderTableSortIcon('submittedAt')}
                  </button>
                </th>
                {isCriterionMode && (
                  <th scope="col" className="w-28 px-3 py-3 text-center">
                    Minh chứng
                  </th>
                )}
                {/* Khi lọc theo tiêu chí: hiện các trường đã nộp của tiêu
                      chí đó ngay trong danh sách (mỗi inputSchema 1 cột;
                      tiêu chí không có schema thì 1 cột Nội dung nộp). */}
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
                          className="max-w-[220px] min-w-[140px] px-3 py-3 text-center leading-tight break-words whitespace-normal"
                          title={selectedCriterion?.name}
                        >
                          {attrKey ? (
                            <button
                              type="button"
                              onClick={() => onSort(attrColumn)}
                              className="group inline-flex max-w-full cursor-pointer flex-wrap items-center justify-center gap-1 text-center font-semibold uppercase transition-colors hover:text-slate-900"
                              title={`Sắp xếp theo ${label || 'nội dung nộp'}`}
                            >
                              <span className="break-words">{label || 'Nội dung nộp'}</span>
                              <span className="inline-flex shrink-0 items-center">
                                {renderTableSortIcon(attrColumn)}
                                {field.required && <span className="ml-0.5 text-rose-500">*</span>}
                              </span>
                            </button>
                          ) : (
                            <span className="break-words">
                              {label || 'Nội dung nộp'}
                              {field.required && <span className="ml-0.5 text-rose-500">*</span>}
                            </span>
                          )}
                        </th>
                      );
                    })
                  ) : (
                    <th
                      scope="col"
                      className="max-w-[220px] min-w-[140px] px-3 py-3 text-center leading-tight break-words whitespace-normal"
                    >
                      Nội dung nộp
                    </th>
                  ))}
                <th scope="col" className="w-28 px-3 py-3 text-center">
                  <button
                    type="button"
                    onClick={() => onSort('score')}
                    className="group inline-flex cursor-pointer items-center justify-center gap-1 font-semibold uppercase transition-colors hover:text-slate-900"
                    title={
                      isCriterionMode && selectedCriterion
                        ? `Tổng điểm (tiêu chí: ${selectedCriterion.name})`
                        : 'Điểm tổng hệ thống'
                    }
                  >
                    <span>Tổng điểm</span>
                    {renderTableSortIcon('score')}
                  </button>
                </th>
                {appListTab !== 'PENDING' && (
                  <th scope="col" className="w-32 px-3 py-3 text-center">
                    Trạng thái
                  </th>
                )}
                <th scope="col" className="w-28 min-w-[110px] px-3 py-3 text-center">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleApps.length === 0 &&
              (reviewerAppsIsPending || isPageLoading || (isCriterionMode && isCriteriaLoading)) ? (
                <TableRowsSkeleton
                  columns={
                    (appListTab !== 'PENDING' ? 7 : 6) +
                    (isCriterionMode ? 1 + Math.max(criterionDisplayFields.length, 1) : 0)
                  }
                  rows={effectivePageSize}
                />
              ) : visibleApps.length === 0 ? (
                <tr>
                  <td
                    colSpan={
                      (appListTab !== 'PENDING' ? 7 : 6) +
                      (isCriterionMode ? 1 + Math.max(criterionDisplayFields.length, 1) : 0)
                    }
                    className="p-12 text-center text-slate-400"
                  >
                    <FileText className="mx-auto size-10 text-slate-400" />
                    <p className="mt-3 text-sm font-semibold text-slate-800">
                      {tabTotal === 0
                        ? appListTab === 'PENDING'
                          ? 'Chưa có hồ sơ nào chờ duyệt'
                          : 'Chưa có hồ sơ nào đã duyệt'
                        : 'Không có hồ sơ nào phù hợp với bộ lọc hiện tại'}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Khi sinh viên nộp hồ sơ trực tuyến hoặc cán bộ ghi nhận đơn giấy, danh sách sẽ
                      hiển thị tại đây.
                    </p>
                  </td>
                </tr>
              ) : (
                visibleApps.map((app: any, index: number) => (
                  <CycleApplicationRow
                    key={app.id}
                    app={app}
                    showStatusColumn={appListTab !== 'PENDING'}
                    canApprove={canApprove}
                    isReadyForClass={readyForClassIds ? readyForClassIds.has(app.id) : false}
                    onQuickFinish={onQuickFinish}
                    onQuickReopen={onQuickReopen}
                    isFinishing={quickFinishAppId === app.id}
                    isReopening={quickReopenAppId === app.id}
                    canReviewCriterion={
                      canApprove &&
                      appListTab === 'PENDING' &&
                      !isCriteriaError &&
                      !isCriteriaLoading
                    }
                    canConfirmApp={canConfirmApp}
                    confirmActionLabel={confirmActionLabel}
                    criterionDisplayFields={criterionDisplayFields}
                    criterionSubmissionByAppId={criterionSubmissionByAppId}
                    cycleId={cycleId}
                    hasUpdatePermission={hasUpdatePermission}
                    index={(page - 1) * effectivePageSize + index}
                    isCriterionMode={isCriterionMode}
                    loadingDocId={loadingDocId}
                    onConfirmOutcome={onConfirmOutcome}
                    onOpenLetter={onOpenLetter}
                    onOpenPaperDialog={onOpenPaperDialog}
                    onOpenPlan={onOpenPlan}
                    onReceiptConfirm={onReceiptConfirm}
                    onOpenRemindModal={onOpenRemindModal}
                    isCycleEnded={isCycleEnded}
                    selectedCriterion={selectedCriterion}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Table Bottom: số lượng + phân trang số */}
        <Pagination
          page={page}
          totalPages={totalPages}
          totalItems={tabTotal}
          itemLabel="hồ sơ"
          pageSize={effectivePageSize}
          pageSizeOptions={[10, 20, 50]}
          onPageSizeChange={onPageSizeChange}
          onPageChange={onPageChange}
          className="border-t border-slate-100 bg-slate-50/50 px-4 py-3"
        />
      </div>
    </div>
  );
}
