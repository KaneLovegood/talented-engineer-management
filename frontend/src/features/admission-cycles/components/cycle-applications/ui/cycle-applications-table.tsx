'use client';

import { ArrowDown, ArrowUp, ArrowUpDown, FileText, UserPlus } from 'lucide-react';

import { TableSkeleton } from '@/components/ui/skeleton';
import {
  ApplicationsFilterCard,
  type SortDimension,
} from '@/features/admission-cycles/components/applications-filter-card';
import type { CycleTableSortColumn } from '@/features/admission-cycles/components/cycle-applications/hooks/use-cycle-applications-filters';
import { REVIEWER_PAGE_SIZE } from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-constants';
import { CycleApplicationRow } from '@/features/admission-cycles/components/cycle-applications/ui/cycle-application-row';

interface CycleApplicationsTableProps {
  activeFilterCount: number;
  appListTab: 'PENDING' | 'DECIDED';
  appraisalCriteria: any[];
  bulkConfirmTargets: any[];
  canApprove: boolean;
  canConfirmApp: (app: any) => boolean;
  confirmActionLabel: string;
  criterionDisplayFields: any[];
  criterionFilterCode: string;
  criterionSubmissionByAppId: Map<string, any>;
  hasUpdatePermission: boolean;
  isCriteriaLoading: boolean;
  isCriterionMode: boolean;
  isFilterActive: boolean;
  loadingDocId: string | null;
  methodFilter: string;
  onBulkConfirmOpen: () => void;
  onClearCriterionSelection: () => void;
  onConfirmOutcome: (app: any) => void;
  onCriterionFilterCodeChange: (code: string) => void;
  onMethodChange: (value: string) => void;
  onOpenPaperDialog: (studentCode: string) => void;
  onOpenLetter: (app: any) => void;
  onOpenPlan: (app: any) => void;
  onReceiptConfirm: (app: any) => void;
  onResetFilters: () => void;
  onSearchChange: (value: string) => void;
  onSelectSortDimension: (dimension: SortDimension) => void;
  onSort: (column: CycleTableSortColumn) => void;
  onPageChange: (page: number) => void;
  page: number;
  isPageLoading: boolean;
  reviewerAppsIsPending: boolean;
  reviewerAppsIsFetching?: boolean;
  searchQuery: string;
  selectedCriterion: any;
  sortAttrKey: string | null;
  sortDimension: SortDimension;
  sortDirection: 'asc' | 'desc';
  tableColumnOf: (dimension: SortDimension) => 'student' | 'submittedAt' | 'score' | null;
  tabTotal: number;
  visibleApps: any[];
  cycleId: string;
}

// Dãy số trang gọn: hiện hết khi ít trang, thu gọn bằng … khi nhiều.
function pageNumbers(totalPages: number, page: number): Array<number | '…'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const window: number[] = [page - 1, page, page + 1].filter((n) => n > 1 && n < totalPages);
  const items: Array<number | '…'> = [1];
  const first = window[0];
  const last = window[window.length - 1];
  if (first !== undefined && first > 2) {
    items.push('…');
  }
  items.push(...window);
  if (last !== undefined && last < totalPages - 1) {
    items.push('…');
  }
  items.push(totalPages);
  return items;
}

// Filter + bảng danh sách hồ sơ + phân trang cursor, tách từ
// admission-cycle-applications-view.tsx (không đổi UI).
export function CycleApplicationsTable({
  activeFilterCount,
  appListTab,
  appraisalCriteria,
  bulkConfirmTargets,
  canApprove,
  canConfirmApp,
  confirmActionLabel,
  criterionDisplayFields,
  criterionFilterCode,
  criterionSubmissionByAppId,
  cycleId,
  hasUpdatePermission,
  isCriteriaLoading,
  isCriterionMode,
  isFilterActive,
  loadingDocId,
  methodFilter,
  onBulkConfirmOpen,
  onClearCriterionSelection,
  onConfirmOutcome,
  onCriterionFilterCodeChange,
  onMethodChange,
  onOpenLetter,
  onOpenPaperDialog,
  onOpenPlan,
  onReceiptConfirm,
  onResetFilters,
  onSearchChange,
  onSelectSortDimension,
  onSort,
  onPageChange,
  page,
  isPageLoading,
  reviewerAppsIsPending,
  reviewerAppsIsFetching = false,
  searchQuery,
  selectedCriterion,
  sortAttrKey,
  sortDimension,
  sortDirection,
  tableColumnOf,
  tabTotal,
  visibleApps,
}: CycleApplicationsTableProps) {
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

  const totalPages = Math.max(1, Math.ceil(tabTotal / REVIEWER_PAGE_SIZE));

  return (
    <div className="space-y-6">
      {/* Filter Card */}
      <ApplicationsFilterCard
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        methodFilter={methodFilter}
        onMethodChange={onMethodChange}
        sortDimension={sortDimension}
        onSelectSortDimension={onSelectSortDimension}
        criteria={appraisalCriteria}
        isCriteriaLoading={isCriteriaLoading}
        criterionFilterCode={criterionFilterCode}
        onCriterionFilterCodeChange={onCriterionFilterCodeChange}
        onClearCriterionSelection={onClearCriterionSelection}
        isFilterActive={isFilterActive}
        onResetFilters={onResetFilters}
        activeFilterCount={activeFilterCount}
      />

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
      {visibleApps.length === 0 && (reviewerAppsIsPending || isPageLoading) ? (
        <TableSkeleton rows={5} label="Đang tải danh sách hồ sơ..." />
      ) : visibleApps.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center shadow-xs">
          <FileText className="mx-auto size-10 text-slate-400" />
          <p className="mt-3 text-sm font-semibold text-slate-800">
            {tabTotal === 0
              ? appListTab === 'PENDING'
                ? 'Chưa có hồ sơ nào chờ duyệt'
                : 'Chưa có hồ sơ nào đã duyệt'
              : 'Không có hồ sơ nào phù hợp với bộ lọc hiện tại'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Khi sinh viên nộp hồ sơ trực tuyến hoặc cán bộ ghi nhận đơn giấy, danh sách sẽ hiển thị
            tại đây.
          </p>
        </div>
      ) : (
        <div
          className={`relative overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs transition-opacity duration-200 ${
            isPageLoading || reviewerAppsIsFetching ? 'opacity-70' : 'opacity-100'
          }`}
        >
          {(isPageLoading || reviewerAppsIsFetching) && (
            <div className="bg-accent absolute top-0 right-0 left-0 z-20 h-0.5 animate-pulse" />
          )}
          {/* Danh sách cuộn dọc trong khung cố định để không phải cuộn cả
              trang; thanh tổng + nút tải thêm nằm ngoài nên luôn thấy được. */}
          <div className="max-h-[62vh] overflow-auto">
            <table className="w-full min-w-[960px] border-collapse text-left text-xs sm:text-sm">
              <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wider whitespace-nowrap text-slate-500 uppercase">
                <tr>
                  <th scope="col" className="w-14 px-3 py-3.5 text-center">
                    STT
                  </th>
                  <th scope="col" className="min-w-[200px] px-4 py-3.5 text-left">
                    <button
                      type="button"
                      onClick={() => onSort('student')}
                      className="group inline-flex cursor-pointer items-center gap-1 font-semibold uppercase transition-colors hover:text-slate-900"
                    >
                      <span>Sinh viên</span>
                      {renderTableSortIcon('student')}
                    </button>
                  </th>
                  <th scope="col" className="w-36 px-4 py-3.5 text-center">
                    Hình thức nộp
                  </th>
                  <th scope="col" className="w-44 px-4 py-3.5 text-center">
                    <button
                      type="button"
                      onClick={() => onSort('submittedAt')}
                      className="group inline-flex cursor-pointer items-center justify-center gap-1 font-semibold uppercase transition-colors hover:text-slate-900"
                    >
                      <span>Thời điểm nộp</span>
                      {renderTableSortIcon('submittedAt')}
                    </button>
                  </th>
                  {/* Khi lọc theo tiêu chí: hiện các trường đã nộp của tiêu
                      chí đó ngay trong danh sách (mỗi inputSchema 1 cột;
                      tiêu chí không có schema thì 1 cột Nội dung nộp). */}
                  {isCriterionMode &&
                    (criterionDisplayFields.length > 0 ? (
                      criterionDisplayFields.map((field: any) => {
                        const label = String(field?.label || field?.code || field?.key || '')
                          .replace(/\s*\(\*\)\s*/g, '')
                          .replace(/\s*\*\s*/g, '')
                          .trim();
                        const attrKey = String(field?.code || field?.key || '');
                        const attrColumn = `attr:${attrKey}` as const;
                        return (
                          <th
                            key={field?.code || field?.key}
                            scope="col"
                            className="min-w-[140px] px-4 py-3.5 text-center"
                            title={selectedCriterion?.name}
                          >
                            {attrKey ? (
                              <button
                                type="button"
                                onClick={() => onSort(attrColumn)}
                                className="group inline-flex cursor-pointer items-center justify-center gap-1 font-semibold uppercase transition-colors hover:text-slate-900"
                                title={`Sắp xếp theo ${label || 'nội dung nộp'}`}
                              >
                                <span>{label || 'Nội dung nộp'}</span>
                                {renderTableSortIcon(attrColumn)}
                              </button>
                            ) : (
                              label || 'Nội dung nộp'
                            )}
                            {field.required && <span className="ml-0.5 text-rose-500">*</span>}
                          </th>
                        );
                      })
                    ) : (
                      <th scope="col" className="min-w-[180px] px-4 py-3.5 text-center">
                        Nội dung nộp
                      </th>
                    ))}
                  <th scope="col" className="w-40 px-4 py-3.5 text-center">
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
                  <th scope="col" className="w-44 px-4 py-3.5 text-center">
                    Trạng thái
                  </th>
                  <th scope="col" className="w-24 px-4 py-3.5 text-center">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleApps.map((app: any, index: number) => (
                  <CycleApplicationRow
                    key={app.id}
                    app={app}
                    canConfirmApp={canConfirmApp}
                    confirmActionLabel={confirmActionLabel}
                    criterionDisplayFields={criterionDisplayFields}
                    criterionSubmissionByAppId={criterionSubmissionByAppId}
                    cycleId={cycleId}
                    hasUpdatePermission={hasUpdatePermission}
                    index={(page - 1) * REVIEWER_PAGE_SIZE + index}
                    isCriterionMode={isCriterionMode}
                    loadingDocId={loadingDocId}
                    onConfirmOutcome={onConfirmOutcome}
                    onOpenLetter={onOpenLetter}
                    onOpenPaperDialog={onOpenPaperDialog}
                    onOpenPlan={onOpenPlan}
                    onReceiptConfirm={onReceiptConfirm}
                    selectedCriterion={selectedCriterion}
                  />
                ))}
              </tbody>
            </table>
          </div>

          {/* Table Bottom: số lượng + phân trang số */}
          <div className="flex flex-col gap-2 border-t border-slate-100 bg-slate-50/50 px-4 py-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Tổng số <span className="font-semibold text-slate-900">{tabTotal}</span> hồ sơ
            </span>
            {totalPages > 1 && (
              <nav
                aria-label="Phân trang danh sách hồ sơ"
                className="flex items-center gap-1 self-end sm:self-auto"
              >
                <button
                  type="button"
                  onClick={() => onPageChange(page - 1)}
                  disabled={page <= 1}
                  aria-label="Về trang trước"
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-semibold whitespace-nowrap transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span aria-hidden="true">‹</span> Trước
                </button>
                {pageNumbers(totalPages, page).map((item, idx) =>
                  item === '…' ? (
                    <span key={`gap-${idx}`} className="px-1 text-slate-400" aria-hidden="true">
                      …
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      onClick={() => onPageChange(item)}
                      disabled={item === page}
                      aria-label={`Trang ${item}`}
                      aria-current={item === page ? 'page' : undefined}
                      className={`grid h-8 min-w-8 cursor-pointer place-items-center rounded-lg border px-2 font-semibold transition-colors disabled:cursor-default ${
                        item === page
                          ? 'border-accent bg-accent text-white'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      {item}
                    </button>
                  ),
                )}
                <button
                  type="button"
                  onClick={() => onPageChange(page + 1)}
                  disabled={page >= totalPages}
                  aria-label="Sang trang sau"
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-semibold whitespace-nowrap transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Sau <span aria-hidden="true">›</span>
                </button>
              </nav>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
