'use client';

import { ArrowDown, ArrowUp, ArrowUpDown, FileText, UserPlus } from 'lucide-react';

import { TableSkeleton } from '@/components/ui/skeleton';
import {
  ApplicationsFilterCard,
  type SortDimension,
} from '@/features/admission-cycles/components/applications-filter-card';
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
  onSort: (column: 'student' | 'submittedAt' | 'score') => void;
  onSortDirectionChange: (direction: 'asc' | 'desc') => void;
  remainingCount: number;
  reviewerAppsIsFetchingNextPage: boolean;
  reviewerAppsIsPending: boolean;
  reviewerHasNextPage: boolean;
  searchQuery: string;
  selectedCriterion: any;
  sortDimension: SortDimension;
  sortDirection: 'asc' | 'desc';
  tableColumnOf: (dimension: SortDimension) => 'student' | 'submittedAt' | 'score' | null;
  tabTotal: number;
  visibleApps: any[];
  onFetchNextPage: () => void;
  cycleId: string;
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
  onFetchNextPage,
  onMethodChange,
  onOpenLetter,
  onOpenPaperDialog,
  onOpenPlan,
  onReceiptConfirm,
  onResetFilters,
  onSearchChange,
  onSelectSortDimension,
  onSort,
  onSortDirectionChange,
  remainingCount,
  reviewerAppsIsFetchingNextPage,
  reviewerAppsIsPending,
  reviewerHasNextPage,
  searchQuery,
  selectedCriterion,
  sortDimension,
  sortDirection,
  tableColumnOf,
  tabTotal,
  visibleApps,
}: CycleApplicationsTableProps) {
  const renderTableSortIcon = (column: 'student' | 'submittedAt' | 'score') => {
    if (tableColumnOf(sortDimension) !== column) {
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
        sortDirection={sortDirection}
        onSortDirectionChange={onSortDirectionChange}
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
            Có <strong>{bulkConfirmTargets.length}</strong> hồ sơ Đạt nhưng chưa xác nhận trong danh
            sách đang hiển thị. Xác nhận tất cả cùng lúc.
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
      {reviewerAppsIsPending ? (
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
        <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] border-collapse text-left text-xs sm:text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider whitespace-nowrap text-slate-500 uppercase">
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
                        return (
                          <th
                            key={field?.code || field?.key}
                            scope="col"
                            className="min-w-[140px] px-4 py-3.5 text-center"
                            title={selectedCriterion?.name}
                          >
                            {label || 'Nội dung nộp'}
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
                    index={index}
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

          {/* Table Bottom Summary + cursor pagination */}
          <div className="flex flex-col gap-2 border-t border-slate-100 bg-slate-50/50 px-4 py-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Hiển thị <span className="font-semibold text-slate-900">{visibleApps.length}</span> /{' '}
              <span className="font-semibold text-slate-900">{tabTotal}</span> hồ sơ
            </span>
            {reviewerHasNextPage && (
              <button
                type="button"
                onClick={onFetchNextPage}
                disabled={reviewerAppsIsFetchingNextPage}
                className="text-accent hover:bg-accent/5 inline-flex h-8 cursor-pointer items-center gap-1.5 self-end rounded-lg border border-slate-200 bg-white px-3 font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
              >
                {reviewerAppsIsFetchingNextPage
                  ? 'Đang tải...'
                  : `Hiển thị thêm (${remainingCount} hồ sơ)`}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
