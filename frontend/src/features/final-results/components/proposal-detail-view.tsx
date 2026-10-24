'use client';

import {
  AlertCircle,
  ArrowLeft,
  Award,
  Clock,
  FileCheck2,
  FileDown,
  FileText,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Skeleton, TableSkeleton } from '@/components/ui/skeleton';
import { ProposalCandidatesTable } from '@/features/final-results/components/proposal-candidates-table';
import { ReturnProposalResultModal } from '@/features/final-results/components/return-proposal-result-modal';
import type { UseFinalResultsReturn } from '@/features/final-results/hooks/use-final-results';

interface ProposalDetailViewProps {
  data: UseFinalResultsReturn;
  hideCycleSelector?: boolean;
}

export function ProposalDetailView({ data, hideCycleSelector = false }: ProposalDetailViewProps) {
  const {
    availableCandidateClasses,
    availableCandidateMajors,
    candidateClassFilter,
    candidateMajorFilter,
    customNotes,
    detail,
    editingNoteCandidateId,
    filteredCandidates,
    forwardMutation,
    handleOpenApplicationForm,
    handleSaveNote,
    isAcademicAffairs,
    isFacultyRole,
    isSchoolLeadership,
    proposalQuery,
    proposalStatus,
    publishMutation,
    returnResultMutation,
    searchTerm,
    selectedCycleId,
    setCandidateClassFilter,
    setCandidateMajorFilter,
    setEditingNoteCandidateId,
    setIsForwardModalOpen,
    setIsPdfModalOpen,
    setIsRectorModalOpen,
    setIsRejectModalOpen,
    setIsReturnResultModalOpen,
    isReturnResultModalOpen,
    setSearchTerm,
    setSelectedCycleId,
    setTempNoteText,
    submittedProposals,
    tempNoteText,
  } = data;

  return (
    <div className="space-y-5">
      {/* Compact Page Header with Back Button */}
      <div className="flex flex-col gap-3 border-b border-slate-200/80 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSelectedCycleId('')}
            className="hover:text-accent hover:border-accent-line border-line bg-surface text-fg-muted hover:bg-surface-2 grid size-8 cursor-pointer place-items-center rounded-lg border shadow-2xs transition-colors"
            title="Quay lại danh sách đề xuất"
          >
            <ArrowLeft className="size-4" />
          </button>
          <div>
            <h1 className="text-base font-bold text-slate-900 sm:text-lg">
              Thẩm định: {detail?.cycle.name || 'Đợt xét tuyển'}
            </h1>
            <p className="text-xs text-slate-500">
              {detail?.cycle.programName || ''} · Chỉ tiêu:{' '}
              <strong className="text-slate-700">{detail?.stats.quota ?? '—'}</strong> · Đề xuất:{' '}
              <strong className="text-slate-700">
                {detail?.stats.proposedCount ?? 0} sinh viên
              </strong>
            </p>
          </div>
        </div>

        {!hideCycleSelector && submittedProposals.length > 1 && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Chuyển đợt:</span>
            <select
              value={selectedCycleId}
              onChange={(e) => setSelectedCycleId(e.target.value)}
              className="focus:border-accent rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none"
            >
              {submittedProposals.map((c: any) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.academicYear})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {proposalQuery.isLoading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <Skeleton className="h-3.5 w-20" />
                <Skeleton className="mt-2 h-6 w-16" />
              </div>
            ))}
          </div>
          <TableSkeleton rows={5} columns={10} label="Đang tải danh sách đề xuất..." />
        </div>
      ) : !detail ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <AlertCircle className="mx-auto size-10 text-slate-400" />
          <h3 className="mt-3 text-sm font-bold text-slate-800">
            Không tìm thấy thông tin đợt xét tuyển
          </h3>
          <p className="mt-1 text-xs text-slate-500">Vui lòng chọn một đợt xét tuyển hợp lệ.</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSelectedCycleId('')}
            className="mt-4 text-xs font-semibold"
          >
            ← Quay lại danh sách đề xuất
          </Button>
        </div>
      ) : (
        <>
          {/* Quyết định của BGH nếu đã có hoặc PĐT đã trả kết quả */}
          {(detail.proposal.rectorDecisionNo || detail.proposal.academicAffairsReturnedAt) && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950">
              <div className="flex items-center gap-2.5">
                <Award className="size-5 shrink-0 text-emerald-700" />
                <div>
                  <strong>Quyết định phê duyệt:</strong> Số{' '}
                  <span className="font-mono font-bold text-emerald-800">
                    {detail.proposal.rectorDecisionNo || '—'}
                  </span>{' '}
                  • Người ký: <strong>{detail.proposal.rectorSignerName || 'Hiệu trưởng'}</strong>
                  {detail.proposal.rectorNotes && (
                    <span className="mt-0.5 block text-emerald-800 italic">
                      &quot;Ý kiến BGH: {detail.proposal.rectorNotes}&quot;
                    </span>
                  )}
                  {detail.proposal.academicAffairsReturnNotes && (
                    <span className="mt-0.5 block font-medium text-purple-900">
                      Ghi chú PĐT trả kết quả: {detail.proposal.academicAffairsReturnNotes}
                    </span>
                  )}
                </div>
              </div>
              {detail.proposal.publishedAt && (
                <span className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white">
                  Đã công bố chính thức
                </span>
              )}
            </div>
          )}

          {/* Banner khi ở trạng thái chờ PĐT trả kết quả */}
          {proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-purple-200 bg-purple-50/80 p-3.5 text-xs text-purple-950">
              <div className="flex items-center gap-2.5">
                <Clock className="size-5 shrink-0 text-purple-700" />
                <div>
                  <strong>Ban Giám hiệu đã có ý kiến:</strong>{' '}
                  {detail.proposal.rectorDecision === 'APPROVED' ? (
                    <span className="font-bold text-emerald-700">
                      Phê duyệt (Số QĐ: {detail.proposal.rectorDecisionNo || '—'})
                    </span>
                  ) : (
                    <span className="font-bold text-rose-700">Yêu cầu điều chỉnh lại</span>
                  )}
                  {detail.proposal.rectorNotes && (
                    <span className="mt-0.5 block text-purple-800 italic">
                      &quot;{detail.proposal.rectorNotes}&quot;
                    </span>
                  )}
                  <span className="mt-0.5 block text-[11px] text-purple-700">
                    Đang chờ Phòng Đào tạo chuyển trả kết quả cho đơn vị quản lý chương trình.
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Action Toolbar */}
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
            {/* Left: Export PDF */}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsPdfModalOpen(true)}
                className="h-8 text-xs font-semibold"
              >
                <FileDown className="mr-1.5 size-4 text-rose-600" />
                Xuất PDF
              </Button>
            </div>

            {/* Right: Workflow Action Buttons based on Role & State */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Trạng thái dự thảo khi chưa trình */}
              {proposalStatus === 'DRAFT' && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-600">
                  <Clock className="size-3.5 text-slate-400" />
                  Chờ đơn vị xét tuyển trình dự thảo
                </span>
              )}

              {proposalStatus === 'REJECTED' && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-800">
                  <AlertCircle className="size-3.5 text-rose-600" />
                  Đã yêu cầu đơn vị điều chỉnh lại danh sách
                </span>
              )}

              {/* Step 2: Phòng Đào tạo thẩm định và trình BGH HOẶC yêu cầu điều chỉnh */}
              {isAcademicAffairs && proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' && (
                <>
                  <Button
                    size="sm"
                    onClick={() => setIsForwardModalOpen(true)}
                    className="h-8 bg-indigo-600 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
                  >
                    <FileCheck2 className="mr-1.5 size-4" />
                    Thẩm định & Trình Ban Giám hiệu
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setIsRejectModalOpen(true)}
                    className="h-8 border-rose-300 bg-rose-50/70 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <ShieldAlert className="mr-1.5 size-4 text-rose-600" />
                    Yêu cầu điều chỉnh
                  </Button>
                </>
              )}

              {/* Step 3: Ban Giám hiệu Phê duyệt (Ký QĐ) HOẶC yêu cầu điều chỉnh */}
              {isSchoolLeadership && proposalStatus === 'SUBMITTED_TO_RECTOR' && (
                <>
                  <Button
                    size="sm"
                    onClick={() => setIsRectorModalOpen(true)}
                    className="h-8 bg-emerald-600 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
                  >
                    <ShieldCheck className="mr-1.5 size-4" />
                    Ban Giám hiệu Phê duyệt (Ký QĐ)
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setIsRejectModalOpen(true)}
                    className="h-8 border-rose-300 bg-rose-50/70 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <ShieldAlert className="mr-1.5 size-4 text-rose-600" />
                    Yêu cầu điều chỉnh
                  </Button>
                </>
              )}

              {isSchoolLeadership && proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800">
                  <Clock className="size-3.5 text-amber-600" />
                  Đang chờ Phòng Đào tạo thẩm định
                </span>
              )}

              {/* Step 3.5: Trạng thái chờ Phòng Đào tạo trả kết quả */}
              {proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN' && (
                <>
                  {isAcademicAffairs ? (
                    <Button
                      size="sm"
                      onClick={() => setIsReturnResultModalOpen(true)}
                      className="h-8 bg-purple-600 text-xs font-semibold text-white shadow-xs hover:bg-purple-700"
                    >
                      <Send className="mr-1.5 size-4" />
                      Trả kết quả cho đơn vị
                    </Button>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1.5 text-xs font-semibold text-purple-800">
                      <Clock className="size-3.5 text-purple-600" />
                      Chờ Phòng Đào tạo trả kết quả
                    </span>
                  )}
                </>
              )}

              {/* Step 4: Publish results */}
              {(isSchoolLeadership || isAcademicAffairs || isFacultyRole) &&
                proposalStatus === 'APPROVED_BY_RECTOR' &&
                !detail.proposal.publishedAt && (
                  <Button
                    size="sm"
                    onClick={() => publishMutation.mutate()}
                    disabled={publishMutation.isPending}
                    className="bg-accent hover:bg-accent-strong h-8 text-xs font-semibold text-white shadow-xs"
                  >
                    <Award className="mr-1.5 size-4" />
                    {publishMutation.isPending
                      ? 'Đang công bố...'
                      : 'Công bố Quyết định trúng tuyển'}
                  </Button>
                )}
            </div>
          </div>

          {/* Candidates Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
            {/* Table Filters */}
            <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/50 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <FileText className="size-4 text-slate-500" />
                <span className="text-xs font-bold tracking-wider text-slate-700 uppercase">
                  Danh sách sinh viên trúng tuyển ({filteredCandidates.length} /{' '}
                  {detail?.candidates.length ?? 0})
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Tìm theo MSSV, Họ tên..."
                    className="focus:border-accent h-8 w-56 rounded-lg border border-slate-300 bg-white pr-3 pl-8 text-xs text-slate-900 outline-none"
                  />
                </div>

                {availableCandidateClasses.length > 0 && (
                  <select
                    value={candidateClassFilter}
                    onChange={(e) => setCandidateClassFilter(e.target.value)}
                    aria-label="Lọc theo lớp"
                    className="focus:border-accent h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 outline-none"
                  >
                    <option value="ALL">Tất cả lớp</option>
                    {availableCandidateClasses.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                )}

                {availableCandidateMajors.length > 0 && (
                  <select
                    value={candidateMajorFilter}
                    onChange={(e) => setCandidateMajorFilter(e.target.value)}
                    aria-label="Lọc theo ngành"
                    className="focus:border-accent h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 outline-none"
                  >
                    <option value="ALL">Tất cả ngành</option>
                    {availableCandidateMajors.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                )}

                {(searchTerm.trim() ||
                  candidateClassFilter !== 'ALL' ||
                  candidateMajorFilter !== 'ALL') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm('');
                      setCandidateClassFilter('ALL');
                      setCandidateMajorFilter('ALL');
                    }}
                    className="text-accent flex cursor-pointer items-center gap-1 px-1 text-xs font-medium hover:underline"
                  >
                    <RotateCcw className="size-3" /> Bỏ lọc
                  </button>
                )}
              </div>
            </div>

            {/* Table Content */}
            <ProposalCandidatesTable
              filteredCandidates={filteredCandidates}
              customNotes={customNotes}
              editingNoteCandidateId={editingNoteCandidateId}
              tempNoteText={tempNoteText}
              setTempNoteText={setTempNoteText}
              setEditingNoteCandidateId={setEditingNoteCandidateId}
              handleSaveNote={handleSaveNote}
              handleOpenApplicationForm={handleOpenApplicationForm}
            />
          </div>

          <ReturnProposalResultModal
            isOpen={isReturnResultModalOpen}
            isPending={returnResultMutation.isPending}
            rectorDecision={detail.proposal.rectorDecision}
            rectorDecisionNo={detail.proposal.rectorDecisionNo}
            rectorNotes={detail.proposal.rectorNotes}
            onClose={() => setIsReturnResultModalOpen(false)}
            onSubmit={(notes) => returnResultMutation.mutate(notes)}
          />
        </>
      )}
    </div>
  );
}
