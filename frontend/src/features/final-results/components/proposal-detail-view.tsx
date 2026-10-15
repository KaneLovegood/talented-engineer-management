'use client';

import {
  AlertCircle,
  ArrowLeft,
  Award,
  Check,
  Clock,
  ExternalLink,
  FileCheck2,
  FileDown,
  FileText,
  Pencil,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Skeleton, TableSkeleton } from '@/components/ui/skeleton';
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
    searchTerm,
    selectedCycleId,
    setCandidateClassFilter,
    setCandidateMajorFilter,
    setEditingNoteCandidateId,
    setIsForwardModalOpen,
    setIsPdfModalOpen,
    setIsRectorModalOpen,
    setIsRejectModalOpen,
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
          <TableSkeleton rows={5} label="Đang tải danh sách đề xuất..." />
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
          {/* Quyết định của BGH nếu đã có */}
          {detail.proposal.rectorDecisionNo && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950">
              <div className="flex items-center gap-2.5">
                <Award className="size-5 shrink-0 text-emerald-700" />
                <div>
                  <strong>Quyết định phê duyệt:</strong> Số{' '}
                  <span className="font-mono font-bold text-emerald-800">
                    {detail.proposal.rectorDecisionNo}
                  </span>{' '}
                  • Người ký: <strong>{detail.proposal.rectorSignerName || 'Hiệu trưởng'}</strong>
                  {detail.proposal.rectorNotes && (
                    <span className="mt-0.5 block text-emerald-800 italic">
                      &quot;{detail.proposal.rectorNotes}&quot;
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
              {isSchoolLeadership &&
                (proposalStatus === 'SUBMITTED_TO_RECTOR' ||
                  proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS') && (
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
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-100/80 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
                  <tr>
                    <th className="px-3 py-3 font-mono">MSSV</th>
                    <th className="px-4 py-3">Họ và tên</th>
                    <th className="px-3 py-3">Lớp</th>
                    <th className="px-3 py-3">Ngành</th>
                    <th className="px-3 py-3 text-center">Điểm học tập</th>
                    <th className="px-3 py-3 text-center">Ngoại ngữ</th>
                    <th className="px-3 py-3 text-center">Điểm RL</th>
                    <th className="px-3 py-3">Thành tích NCKH</th>
                    <th className="px-3 py-3">Ghi chú</th>
                    <th className="px-3 py-3 text-center">Tổng điểm</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCandidates.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-slate-400">
                        Chưa có sinh viên nào phù hợp với bộ lọc hiện tại.
                      </td>
                    </tr>
                  ) : (
                    filteredCandidates.map((c) => (
                      <tr key={c.id} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-3 py-3 font-mono font-medium text-slate-900">
                          <button
                            type="button"
                            onClick={() => handleOpenApplicationForm(c.id, 'LETTER')}
                            className="hover:text-accent cursor-pointer font-mono font-medium transition-colors hover:underline"
                            title="Nhấn để xem đơn xét tuyển (Phụ lục 1) của sinh viên"
                          >
                            {c.studentCode}
                          </button>
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900">
                          <button
                            type="button"
                            onClick={() => handleOpenApplicationForm(c.id, 'LETTER')}
                            className="hover:text-accent cursor-pointer text-left font-bold transition-colors hover:underline"
                            title="Nhấn để xem đơn xét tuyển (Phụ lục 1) của sinh viên"
                          >
                            {c.name}
                          </button>
                        </td>
                        <td className="px-3 py-3 text-slate-600">{c.className}</td>
                        <td className="px-3 py-3 text-slate-600">{c.major}</td>
                        <td className="px-3 py-3 text-center">
                          {c.academicScore !== '—' ? (
                            <button
                              type="button"
                              onClick={() => handleOpenApplicationForm(c.id, 'CRITERIA')}
                              className="hover:text-accent group inline-flex cursor-pointer items-center gap-1 font-semibold text-slate-900 transition-colors"
                              title="Xem tiêu chí & minh chứng học tập đã nộp"
                            >
                              <span>{c.academicScore}</span>
                              <ExternalLink className="size-3 text-slate-400 opacity-60 group-hover:opacity-100" />
                            </button>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-center">
                          {c.languageCert !== '—' ? (
                            <button
                              type="button"
                              onClick={() => handleOpenApplicationForm(c.id, 'CRITERIA')}
                              className="hover:text-accent group inline-flex max-w-[130px] cursor-pointer items-center gap-1 truncate font-medium text-slate-900 transition-colors"
                              title={`Ngoại ngữ: ${c.languageCert} (Xem hồ sơ & minh chứng đã nộp)`}
                            >
                              <span className="truncate">{c.languageCert}</span>
                              <ExternalLink className="size-3 shrink-0 text-slate-400 opacity-60 group-hover:opacity-100" />
                            </button>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-center">
                          {c.conductScore !== '—' ? (
                            <button
                              type="button"
                              onClick={() => handleOpenApplicationForm(c.id, 'CRITERIA')}
                              className="hover:text-accent group inline-flex cursor-pointer items-center gap-1 font-semibold text-slate-900 transition-colors"
                              title="Xem tiêu chí & minh chứng rèn luyện đã nộp"
                            >
                              <span>{c.conductScore}</span>
                              <ExternalLink className="size-3 text-slate-400 opacity-60 group-hover:opacity-100" />
                            </button>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="max-w-[200px] truncate px-3 py-3">
                          {c.researchAchievements !== '—' ? (
                            <button
                              type="button"
                              onClick={() => handleOpenApplicationForm(c.id, 'CRITERIA')}
                              className="hover:text-accent group inline-flex max-w-[190px] cursor-pointer items-center gap-1 truncate font-medium text-slate-900 transition-colors"
                              title={`NCKH: ${c.researchAchievements} (Xem hồ sơ & minh chứng đã nộp)`}
                            >
                              <span className="truncate">{c.researchAchievements}</span>
                              <ExternalLink className="size-3 shrink-0 text-slate-400 opacity-60 group-hover:opacity-100" />
                            </button>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-slate-700">
                          {editingNoteCandidateId === c.id ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={tempNoteText}
                                onChange={(e) => setTempNoteText(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    handleSaveNote(c.id, tempNoteText);
                                  } else if (e.key === 'Escape') {
                                    setEditingNoteCandidateId(null);
                                  }
                                }}
                                autoFocus
                                className="focus:border-accent w-36 rounded border border-slate-300 px-1.5 py-0.5 text-xs text-slate-900 outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveNote(c.id, tempNoteText)}
                                className="rounded p-0.5 text-emerald-600 hover:bg-emerald-50"
                                title="Lưu ghi chú"
                              >
                                <Check className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingNoteCandidateId(null)}
                                className="rounded p-0.5 text-slate-400 hover:bg-slate-100"
                                title="Hủy"
                              >
                                <X className="size-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="group flex items-center justify-between gap-1.5">
                              <span className="truncate text-xs text-slate-700">
                                {customNotes[c.id] !== undefined
                                  ? customNotes[c.id] || '—'
                                  : c.note || '—'}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingNoteCandidateId(c.id);
                                  setTempNoteText(
                                    customNotes[c.id] !== undefined
                                      ? customNotes[c.id]
                                      : c.note || '',
                                  );
                                }}
                                className="hover:text-accent rounded p-0.5 text-slate-400 opacity-70 transition-colors group-hover:opacity-100"
                                title="Chỉnh sửa ghi chú"
                              >
                                <Pencil className="size-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="text-accent px-3 py-3 text-center font-bold">
                          {c.totalScore}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
