'use client';

import { ChevronRight, Inbox, RotateCcw, Search, ShieldCheck, Users } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import type { UseFinalResultsReturn } from '@/features/final-results/hooks/use-final-results';
import { getProposalStatusBadge } from '@/features/final-results/lib/proposal-status';

interface ProposalQueueViewProps {
  data: UseFinalResultsReturn;
}

export function ProposalQueueView({ data }: ProposalQueueViewProps) {
  const {
    approvedCount,
    availableProposalPrograms,
    cyclesQuery,
    filteredSubmittedProposals,
    pendingCount,
    proposalProgramFilter,
    proposalSearchTerm,
    queueTab,
    rejectedCount,
    setProposalProgramFilter,
    setProposalSearchTerm,
    setQueueTab,
    setSelectedCycleId,
    submittedProposals,
  } = data;

  return (
    <div className="space-y-5">
      {/* Compact Header */}
      <div className="flex flex-col gap-2 border-b border-slate-200/80 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="bg-accent/10 text-accent grid size-8 place-items-center rounded-lg">
            <ShieldCheck className="size-4" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900 sm:text-lg">
              Duyệt danh sách chương trình
            </h1>
            <p className="text-xs text-slate-500">
              Thẩm định và phê duyệt danh sách sinh viên trúng tuyển chương trình KSTN
            </p>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setQueueTab('ALL')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                queueTab === 'ALL'
                  ? 'bg-accent text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              Tất cả ({submittedProposals.length})
            </button>
            <button
              type="button"
              onClick={() => setQueueTab('PENDING')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                queueTab === 'PENDING'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              Chờ phê duyệt ({pendingCount})
            </button>
            <button
              type="button"
              onClick={() => setQueueTab('APPROVED')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                queueTab === 'APPROVED'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              Đã phê duyệt ({approvedCount})
            </button>
            <button
              type="button"
              onClick={() => setQueueTab('REJECTED')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                queueTab === 'REJECTED'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              Yêu cầu điều chỉnh ({rejectedCount})
            </button>
          </div>

          {(proposalSearchTerm.trim() || proposalProgramFilter !== 'ALL' || queueTab !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setQueueTab('ALL');
                setProposalSearchTerm('');
                setProposalProgramFilter('ALL');
              }}
              className="text-accent flex cursor-pointer items-center gap-1 text-xs font-medium hover:underline"
            >
              <RotateCcw className="size-3" /> Xóa bộ lọc
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-1 sm:grid-cols-2 lg:grid-cols-12">
          <div className="relative sm:col-span-2 lg:col-span-8">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={proposalSearchTerm}
              onChange={(e) => setProposalSearchTerm(e.target.value)}
              placeholder="Tìm theo tên đợt, năm học, người trình..."
              className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 outline-none"
            />
          </div>
          <div className="lg:col-span-4">
            <select
              value={proposalProgramFilter}
              onChange={(e) => setProposalProgramFilter(e.target.value)}
              aria-label="Lọc theo chương trình"
              className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
            >
              <option value="ALL">Tất cả chương trình</option>
              {availableProposalPrograms.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Proposals List Table */}
      <div
        className={`relative overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs transition-opacity duration-200 ${
          cyclesQuery.isFetching ? 'opacity-90' : 'opacity-100'
        }`}
      >
        {cyclesQuery.isFetching && (
          <div className="bg-accent absolute top-0 right-0 left-0 z-20 h-0.5 animate-pulse" />
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-100/70 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Đợt xét tuyển & Năm học</th>
                <th className="px-4 py-3">Chương trình</th>
                <th className="px-3 py-3 text-center">Ứng viên đề xuất</th>
                <th className="px-4 py-3">Người trình / Ngày trình</th>
                <th className="px-4 py-3 text-center">Trạng thái</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cyclesQuery.isLoading ? (
                <TableRowsSkeleton columns={6} rows={4} />
              ) : filteredSubmittedProposals.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-12 text-center">
                    <Inbox className="mx-auto size-10 text-slate-300" />
                    <h3 className="mt-3 text-sm font-bold text-slate-800">
                      Chưa có đợt xét tuyển nào trong mục này
                    </h3>
                    <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
                      Chỉ các đợt xét tuyển đã được đơn vị đào tạo bấm &quot;Trình Phòng Đào
                      tạo&quot; mới xuất hiện tại đây để thẩm định và phê duyệt.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredSubmittedProposals.map((cycle: any) => {
                  const badge = getProposalStatusBadge(cycle.proposal?.status);
                  const candidateCount = cycle.proposal?.proposedCandidateIds?.length ?? 0;
                  return (
                    <tr key={cycle.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-4 py-3.5">
                        <span className="font-bold text-slate-900">{cycle.name}</span>
                        <span className="mt-0.5 block text-[11px] text-slate-500">
                          Năm học: {cycle.academicYear || '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-700">
                        {cycle.programName || cycle.programId}
                      </td>
                      <td className="px-3 py-3.5 text-center">
                        <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 font-mono text-xs font-bold text-[#1a428a]">
                          <Users className="size-3" />
                          {candidateCount}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        <span className="font-medium text-slate-800">
                          {cycle.proposal?.proposedBy?.name || 'Đơn vị xét tuyển'}
                        </span>
                        {cycle.proposal?.proposedAt ? (
                          <span className="mt-0.5 block text-[11px] text-slate-400">
                            {new Date(cycle.proposal.proposedAt).toLocaleDateString('vi-VN')}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span
                          className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Button
                          size="sm"
                          onClick={() => setSelectedCycleId(cycle.id)}
                          className="bg-accent hover:bg-accent-strong h-7.5 px-3 text-xs font-semibold text-white shadow-xs"
                        >
                          Xem & Thẩm định
                          <ChevronRight className="ml-1 size-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
