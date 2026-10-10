'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Award,
  Check,
  Clock,
  ExternalLink,
  FileCheck2,
  FileDown,
  FileText,
  Pencil,
  Search,
  ShieldCheck,
  X,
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
} from '@/features/admission-cycles/api/admission-cycles.api';
import {
  type CycleProposalDetail,
  type CycleProposalStatus,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { apiClient } from '@/features/auth/api/auth.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import {
  ForwardProposalModal,
  RectorDecisionModal,
} from '@/features/final-results/components/proposal-action-modals';
import { ProposalAppendixPdfDialog } from '@/features/final-results/components/proposal-appendix-pdf-dialog';
import { notification } from '@/lib/notification';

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

  // Modals state
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  const [isForwardModalOpen, setIsForwardModalOpen] = useState(false);
  const [isRectorModalOpen, setIsRectorModalOpen] = useState(false);

  // Custom Notes editing & persistence
  const [customNotes, setCustomNotes] = useState<Record<string, string>>({});
  const [editingNoteCandidateId, setEditingNoteCandidateId] = useState<string | null>(null);
  const [tempNoteText, setTempNoteText] = useState('');

  React.useEffect(() => {
    if (!selectedCycleId) {
      return;
    }
    try {
      const saved = localStorage.getItem(`cycle_proposal_notes_${selectedCycleId}`);
      if (saved) {
        setCustomNotes(JSON.parse(saved));
      } else {
        setCustomNotes({});
      }
    } catch {
      setCustomNotes({});
    }
  }, [selectedCycleId]);

  const handleSaveNote = (candidateId: string, text: string) => {
    const trimmed = text.trim();
    setCustomNotes((prev) => {
      const updated = { ...prev, [candidateId]: trimmed };
      try {
        localStorage.setItem(`cycle_proposal_notes_${selectedCycleId}`, JSON.stringify(updated));
      } catch {
        // ignore localStorage errors
      }
      return updated;
    });
    setEditingNoteCandidateId(null);
  };

  const handleOpenApplicationForm = (candidateId: string) => {
    if (!selectedCycleId) {
      return;
    }
    window.open(
      `/dashboard/admission-cycles/${selectedCycleId}/applications/${candidateId}`,
      '_blank',
    );
  };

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
      return matchSearch;
    });
  }, [detail, searchTerm]);

  const candidatesWithCustomNotes = useMemo(() => {
    return filteredCandidates.map((c) => ({
      ...c,
      note: customNotes[c.id] !== undefined ? customNotes[c.id] : c.note || '',
    }));
  }, [filteredCandidates, customNotes]);

  const proposalStatus: CycleProposalStatus = detail?.proposal.status || 'DRAFT';

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-accent/10 text-accent grid size-10 place-items-center rounded-xl">
            <ShieldCheck className="size-5" />
          </div>
          <div>
            <h1 className="text-accent text-[22px] leading-[1.3] font-semibold tracking-normal sm:text-2xl">
              Duyệt kết quả
            </h1>
          </div>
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
          {/* Quyết định của BGH nếu đã có */}
          {detail.proposal.rectorDecisionNo && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-950">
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
                Xuất PDF
              </Button>
            </div>

            {/* Right: Workflow Action Buttons based on Role & State */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Trạng thái dự thảo khi chưa trình */}
              {proposalStatus === 'DRAFT' && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600">
                  <Clock className="size-3.5 text-slate-400" />
                  Chờ đơn vị xét tuyển trình dự thảo
                </span>
              )}

              {proposalStatus === 'REJECTED' && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800">
                  <AlertCircle className="size-3.5 text-rose-600" />
                  Đã yêu cầu đơn vị điều chỉnh lại danh sách
                </span>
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

          {/* Candidates Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
            {/* Table Filters */}
            <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <FileText className="size-4 text-slate-500" />
                <span className="text-xs font-bold tracking-wider text-slate-700 uppercase">
                  Danh sách sinh viên trúng tuyển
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
                    className="focus:border-accent h-8 w-64 rounded-lg border border-slate-300 bg-white pr-3 pl-8 text-xs text-slate-900 outline-none"
                  />
                </div>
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
                            onClick={() => handleOpenApplicationForm(c.id)}
                            className="hover:text-accent cursor-pointer font-mono font-medium transition-colors hover:underline"
                            title="Nhấn để xem hồ sơ / đơn đăng ký gốc của sinh viên"
                          >
                            {c.studentCode}
                          </button>
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900">
                          <button
                            type="button"
                            onClick={() => handleOpenApplicationForm(c.id)}
                            className="hover:text-accent cursor-pointer text-left font-bold transition-colors hover:underline"
                            title="Nhấn để xem hồ sơ / đơn đăng ký gốc của sinh viên"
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
                              onClick={() => handleOpenApplicationForm(c.id)}
                              className="hover:text-accent group inline-flex cursor-pointer items-center gap-1 font-semibold text-slate-900 transition-colors"
                              title="Xem hồ sơ / đơn đăng ký đã nộp của sinh viên"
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
                              onClick={() => handleOpenApplicationForm(c.id)}
                              className="hover:text-accent group inline-flex max-w-[130px] cursor-pointer items-center gap-1 truncate font-medium text-slate-900 transition-colors"
                              title={`Ngoại ngữ: ${c.languageCert} (Xem hồ sơ đã nộp)`}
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
                              onClick={() => handleOpenApplicationForm(c.id)}
                              className="hover:text-accent group inline-flex cursor-pointer items-center gap-1 font-semibold text-slate-900 transition-colors"
                              title="Xem hồ sơ / đơn đăng ký đã nộp của sinh viên"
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
                              onClick={() => handleOpenApplicationForm(c.id)}
                              className="hover:text-accent group inline-flex max-w-[190px] cursor-pointer items-center gap-1 truncate font-medium text-slate-900 transition-colors"
                              title={`NCKH: ${c.researchAchievements} (Xem hồ sơ đã nộp)`}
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
                                placeholder="Nhập ghi chú..."
                                className="focus:border-accent h-7 w-32 rounded border border-slate-300 bg-white px-2 text-xs text-slate-900 outline-none sm:w-44"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveNote(c.id, tempNoteText)}
                                className="rounded p-1 text-emerald-600 hover:bg-emerald-50"
                                title="Lưu ghi chú"
                              >
                                <Check className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingNoteCandidateId(null)}
                                className="rounded p-1 text-slate-400 hover:bg-slate-100"
                                title="Hủy"
                              >
                                <X className="size-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="group flex items-center gap-1.5">
                              <span className="max-w-[140px] truncate">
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

          {/* Action Modals */}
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
            candidates={candidatesWithCustomNotes}
          />
        </>
      )}
    </div>
  );
}
