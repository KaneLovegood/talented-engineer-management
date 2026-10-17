'use client';

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Eye,
  FileCheck,
  FileText,
  GraduationCap,
  MoreVertical,
  PenTool,
  UserPlus,
} from 'lucide-react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { TableSkeleton } from '@/components/ui/skeleton';
import type { SortDimension } from '@/features/admission-cycles/components/applications-filter-card';
import {
  resolveCriterionAttributeText,
  statusClassNames,
  statusDisplayNames,
  tableColumnOf,
  type TableSortColumn,
} from '@/features/admission-cycles/lib/applications-view-helpers';
import { criterionReviewStatusLabel } from '@/features/admission-cycles/lib/review-status-vocabulary';
import { formatDateTime } from '@/lib/utils';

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
      {isPending ? (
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
                  <th scope="col" className="w-44 px-4 py-3.5 text-center">
                    Trạng thái
                  </th>
                  <th scope="col" className="w-24 px-4 py-3.5 text-center">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleApps.map((app: any, index: number) => {
                  const isPaper = app.submissionMethod === 'PAPER';
                  const isPaperReceived = Boolean(app.paperReceivedAt);
                  const criterionSubmission = isCriterionMode ? getCriterionSubmission(app) : null;
                  const criterionScoreValue = isCriterionMode ? getCriterionScoreValue(app) : null;
                  const totalScoreValue =
                    ((app as any).score !== undefined &&
                      (app as any).score !== null &&
                      !isNaN(Number((app as any).score))) ||
                    ((app as any).totalScore !== undefined &&
                      (app as any).totalScore !== null &&
                      !isNaN(Number((app as any).totalScore)))
                      ? Number((app as any).score ?? (app as any).totalScore).toFixed(2)
                      : null;
                  const scoreValue = isCriterionMode
                    ? criterionScoreValue !== null && criterionScoreValue !== undefined
                      ? Number(criterionScoreValue).toFixed(2)
                      : null
                    : totalScoreValue;

                  return (
                    <tr
                      key={app.id}
                      onClick={() => onOpenDetail(app)}
                      title={`Mở trang chấm chi tiết của ${app.studentName || 'sinh viên'}`}
                      className="bg-surface cursor-pointer transition-colors hover:bg-slate-50"
                    >
                      {/* STT */}
                      <td className="px-3 py-3.5 text-center font-mono text-xs text-slate-400">
                        {index + 1}
                      </td>

                      {/* Sinh viên (bấm tên để mở trang chấm chi tiết) */}
                      <td className="px-4 py-3.5 text-left">
                        <button
                          type="button"
                          onClick={() => onOpenDetail(app)}
                          title={`Mở trang chấm chi tiết của ${app.studentName || 'sinh viên'}`}
                          className="hover:text-accent cursor-pointer text-left font-semibold text-slate-900 transition-colors hover:underline"
                        >
                          {app.studentName || 'Sinh viên'}
                        </button>
                        <div className="font-mono text-xs text-slate-500">
                          {app.studentCode && app.studentCode !== '—'
                            ? `MSSV: ${app.studentCode}`
                            : app.studentId}
                        </div>
                      </td>

                      {/* Hình thức nộp */}
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        {isPaper ? (
                          <div className="inline-flex flex-col items-center gap-0.5">
                            <span className="rounded-full border border-amber-200/80 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                              Hồ sơ giấy
                            </span>
                            <span className="text-[10px] text-slate-500">
                              {isPaperReceived ? '(Đã nhận)' : '(Chờ nộp)'}
                            </span>
                          </div>
                        ) : (
                          <span className="rounded-full border border-blue-200/80 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800">
                            Trực tuyến
                          </span>
                        )}
                      </td>

                      {/* Thời điểm nộp */}
                      <td className="px-4 py-3.5 text-center text-xs whitespace-nowrap text-slate-600">
                        {formatDateTime(app.submittedAt)}
                      </td>

                      {/* Các trường đã nộp của tiêu chí đang lọc */}
                      {isCriterionMode &&
                        (criterionDisplayFields.length > 0 ? (
                          criterionDisplayFields.map((field: any) => {
                            const fCode = field?.code || field?.key || '';
                            const raw = criterionSubmission?.attributes?.[fCode] ?? null;
                            let text = resolveCriterionAttributeText(raw);
                            if (text === '—' && criterionSubmission?.attributes) {
                              // Fallback không phân biệt hoa/thường cho mã field.
                              const lower = String(fCode).trim().toLowerCase();
                              for (const [k, v] of Object.entries(criterionSubmission.attributes)) {
                                if (k && k.toLowerCase() === lower) {
                                  text = resolveCriterionAttributeText(v);
                                  break;
                                }
                              }
                            }
                            if (
                              text === '—' &&
                              criterionSubmission?.numericValue !== null &&
                              criterionSubmission?.numericValue !== undefined
                            ) {
                              const num = criterionSubmission.numericValue;
                              text = Number.isInteger(num) ? String(num) : Number(num).toFixed(2);
                            }
                            // Ưu tiên hiển thị label của option (vd: loại chứng chỉ).
                            const matchedOption = (field?.options ?? []).find(
                              (opt: any) =>
                                String(opt?.value ?? '').toLowerCase() ===
                                String(raw ?? '').toLowerCase(),
                            );
                            if (matchedOption?.label) {
                              text = matchedOption.label;
                            }
                            return (
                              <td
                                key={fCode}
                                className="max-w-[220px] px-4 py-3.5 text-center text-xs font-medium text-slate-800"
                                title={text}
                              >
                                <span className="block truncate">{text}</span>
                              </td>
                            );
                          })
                        ) : (
                          <td className="max-w-[260px] px-4 py-3.5 text-center text-xs text-slate-700">
                            <span
                              className="block truncate font-medium"
                              title={criterionSubmission?.title || 'Đã nộp'}
                            >
                              {criterionSubmission?.title ||
                                ((app as any).criterionAttributes &&
                                Object.values((app as any).criterionAttributes)[0]
                                  ? String(Object.values((app as any).criterionAttributes)[0])
                                  : 'Đã nộp')}
                            </span>
                            {(app as any).criterionFileCount > 0 ||
                            (criterionSubmission?.files?.length ?? 0) > 0 ? (
                              <span className="mt-0.5 block text-[10px] text-slate-400">
                                {`${
                                  (app as any).criterionFileCount ??
                                  criterionSubmission?.files?.length ??
                                  0
                                } tệp minh chứng`}
                              </span>
                            ) : null}
                          </td>
                        ))}

                      {/* Điểm tổng kết / điểm tiêu chí khi đang lọc */}
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        {scoreValue !== null ? (
                          <span className="text-accent rounded-md bg-blue-50 px-2.5 py-1 font-mono text-xs font-bold">
                            {scoreValue}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Trạng thái: khi lọc theo tiêu chí thì hiện trạng thái
                          của tiêu chí đang lọc; mặc định hiện trạng thái hồ sơ. */}
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        {isCriterionMode ? (
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${(() => {
                              const st =
                                criterionSubmission?.reviewStatus ??
                                (app as any).criterionStatus ??
                                'PENDING';
                              if (st === 'APPROVED') {
                                return 'border border-emerald-200 bg-emerald-50 text-emerald-700';
                              }
                              if (st === 'NEEDS_SUPPLEMENT') {
                                return 'border border-amber-200 bg-amber-50 text-amber-700';
                              }
                              if (st === 'REJECTED') {
                                return 'border border-rose-200 bg-rose-50 text-rose-700';
                              }
                              return 'border border-blue-200 bg-blue-50 text-blue-700';
                            })()}`}
                          >
                            {criterionReviewStatusLabel(
                              criterionSubmission?.reviewStatus ??
                                (app as any).criterionStatus ??
                                'PENDING',
                            )}
                          </span>
                        ) : (
                          <div className="inline-flex flex-col items-center gap-1">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                statusClassNames[
                                  app.outcomeStatus === 'CLASS_ASSIGNED'
                                    ? 'CLASS_ASSIGNED'
                                    : app.status
                                ] || 'border border-slate-200 bg-slate-100 text-slate-600'
                              }`}
                            >
                              {app.outcomeStatus === 'CLASS_ASSIGNED'
                                ? statusDisplayNames.CLASS_ASSIGNED
                                : `${statusDisplayNames[app.status] || app.status}${
                                    app.outcomeStatus
                                      ? ` · ${statusDisplayNames[app.outcomeStatus] || app.outcomeStatus}`
                                      : ''
                                  }`}
                            </span>
                            {app.requiresCriteriaResubmission && (
                              <span className="rounded border border-orange-200 bg-orange-100 px-2 py-0.5 text-[10px] font-semibold text-orange-800">
                                Cần nộp lại tiêu chí
                              </span>
                            )}
                            {(app.resubmitCount ?? 0) > 0 && (
                              <span
                                title={`Sinh viên đã sửa và nộp lại hồ sơ này ${app.resubmitCount} lần${
                                  app.lastResubmittedAt
                                    ? `, lần cuối lúc ${formatDateTime(app.lastResubmittedAt)}`
                                    : ''
                                }.`}
                                className="rounded border border-violet-200 bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-800"
                              >
                                Nộp lại
                                {(app.resubmitCount ?? 0) > 1 ? ` ×${app.resubmitCount}` : ''}
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Thao tác: gom thành menu 3 chấm */}
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        <div className="flex justify-center">
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              type="button"
                              onClick={(e) => e.stopPropagation()}
                              title="Thao tác"
                              aria-label={`Thao tác với hồ sơ ${app.studentName || ''}`}
                              className="text-accent hover:bg-accent/5 grid size-8 cursor-pointer place-items-center rounded-lg transition-colors data-[state=open]:bg-slate-100"
                            >
                              <MoreVertical className="size-4" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent side="bottom" align="end" className="w-56">
                              <DropdownMenuItem onClick={() => onOpenDetail(app)}>
                                <Eye className="text-accent size-3.5" />
                                <span>Xem chi tiết hồ sơ</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={loadingDocId === app.id}
                                onClick={() => void onOpenLetter(app)}
                              >
                                <FileText className="text-accent size-3.5" />
                                <span>Xem đơn xét tuyển</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={loadingDocId === app.id}
                                onClick={() => void onOpenPlan(app)}
                              >
                                <GraduationCap className="size-3.5 text-emerald-600" />
                                <span>Xem kế hoạch học tập</span>
                              </DropdownMenuItem>

                              {canConfirmApp(app) && (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem onClick={() => onConfirmOutcome(app)}>
                                    <UserPlus className="size-3.5 text-emerald-600" />
                                    <span>{confirmActionLabel}</span>
                                  </DropdownMenuItem>
                                </>
                              )}

                              {isPaper && !isPaperReceived && hasUpdatePermission && (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem onClick={() => onConfirmPaperReceipt(app)}>
                                    <FileCheck className="size-3.5 text-amber-600" />
                                    <span>Xác nhận tiếp nhận đơn giấy</span>
                                  </DropdownMenuItem>
                                </>
                              )}

                              {app.requiresCriteriaResubmission && hasUpdatePermission && (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem onClick={() => onUpdatePaperApp(app)}>
                                    <PenTool className="size-3.5 text-orange-600" />
                                    <span>Cập nhật đơn giấy</span>
                                  </DropdownMenuItem>
                                </>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </td>
                    </tr>
                  );
                })}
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
      )}
    </>
  );
}
