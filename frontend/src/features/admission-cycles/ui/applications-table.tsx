'use client';

import { ArrowDown, ArrowUp, ArrowUpDown, FileText, UserPlus } from 'lucide-react';

import { TableRowsSkeleton } from '@/components/ui/skeleton';
import type { SortDimension } from '@/features/admission-cycles/components/applications-filter-card';
import {
  tableColumnOf,
  type TableSortColumn,
} from '@/features/admission-cycles/lib/applications-view-helpers';
import { ApplicationsTableRow } from '@/features/admission-cycles/ui/applications-table-row';

interface ApplicationsTableProps {
  appListTab: 'PENDING' | 'DECIDED';
  bulkConfirmTargets: any[];
  canApprove: boolean;
  canConfirmApp: (app: any) => boolean;
  confirmActionLabel: string;
  criterionDisplayFields: any[];
  getCriterionScoreValue: (app: any) => number | null;
  getCriterionSubmission: (app: any) => any;
  hasNextPage: boolean;
  hasUpdatePermission: boolean;
  isCriterionMode: boolean;
  isFetchingNextPage: boolean;
  isPending: boolean;
  loadingDocId: string | null;
  onConfirmOutcome: (app: any) => void;
  onConfirmPaperReceipt: (app: any) => void;
  onFetchNextPage: () => void;
  onOpenBulkConfirm: () => void;
  onOpenDetail: (app: any) => void;
  onOpenLetter: (app: any) => void;
  onOpenPlan: (app: any) => void;
  onTableSort: (column: TableSortColumn) => void;
  onUpdatePaperApp: (app: any) => void;
  remainingCount: number;
  selectedCriterion: any;
  sortDimension: SortDimension;
  sortDirection: 'asc' | 'desc';
  tabTotal: number;
  visibleApps: any[];
}

export function ApplicationsTable({
  appListTab,
  bulkConfirmTargets,
  canApprove,
  canConfirmApp,
  confirmActionLabel,
  criterionDisplayFields,
  getCriterionScoreValue,
  getCriterionSubmission,
  hasNextPage,
  hasUpdatePermission,
  isCriterionMode,
  isFetchingNextPage,
  isPending,
  loadingDocId,
  onConfirmOutcome,
  onConfirmPaperReceipt,
  onFetchNextPage,
  onOpenBulkConfirm,
  onOpenDetail,
  onOpenLetter,
  onOpenPlan,
  onTableSort,
  onUpdatePaperApp,
  remainingCount,
  selectedCriterion,
  sortDimension,
  sortDirection,
  tabTotal,
  visibleApps,
}: ApplicationsTableProps) {
  const renderTableSortIcon = (column: TableSortColumn) => {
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
    <>
      {/* Nút xác nhận nhanh toàn bộ hồ sơ đạt trong danh sách đang hiển thị */}
      {canApprove && bulkConfirmTargets.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-2.5">
          <p className="text-xs text-emerald-900">
            Có <strong>{bulkConfirmTargets.length}</strong> hồ sơ Đạt nhưng chưa xác nhận trong danh
            sách đang hiển thị. Xác nhận tất cả cùng lúc.
          </p>
          <button
            type="button"
            onClick={onOpenBulkConfirm}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold whitespace-nowrap text-white transition-colors hover:bg-emerald-700"
          >
            <UserPlus className="size-3.5" />
            {confirmActionLabel}
          </button>
        </div>
      )}

      {/* Applications Table View (Minimalist Design Matching Programs) */}
      <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
        {isPending && (
          <div className="bg-accent/10 h-0.5 w-full overflow-hidden">
            <div className="bg-accent h-full w-1/3 animate-[pulse_1s_ease-in-out_infinite]" />
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-left text-xs sm:text-sm">
            <thead className="table-header-brand border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider whitespace-nowrap text-slate-500 uppercase">
              <tr>
                <th scope="col" className="w-14 px-3 py-3.5 text-center">
                  STT
                </th>
                <th scope="col" className="min-w-[200px] px-4 py-3.5 text-left">
                  <button
                    type="button"
                    onClick={() => onTableSort('student')}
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
                    onClick={() => onTableSort('submittedAt')}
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
                          className="max-w-[220px] min-w-[140px] px-4 py-3.5 text-center leading-tight break-words whitespace-normal"
                          title={selectedCriterion?.name}
                        >
                          {label || 'Nội dung nộp'}
                        </th>
                      );
                    })
                  ) : (
                    <th
                      scope="col"
                      className="max-w-[220px] min-w-[140px] px-4 py-3.5 text-center leading-tight break-words whitespace-normal"
                    >
                      Nội dung nộp
                    </th>
                  ))}
                <th scope="col" className="w-40 px-4 py-3.5 text-center">
                  <button
                    type="button"
                    onClick={() => onTableSort('score')}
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
                  <th scope="col" className="w-44 px-4 py-3.5 text-center">
                    Trạng thái
                  </th>
                )}
                <th scope="col" className="w-24 px-4 py-3.5 text-center">
                  Thao tác
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isPending ? (
                <TableRowsSkeleton
                  columns={
                    (appListTab !== 'PENDING' ? 7 : 6) +
                    (isCriterionMode
                      ? criterionDisplayFields.length > 0
                        ? criterionDisplayFields.length
                        : 1
                      : 0)
                  }
                  rows={8}
                />
              ) : visibleApps.length === 0 ? (
                <tr>
                  <td
                    colSpan={
                      (appListTab !== 'PENDING' ? 7 : 6) +
                      (isCriterionMode
                        ? criterionDisplayFields.length > 0
                          ? criterionDisplayFields.length
                          : 1
                        : 0)
                    }
                    className="p-12 text-center"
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
                  <ApplicationsTableRow
                    key={app.id}
                    app={app}
                    index={index}
                    showStatusColumn={appListTab !== 'PENDING'}
                    canApprove={canApprove}
                    canConfirmApp={canConfirmApp}
                    confirmActionLabel={confirmActionLabel}
                    criterionDisplayFields={criterionDisplayFields}
                    getCriterionScoreValue={getCriterionScoreValue}
                    getCriterionSubmission={getCriterionSubmission}
                    hasUpdatePermission={hasUpdatePermission}
                    isCriterionMode={isCriterionMode}
                    loadingDocId={loadingDocId}
                    onConfirmOutcome={onConfirmOutcome}
                    onConfirmPaperReceipt={onConfirmPaperReceipt}
                    onOpenDetail={onOpenDetail}
                    onOpenLetter={onOpenLetter}
                    onOpenPlan={onOpenPlan}
                    onUpdatePaperApp={onUpdatePaperApp}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Table Bottom Summary + cursor pagination */}
        <div className="flex flex-col gap-2 border-t border-slate-100 bg-slate-50/50 px-4 py-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>
            Hiển thị <span className="font-semibold text-slate-900">{visibleApps.length}</span> /{' '}
            <span className="font-semibold text-slate-900">{tabTotal}</span> hồ sơ
          </span>
          {hasNextPage && (
            <button
              type="button"
              onClick={onFetchNextPage}
              disabled={isFetchingNextPage}
              className="text-accent hover:bg-accent/5 inline-flex h-8 cursor-pointer items-center gap-1.5 self-end rounded-lg border border-slate-200 bg-white px-3 font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
            >
              {isFetchingNextPage ? 'Đang tải...' : `Hiển thị thêm (${remainingCount} hồ sơ)`}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
