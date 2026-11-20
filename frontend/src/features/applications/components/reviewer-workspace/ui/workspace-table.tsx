'use client';

import { ArrowDown, ArrowUp, ArrowUpDown, Eye, HelpCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import { SimpleTooltip } from '@/components/ui/tooltip';
import {
  statusClassNames,
  statusDisplayNames,
} from '@/features/applications/components/reviewer-workspace/lib/workspace-constants';

interface WorkspaceTableProps {
  appSortColumn: string | null;
  appSortDirection: 'asc' | 'desc';
  filteredApps: any[];
  isFetchingNextPage: boolean;
  isPending: boolean;
  onFetchNextPage: () => void;
  onSelectApp: (id: string) => void;
  onSort: (columnKey: string) => void;
  workspaceHasNextPage: boolean;
  workspaceRemaining: number;
  workspaceTotal: number;
}

// Bảng danh sách hồ sơ + phân trang cursor, tách từ applications-view.tsx.
export function WorkspaceTable({
  appSortColumn,
  appSortDirection,
  filteredApps,
  isFetchingNextPage,
  isPending,
  onFetchNextPage,
  onSelectApp,
  onSort,
  workspaceHasNextPage,
  workspaceRemaining,
  workspaceTotal,
}: WorkspaceTableProps) {
  const renderAppSortIcon = (columnKey: string) => {
    if (appSortColumn !== columnKey) {
      return (
        <ArrowUpDown className="ml-1 inline size-3 text-slate-400 group-hover:text-slate-600" />
      );
    }
    return appSortDirection === 'asc' ? (
      <ArrowUp className="text-accent ml-1 inline size-3 font-bold" />
    ) : (
      <ArrowDown className="text-accent ml-1 inline size-3 font-bold" />
    );
  };

  return (
    <section
      aria-label="Bảng hồ sơ"
      aria-busy={isPending || isFetchingNextPage}
      className="border-line-strong/40 relative overflow-hidden rounded-2xl border bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] border-collapse text-left">
          <thead className="table-header-brand bg-bg text-fg-muted border-b border-slate-200 text-[11px] font-bold tracking-[0.05em] uppercase">
            <tr>
              <th className="w-12 px-4 py-3.5 text-center">STT</th>
              <th
                onClick={() => onSort('student')}
                className="group w-44 cursor-pointer px-4 py-3.5 transition-colors select-none hover:bg-slate-100 hover:text-slate-900"
              >
                Sinh viên {renderAppSortIcon('student')}
              </th>
              <th className="min-w-[200px] px-4 py-3.5">Chương trình KSTN & Khoa</th>
              <th className="w-48 px-4 py-3.5">Đợt xét tuyển</th>
              <th
                onClick={() => onSort('totalScore')}
                className="group w-32 cursor-pointer px-4 py-3.5 text-center transition-colors select-none hover:bg-slate-100 hover:text-slate-900"
              >
                <span className="inline-flex items-center justify-center gap-1">
                  <span>Điểm tổng kết</span>
                  <SimpleTooltip content="Tổng điểm xét tuyển được tính tự động từ các tiêu chí thành phần (GPA, Ngoại ngữ, NCKH, Bồi dưỡng, Ngoại khóa...) hoặc do Cán bộ thẩm định chấm.">
                    <span onClick={(e) => e.stopPropagation()} className="cursor-help">
                      <HelpCircle className="size-3 text-slate-400 group-hover:text-slate-600" />
                    </span>
                  </SimpleTooltip>
                  {renderAppSortIcon('totalScore')}
                </span>
              </th>
              <th
                onClick={() => onSort('status')}
                className="group w-36 cursor-pointer px-4 py-3.5 text-center transition-colors select-none hover:bg-slate-100 hover:text-slate-900"
              >
                Trạng thái {renderAppSortIcon('status')}
              </th>
              <th className="w-40 px-4 py-3.5 text-center">Hành động</th>
            </tr>
          </thead>
          <tbody className="divide-line-strong/20 divide-y text-xs">
            {isPending && filteredApps.length === 0 ? (
              <TableRowsSkeleton columns={7} rows={8} />
            ) : filteredApps.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                  Không có hồ sơ nào phù hợp với bộ lọc hiện tại.
                </td>
              </tr>
            ) : (
              filteredApps.map((app: any, idx: number) => {
                const appEvaluated = app.status === 'APPROVED' || app.status === 'REJECTED';
                const numericTotal =
                  app.totalScore !== undefined && app.totalScore !== null
                    ? Number(app.totalScore)
                    : null;
                const isScored = numericTotal !== null && !isNaN(numericTotal) && numericTotal > 0;

                return (
                  <tr key={app.id} className="bg-surface">
                    <td className="px-4 py-3.5 text-center text-slate-500">{idx + 1}</td>
                    <td className="px-4 py-3.5">
                      <div className="text-accent text-sm font-semibold">{app.studentName}</div>
                      <span className="font-mono text-[11px] font-bold text-slate-500">
                        MSSV: {app.studentCode || 'N/A'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-bold text-slate-900">
                        {app.programName || 'Chương trình KSTN'}
                      </div>
                      <span className="text-[11px] text-slate-500">
                        {app.facultyName || 'Khoa đào tạo'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-slate-800">
                        {app.cycleName || 'Đợt xét tuyển'}
                      </div>
                      {app.academicYear && (
                        <span className="mt-0.5 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                          Năm học: {app.academicYear}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      {isScored ? (
                        <span className="border-accent-line bg-accent-soft text-accent inline-block rounded-lg border px-2.5 py-1 font-mono text-xs font-bold tabular-nums">
                          {numericTotal.toFixed(2)}
                        </span>
                      ) : (
                        <span className="font-mono text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          statusClassNames[app.status] || 'bg-slate-100'
                        }`}
                      >
                        {statusDisplayNames[app.status] || app.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onSelectApp(app.id)}
                        className={`h-8 px-3 text-xs font-semibold shadow-2xs ${
                          appEvaluated
                            ? 'border-slate-300 text-slate-700 hover:bg-slate-100'
                            : 'border-accent/30 text-accent hover:bg-accent hover:text-white'
                        }`}
                      >
                        {appEvaluated ? (
                          <>
                            <Eye className="mr-1.5 size-3.5" /> Xem hồ sơ
                          </>
                        ) : (
                          <>
                            <Eye className="mr-1.5 size-3.5" /> Duyệt hồ sơ
                          </>
                        )}
                      </Button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      {/* Cursor pagination: tổng số do server đếm (đã áp dụng bộ lọc) */}
      {filteredApps.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-slate-100 bg-slate-50/50 px-4 py-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <span>
            Hiển thị <span className="font-semibold text-slate-900">{filteredApps.length}</span> /{' '}
            <span className="font-semibold text-slate-900">{workspaceTotal}</span> hồ sơ
          </span>
          {workspaceHasNextPage && (
            <button
              type="button"
              onClick={onFetchNextPage}
              disabled={isFetchingNextPage}
              className="text-accent hover:bg-accent/5 inline-flex h-8 cursor-pointer items-center gap-1.5 self-end rounded-lg border border-slate-200 bg-white px-3 font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto"
            >
              {isFetchingNextPage ? 'Đang tải...' : `Hiển thị thêm (${workspaceRemaining} hồ sơ)`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
