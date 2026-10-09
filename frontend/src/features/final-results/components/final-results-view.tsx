'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Award,
  FileCheck2,
  FileDown,
  FileSpreadsheet,
  FileText,
  Search,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import React, { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import {
  decideCycleProposal,
  forwardCycleProposal,
  getCycleProposal,
  publishCycleProposal,
  submitCycleProposal,
} from '@/features/admission-cycles/api/admission-cycles.api';
import {
  CYCLE_PROPOSAL_STATUS_LABELS,
  type CycleProposalDetail,
  type CycleProposalStatus,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { apiClient } from '@/features/auth/api/auth.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import {
  ForwardProposalModal,
  RectorDecisionModal,
  SubmitProposalModal,
} from '@/features/final-results/components/proposal-action-modals';
import { ProposalAppendixPdfDialog } from '@/features/final-results/components/proposal-appendix-pdf-dialog';
import { exportProposalAppendixExcel } from '@/features/final-results/utils/export-proposal-appendix';
import { notification } from '@/lib/notification';
import { cn } from '@/lib/utils';

export interface FinalResultsViewProps {
  initialCycleId?: string;
  hideCycleSelector?: boolean;
}

export function FinalResultsView({
  initialCycleId,
  hideCycleSelector = false,
}: FinalResultsViewProps) {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user, isSystemAdmin } = useRbac();

  // Load available cycles
  const cyclesQuery = useQuery({
    queryKey: ['program-cycles', 'list-for-final-results'],
    queryFn: async () => {
      const res = await apiClient.get<any>('/program-cycles', { params: { limit: 100 } });
      return Array.isArray(res.data) ? res.data : (res.data.items ?? []);
    },
  });

  const availableCycles = useMemo(() => cyclesQuery.data ?? [], [cyclesQuery.data]);

  const defaultCycleId =
    initialCycleId ||
    searchParams.get('cycleId') ||
    (availableCycles.length > 0 ? availableCycles[0].id : '');

  const [selectedCycleId, setSelectedCycleId] = useState<string>(defaultCycleId);

  // Sync if defaultCycleId changes
  React.useEffect(() => {
    if (!selectedCycleId && availableCycles.length > 0) {
      setSelectedCycleId(availableCycles[0].id);
    }
  }, [availableCycles, selectedCycleId]);

  // Query proposal details for selected cycle
  const proposalQuery = useQuery({
    enabled: Boolean(selectedCycleId),
    queryKey: ['program-cycles', selectedCycleId, 'proposal'],
    queryFn: () => getCycleProposal(selectedCycleId),
  });

  const detail: CycleProposalDetail | undefined = proposalQuery.data;

  // Search & Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [filterRecommendation, setFilterRecommendation] = useState<string>('ALL');

  // Modals state
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [isForwardModalOpen, setIsForwardModalOpen] = useState(false);
  const [isRectorModalOpen, setIsRectorModalOpen] = useState(false);

  // User roles check
  const roleCodes = user?.roleCodes ?? [];
  const isSchoolLeadership = roleCodes.includes('SCHOOL_LEADERSHIP') || isSystemAdmin;
  const isAcademicAffairs = roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE') || isSystemAdmin;
  const isFacultyRole =
    roleCodes.includes('FACULTY_LEADERSHIP_REPRESENTATIVE') ||
    roleCodes.includes('MAJOR_HEAD') ||
    roleCodes.includes('KSTN_PROGRAM_COORDINATOR') ||
    isSystemAdmin;

  // Mutations
  const submitMutation = useMutation({
    mutationFn: (notes: string) => submitCycleProposal(selectedCycleId, { notes }),
    onSuccess: (data) => {
      queryClient.setQueryData(['program-cycles', selectedCycleId, 'proposal'], data);
      notification.success('Đã trình Dự thảo danh sách trúng tuyển lên Phòng Đào tạo!');
      setIsSubmitModalOpen(false);
    },
    onError: (err: any) => {
      notification.error(err.response?.data?.message || 'Lỗi khi gửi dự thảo.');
    },
  });

  const forwardMutation = useMutation({
    mutationFn: (notes: string) => forwardCycleProposal(selectedCycleId, { notes }),
    onSuccess: (data) => {
      queryClient.setQueryData(['program-cycles', selectedCycleId, 'proposal'], data);
      notification.success('Phòng Đào tạo đã xác nhận thẩm định và trình Ban Giám hiệu!');
      setIsForwardModalOpen(false);
    },
    onError: (err: any) => {
      notification.error(err.response?.data?.message || 'Lỗi khi trình Ban Giám hiệu.');
    },
  });

  const decideMutation = useMutation({
    mutationFn: (input: any) => decideCycleProposal(selectedCycleId, input),
    onSuccess: (data) => {
      queryClient.setQueryData(['program-cycles', selectedCycleId, 'proposal'], data);
      notification.success(
        data.proposal.status === 'APPROVED_BY_RECTOR'
          ? 'Ban Giám hiệu đã phê duyệt danh sách trúng tuyển!'
          : 'Đã gửi yêu cầu điều chỉnh lại danh sách.',
      );
      setIsRectorModalOpen(false);
    },
    onError: (err: any) => {
      notification.error(
        err.response?.data?.message || 'Lỗi khi lưu quyết định của Ban Giám hiệu.',
      );
    },
  });

  const publishMutation = useMutation({
    mutationFn: () => publishCycleProposal(selectedCycleId),
    onSuccess: (data) => {
      queryClient.setQueryData(['program-cycles', selectedCycleId, 'proposal'], data);
      notification.success(
        'Đã công bố Quyết định và kết quả trúng tuyển chính thức cho sinh viên!',
      );
    },
    onError: (err: any) => {
      notification.error(err.response?.data?.message || 'Lỗi khi công bố kết quả.');
    },
  });

  // Filter candidates
  const filteredCandidates = useMemo(() => {
    if (!detail) {
      return [];
    }
    return detail.candidates.filter((c) => {
      const matchSearch =
        !searchTerm.trim() ||
        c.studentCode.toLowerCase().includes(searchTerm.toLowerCase().trim()) ||
        c.name.toLowerCase().includes(searchTerm.toLowerCase().trim()) ||
        c.className.toLowerCase().includes(searchTerm.toLowerCase().trim());

      const matchFilter =
        filterRecommendation === 'ALL' ||
        (filterRecommendation === 'ADMITTED' && c.recommendationStatus === 'Trúng tuyển') ||
        (filterRecommendation === 'RESERVED' && c.recommendationStatus === 'Dự bị') ||
        (filterRecommendation === 'PROPOSED' && c.isProposed);

      return matchSearch && matchFilter;
    });
  }, [detail, searchTerm, filterRecommendation]);

  const proposalStatus: CycleProposalStatus = detail?.proposal.status || 'DRAFT';

  // Step indicators
  const steps = [
    {
      num: 1,
      title: 'Khoa lập Dự thảo',
      desc: 'Mẫu Phụ lục 2',
      isCompleted: proposalStatus !== 'DRAFT',
      isCurrent: proposalStatus === 'DRAFT' || proposalStatus === 'REJECTED',
    },
    {
      num: 2,
      title: 'P. Đào tạo Thẩm định',
      desc: 'Rà soát tiêu chuẩn',
      isCompleted:
        proposalStatus === 'SUBMITTED_TO_RECTOR' || proposalStatus === 'APPROVED_BY_RECTOR',
      isCurrent: proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS',
    },
    {
      num: 3,
      title: 'Ban Giám hiệu Phê duyệt',
      desc: 'Ký Quyết định',
      isCompleted: proposalStatus === 'APPROVED_BY_RECTOR',
      isCurrent: proposalStatus === 'SUBMITTED_TO_RECTOR',
    },
    {
      num: 4,
      title: 'Công bố Quyết định',
      desc: 'Thông báo sinh viên',
      isCompleted: Boolean(detail?.proposal.publishedAt),
      isCurrent: proposalStatus === 'APPROVED_BY_RECTOR' && !detail?.proposal.publishedAt,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Header & Selector */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="text-accent size-6" />
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
              Phê duyệt Kết quả & Dự thảo Phụ lục 2
            </h1>
          </div>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Quy trình Điều 10: Đơn vị đào tạo lập dự thảo Phụ lục 2 ➔ Trình Phòng Đào tạo thẩm định
            ➔ Ban Giám hiệu xem xét, phê duyệt ➔ Công bố Quyết định.
          </p>
        </div>

        {!hideCycleSelector && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold whitespace-nowrap text-slate-600">
              Đợt xét tuyển:
            </span>
            <select
              value={selectedCycleId}
              onChange={(e) => setSelectedCycleId(e.target.value)}
              className="focus:border-accent min-w-[260px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none"
            >
              {availableCycles.map((c: any) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.academicYear})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {proposalQuery.isLoading ? (
        <CardGridSkeleton count={4} />
      ) : !detail ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <AlertCircle className="mx-auto size-10 text-slate-400" />
          <h3 className="mt-3 text-base font-bold text-slate-800">
            Không tìm thấy thông tin đợt xét tuyển
          </h3>
          <p className="mt-1 text-xs text-slate-500">Vui lòng chọn một đợt xét tuyển hợp lệ.</p>
        </div>
      ) : (
        <>
          {/* Workflow Stepper Bar */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                Tiến trình phê duyệt theo Điều 10
              </span>
              <span
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-bold',
                  proposalStatus === 'APPROVED_BY_RECTOR'
                    ? 'bg-emerald-100 text-emerald-800'
                    : proposalStatus === 'REJECTED'
                      ? 'bg-rose-100 text-rose-800'
                      : proposalStatus === 'DRAFT'
                        ? 'bg-slate-100 text-slate-700'
                        : 'bg-amber-100 text-amber-800',
                )}
              >
                Trạng thái: {CYCLE_PROPOSAL_STATUS_LABELS[proposalStatus]}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              {steps.map((step) => (
                <div
                  key={step.num}
                  className={cn(
                    'relative flex items-center gap-3 rounded-xl border p-3.5 transition-all',
                    step.isCompleted
                      ? 'border-emerald-300 bg-emerald-50/50'
                      : step.isCurrent
                        ? 'border-accent bg-accent/5 ring-accent/20 ring-2'
                        : 'border-slate-200 bg-slate-50/50 opacity-60',
                  )}
                >
                  <div
                    className={cn(
                      'flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                      step.isCompleted
                        ? 'bg-emerald-600 text-white'
                        : step.isCurrent
                          ? 'bg-accent text-white'
                          : 'bg-slate-200 text-slate-600',
                    )}
                  >
                    {step.isCompleted ? '✓' : step.num}
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">{step.title}</h4>
                    <p className="text-[11px] text-slate-500">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Quyết định của BGH nếu đã có */}
            {detail.proposal.rectorDecisionNo && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-950">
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
          </div>

          {/* Stats Bar */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs">
              <span className="text-[11px] font-bold text-slate-500 uppercase">
                Chỉ tiêu xét tuyển
              </span>
              <div className="mt-1 text-xl font-bold text-slate-900">
                {detail.stats.quota ? `${detail.stats.quota} SV` : 'Không giới hạn'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs">
              <span className="text-[11px] font-bold text-slate-500 uppercase">
                Tổng ứng viên nộp
              </span>
              <div className="mt-1 text-xl font-bold text-slate-900">
                {detail.stats.totalCandidates} hồ sơ
              </div>
            </div>
            <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs">
              <span className="text-[11px] font-bold text-slate-500 uppercase">
                Hội đồng duyệt đạt
              </span>
              <div className="mt-1 text-xl font-bold text-emerald-600">
                {detail.stats.approvedCount} hồ sơ
              </div>
            </div>
            <div className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs">
              <span className="text-[11px] font-bold text-slate-500 uppercase">
                Đề xuất trúng tuyển
              </span>
              <div className="text-accent mt-1 text-xl font-bold">
                {detail.stats.proposedCount} SV
              </div>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
            {/* Left: Export Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsPdfModalOpen(true)}
                className="text-xs font-semibold"
              >
                <FileDown className="mr-1.5 size-4 text-rose-600" />
                Xuất PDF (Phụ lục 2)
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => exportProposalAppendixExcel(detail, filteredCandidates)}
                className="text-xs font-semibold"
              >
                <FileSpreadsheet className="mr-1.5 size-4 text-emerald-600" />
                Xuất Excel
              </Button>
            </div>

            {/* Right: Workflow Action Buttons based on Role & State */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Step 1: Đơn vị đào tạo submit */}
              {isFacultyRole && (proposalStatus === 'DRAFT' || proposalStatus === 'REJECTED') && (
                <Button
                  size="sm"
                  onClick={() => setIsSubmitModalOpen(true)}
                  className="bg-accent hover:bg-accent-strong text-xs font-semibold text-white shadow-xs"
                >
                  <Send className="mr-1.5 size-4" />
                  Trình Phòng Đào tạo (Phụ lục 2)
                </Button>
              )}

              {/* Step 2: Phòng Đào tạo forward */}
              {isAcademicAffairs && proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' && (
                <Button
                  size="sm"
                  onClick={() => setIsForwardModalOpen(true)}
                  className="bg-indigo-600 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
                >
                  <FileCheck2 className="mr-1.5 size-4" />
                  Thẩm định & Trình Ban Giám hiệu
                </Button>
              )}

              {/* Step 3: Ban Giám hiệu decide */}
              {isSchoolLeadership &&
                (proposalStatus === 'SUBMITTED_TO_RECTOR' ||
                  proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS') && (
                  <Button
                    size="sm"
                    onClick={() => setIsRectorModalOpen(true)}
                    className="bg-emerald-600 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
                  >
                    <ShieldCheck className="mr-1.5 size-4" />
                    Ban Giám hiệu Phê duyệt (Ký QĐ)
                  </Button>
                )}

              {/* Step 4: Publish results */}
              {(isSchoolLeadership || isAcademicAffairs || isFacultyRole) &&
                proposalStatus === 'APPROVED_BY_RECTOR' &&
                !detail.proposal.publishedAt && (
                  <Button
                    size="sm"
                    onClick={() => publishMutation.mutate()}
                    disabled={publishMutation.isPending}
                    className="bg-accent hover:bg-accent-strong text-xs font-semibold text-white shadow-xs"
                  >
                    <Award className="mr-1.5 size-4" />
                    {publishMutation.isPending
                      ? 'Đang công bố...'
                      : 'Công bố Quyết định trúng tuyển'}
                  </Button>
                )}
            </div>
          </div>

          {/* Candidates Table - Phụ lục 2 */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
            {/* Table Filters */}
            <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <FileText className="size-4 text-slate-500" />
                <span className="text-xs font-bold tracking-wider text-slate-700 uppercase">
                  Bảng danh sách sinh viên theo mẫu Phụ lục 2
                </span>
                <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                  {filteredCandidates.length} sinh viên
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
                    className="focus:border-accent h-8 rounded-lg border border-slate-300 bg-white pr-3 pl-8 text-xs text-slate-900 outline-none"
                  />
                </div>

                <select
                  value={filterRecommendation}
                  onChange={(e) => setFilterRecommendation(e.target.value)}
                  className="focus:border-accent h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800 outline-none"
                >
                  <option value="ALL">Tất cả kết quả</option>
                  <option value="ADMITTED">Trúng tuyển</option>
                  <option value="RESERVED">Dự bị</option>
                  <option value="PROPOSED">Có trong đề xuất</option>
                </select>
              </div>
            </div>

            {/* Table Content */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-100/80 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
                  <tr>
                    <th className="w-12 px-3 py-3 text-center">STT</th>
                    <th className="px-3 py-3 font-mono">MSSV</th>
                    <th className="px-4 py-3">Họ và tên</th>
                    <th className="px-3 py-3">Lớp</th>
                    <th className="px-3 py-3">Ngành</th>
                    <th className="px-3 py-3 text-center">Điểm học tập</th>
                    <th className="px-3 py-3 text-center">Ngoại ngữ</th>
                    <th className="px-3 py-3 text-center">Điểm RL</th>
                    <th className="px-3 py-3">Thành tích NCKH</th>
                    <th className="px-3 py-3 text-center">Tổng điểm</th>
                    <th className="px-3 py-3 text-center">Kết quả đề xuất</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCandidates.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="py-12 text-center text-slate-400">
                        Chưa có sinh viên nào phù hợp với bộ lọc hiện tại.
                      </td>
                    </tr>
                  ) : (
                    filteredCandidates.map((c) => (
                      <tr
                        key={c.id}
                        className={cn(
                          'transition-colors hover:bg-slate-50/80',
                          c.recommendationStatus === 'Trúng tuyển' && 'bg-emerald-50/20',
                        )}
                      >
                        <td className="px-3 py-3 text-center font-bold text-slate-600">{c.stt}</td>
                        <td className="px-3 py-3 font-mono font-medium text-slate-900">
                          {c.studentCode}
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900">{c.name}</td>
                        <td className="px-3 py-3 text-slate-600">{c.className}</td>
                        <td className="px-3 py-3 text-slate-600">{c.major}</td>
                        <td className="px-3 py-3 text-center font-medium">{c.academicScore}</td>
                        <td className="px-3 py-3 text-center">{c.languageCert}</td>
                        <td className="px-3 py-3 text-center">{c.conductScore}</td>
                        <td
                          className="max-w-[200px] truncate px-3 py-3"
                          title={c.researchAchievements}
                        >
                          {c.researchAchievements}
                        </td>
                        <td className="text-accent px-3 py-3 text-center font-bold">
                          {c.totalScore}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span
                            className={cn(
                              'inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                              c.recommendationStatus === 'Trúng tuyển'
                                ? 'bg-emerald-100 text-emerald-800'
                                : c.recommendationStatus === 'Dự bị'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-slate-100 text-slate-600',
                            )}
                          >
                            {c.recommendationStatus}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Action Modals */}
          <SubmitProposalModal
            isOpen={isSubmitModalOpen}
            onClose={() => setIsSubmitModalOpen(false)}
            onSubmit={(notes) => submitMutation.mutate(notes)}
            isPending={submitMutation.isPending}
            candidateCount={detail.stats.proposedCount || detail.stats.approvedCount}
          />

          <ForwardProposalModal
            isOpen={isForwardModalOpen}
            onClose={() => setIsForwardModalOpen(false)}
            onSubmit={(notes) => forwardMutation.mutate(notes)}
            isPending={forwardMutation.isPending}
          />

          <RectorDecisionModal
            isOpen={isRectorModalOpen}
            onClose={() => setIsRectorModalOpen(false)}
            onSubmit={(input) => decideMutation.mutate(input)}
            isPending={decideMutation.isPending}
          />

          <ProposalAppendixPdfDialog
            isOpen={isPdfModalOpen}
            onClose={() => setIsPdfModalOpen(false)}
            detail={detail}
            candidates={filteredCandidates}
          />
        </>
      )}
    </div>
  );
}
