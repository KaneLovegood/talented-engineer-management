'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Eye,
  FileCheck2,
  FileText,
  HelpCircle,
  Lock,
  Maximize2,
  Search,
  SlidersHorizontal,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { AccessDeniedView } from '@/components/layout/access-denied';
import { DashboardSession } from '@/features/auth/components/dashboard-session';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import {
  getAdmissionCycles,
  getMyApplications,
  getReviewerApplicationDetails,
  getReviewerApplications,
  reviewApplicationAchievement,
  updateReviewerApplicationStatus,
} from '@/features/achievements/api/achievements.api';
import { myAchievementsQueryOptions } from '@/features/achievements/hooks/achievements.queries';
import { getPrograms } from '@/features/programs/api/programs.api';
import { listAdmissionCycles } from '@/features/admission-cycles/api/admission-cycles.api';
import { TableSkeleton } from '@/components/ui/skeleton';
import { notification } from '@/lib/notification';

const statusDisplayNames: Record<string, string> = {
  SUBMITTED: 'Đã nộp',
  UNDER_REVIEW: 'Đang thẩm định',
  NEEDS_SUPPLEMENT: 'Cần bổ sung',
  APPROVED: 'Đã duyệt đạt',
  REJECTED: 'Không đạt',
  DRAFT: 'Bản nháp',
};

const statusClassNames: Record<string, string> = {
  SUBMITTED: 'bg-[#e9efff] text-[#002b6b]',
  UNDER_REVIEW: 'bg-[#dbeafe] text-[#1d4ed8]',
  NEEDS_SUPPLEMENT: 'bg-[#ffedd5] text-[#c2410c]',
  APPROVED: 'bg-[#d1fae5] text-[#047857]',
  REJECTED: 'bg-[#ffdada] text-red-600',
  DRAFT: 'bg-slate-100 text-slate-700',
};

function ApplicationsContent() {
  const queryClient = useQueryClient();
  const { user } = useRbac();
  const canApprove =
    user?.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
    user?.roleCodes.includes('MAJOR_HEAD') ||
    user?.roleCodes.includes('KSTN_PROGRAM_COORDINATOR');

  const [programFilter, setProgramFilter] = useState('ALL');
  const [cycleFilter, setCycleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);

  // Queries for Programs and Cycles
  const { data: programs = [] } = useQuery({
    queryKey: ['programs-list'],
    queryFn: getPrograms,
  });

  const { data: allCycles = [] } = useQuery({
    queryKey: ['admission-cycles-all'],
    queryFn: () => listAdmissionCycles(),
  });

  // Dynamic cycles based on selected program
  const filteredCycles = useMemo(() => {
    if (programFilter === 'ALL') return allCycles;
    return allCycles.filter((c) => c.programId === programFilter);
  }, [allCycles, programFilter]);

  // File Preview Lightbox State
  const [previewFile, setPreviewFile] = useState<{
    fileId: string;
    originalName: string;
    url: string;
  } | null>(null);

  // Collapsed state for criteria cards: { [criterionCode]: boolean }
  const [collapsedCards, setCollapsedCards] = useState<Record<string, boolean>>({});

  const toggleCardCollapse = (code: string) => {
    setCollapsedCards((prev) => ({
      ...prev,
      [code]: !prev[code],
    }));
  };

  // Load all applications
  const { data: apps = [], isPending } = useQuery({
    queryKey: ['reviewer', 'applications', programFilter, cycleFilter, statusFilter],
    queryFn: () =>
      getReviewerApplications(
        cycleFilter === 'ALL' ? undefined : cycleFilter,
        statusFilter === 'ALL' ? undefined : statusFilter,
        programFilter === 'ALL' ? undefined : programFilter,
      ),
  });

  const filteredApps = useMemo(() => {
    let result = apps;
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      result = result.filter(
        (a: any) =>
          a.studentName?.toLowerCase().includes(q) ||
          a.studentCode?.toLowerCase().includes(q) ||
          a.programName?.toLowerCase().includes(q) ||
          a.cycleName?.toLowerCase().includes(q) ||
          a.facultyName?.toLowerCase().includes(q),
      );
    }
    return result;
  }, [apps, searchQuery]);

  // Load detail of selected application
  const { data: detail = null, isPending: isPendingDetail } = useQuery({
    queryKey: ['reviewer', 'application-detail', selectedAppId],
    queryFn: () => getReviewerApplicationDetails(selectedAppId!),
    enabled: Boolean(selectedAppId),
  });

  // Check if this application is already evaluated / completed
  const isEvaluated = detail?.status === 'APPROVED' || detail?.status === 'REJECTED';
  const isReadOnly = isEvaluated || !canApprove;

  // Local state for Evaluation Form
  const [localComments, setLocalComments] = useState<Record<string, string>>({});
  const [localReviewStatuses, setLocalReviewStatuses] = useState<Record<string, string>>({});
  const [appStatus, setAppStatus] = useState('SUBMITTED');

  // Scoring states per criterion: { [criterionCode]: boolean } for auto-scoring toggle
  const [autoScoring, setAutoScoring] = useState<Record<string, boolean>>({});
  // Manual score input values per criterion: { [criterionCode]: number }
  const [manualScores, setManualScores] = useState<Record<string, number>>({});

  // Mutations
  const reviewAchievementMutation = useMutation({
    mutationFn: ({
      appId,
      achId,
      status,
      comment,
    }: {
      appId: string;
      achId: string;
      status: string;
      comment?: string;
    }) => reviewApplicationAchievement(appId, achId, status, comment),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'application-detail', selectedAppId],
      });
      notification.success('Đã cập nhật trạng thái thẩm định minh chứng.');
    },
  });

  const updateAppStatusMutation = useMutation({
    mutationFn: ({
      appId,
      status,
      score,
      scoreBreakdown,
    }: {
      appId: string;
      status: string;
      score?: number;
      scoreBreakdown?: any[];
    }) => updateReviewerApplicationStatus(appId, status, undefined, score, scoreBreakdown),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'application-detail', selectedAppId],
      });
      void queryClient.invalidateQueries({ queryKey: ['reviewer', 'applications'] });
      notification.success('Đã lưu kết quả đánh giá và chấm điểm thành công!');
      // Auto exit after scoring as requested
      setSelectedAppId(null);
    },
  });

  // Sync state when detail loads
  useEffect(() => {
    if (detail) {
      setAppStatus(detail.status || 'SUBMITTED');

      const comments: Record<string, string> = {};
      const statuses: Record<string, string> = {};
      detail.achievements?.forEach((ach: any) => {
        comments[ach.sourceAchievementId] = ach.reviewerComment ?? '';
        statuses[ach.sourceAchievementId] = ach.reviewStatus ?? 'PENDING';
      });
      setLocalComments(comments);
      setLocalReviewStatuses(statuses);

      // Initialize auto scoring states and manual scores from existing breakdown
      const autoMap: Record<string, boolean> = {};
      const scoreMap: Record<string, number> = {};

      detail.criteria?.forEach((crit: any) => {
        const existing = detail.scoreBreakdown?.find((b: any) => b.criterionCode === crit.code);
        if (existing) {
          autoMap[crit.code] = existing.isAutoScored !== false;
          scoreMap[crit.code] = Number(existing.score);
        } else {
          autoMap[crit.code] = true;
          scoreMap[crit.code] = 0;
        }
      });

      setAutoScoring(autoMap);
      setManualScores(scoreMap);
    }
  }, [detail]);

  // Calculate dynamic scores per criterion (Direct true score without inflated increment math)
  const scoringDetails = useMemo(() => {
    if (!detail || !detail.criteria) return { items: [], totalScore: 0 };

    let totalScoreSum = 0;
    let totalWeightSum = 0;

    const items = detail.criteria.map((crit: any) => {
      const matchedAch = detail.achievements?.find((a: any) => a.criterionCode === crit.code);
      const isAuto = autoScoring[crit.code] !== false; // Default true

      let computedAutoScore = 0;
      if (matchedAch) {
        const snap = matchedAch.snapshot || {};
        const numVal = Number(snap.numericValue);

        // Direct true score from numeric value (e.g. GPA 3.6 -> 3.6)
        if (!isNaN(numVal) && numVal > 0) {
          computedAutoScore = Math.min(crit.maxScore, numVal);
        } else if (matchedAch.reviewStatus === 'APPROVED') {
          computedAutoScore = crit.maxScore;
        } else {
          computedAutoScore = 0;
        }
      }

      const activeScore = isAuto
        ? Math.round(computedAutoScore * 100) / 100
        : Math.round((manualScores[crit.code] ?? 0) * 100) / 100;

      const weight = crit.weight || 1;
      totalScoreSum += activeScore * weight;
      totalWeightSum += weight;

      return {
        criterion: crit,
        matchedAch,
        autoScore: Math.round(computedAutoScore * 100) / 100,
        activeScore,
        isAuto,
      };
    });

    const finalTotal = totalWeightSum > 0 ? Math.round((totalScoreSum / totalWeightSum) * 100) / 100 : 0;
    return { items, totalScore: finalTotal };
  }, [detail, autoScoring, manualScores]);

  const handleSaveEvaluation = () => {
    if (!detail || isReadOnly) return;
    const scoreBreakdown = scoringDetails.items.map((item: any) => ({
      criterionCode: item.criterion.code,
      criterionName: item.criterion.name,
      score: item.activeScore,
      maxScore: item.criterion.maxScore,
      isAutoScored: item.isAuto,
    }));

    updateAppStatusMutation.mutate({
      appId: detail.id,
      status: appStatus,
      score: scoringDetails.totalScore,
      scoreBreakdown,
    });
  };

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] lg:pb-8 lg:pl-[var(--sidebar-width)] transition-[padding-left] duration-200">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
        <section aria-labelledby="applications-title" className="space-y-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1
                id="applications-title"
                className="font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-bold tracking-[-0.02em] sm:text-[28px] sm:leading-9 md:text-[32px] md:leading-10 text-[#002b6b]"
              >
                Danh sách hồ sơ ứng tuyển
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-[#434651]">
                Theo dõi, thẩm định minh chứng và chấm điểm hồ sơ sinh viên đăng ký chương trình Kỹ sư Tài năng.
              </p>
            </div>
          </div>

          {/* Filter Bar */}
          <section
            aria-label="Bộ lọc hồ sơ"
            className="grid gap-3.5 rounded-2xl border border-[#c4c6d2]/40 bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)] sm:grid-cols-2 lg:grid-cols-4 items-end"
          >
            {/* Filter: Program & Faculty */}
            <label className="block min-w-0">
              <span className="mb-1.5 block text-[11px] font-semibold tracking-[0.04em] text-[#434651] uppercase">
                CHƯƠNG TRÌNH KSTN & KHOA
              </span>
              <select
                value={programFilter}
                onChange={(e) => {
                  setProgramFilter(e.target.value);
                  setCycleFilter('ALL');
                }}
                className="h-10 w-full rounded-xl border border-[#c4c6d2]/60 bg-[#f7f9fc] px-3 text-xs font-semibold text-slate-800 outline-none transition focus:border-[#002b6b] focus:bg-white"
              >
                <option value="ALL">Tất cả chương trình KSTN</option>
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} {p.facultyName ? `— (${p.facultyName})` : ''}
                  </option>
                ))}
              </select>
            </label>

            {/* Filter: Admission Cycle */}
            <label className="block min-w-0">
              <span className="mb-1.5 block text-[11px] font-semibold tracking-[0.04em] text-[#434651] uppercase">
                ĐỢT XÉT TUYỂN
              </span>
              <select
                value={cycleFilter}
                onChange={(e) => setCycleFilter(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#c4c6d2]/60 bg-[#f7f9fc] px-3 text-xs font-semibold text-slate-800 outline-none transition focus:border-[#002b6b] focus:bg-white"
              >
                <option value="ALL">Tất cả đợt xét tuyển</option>
                {filteredCycles.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.academicYear ? `(${c.academicYear})` : ''}
                  </option>
                ))}
              </select>
            </label>

            {/* Filter: Application Status */}
            <label className="block min-w-0">
              <span className="mb-1.5 block text-[11px] font-semibold tracking-[0.04em] text-[#434651] uppercase">
                TRẠNG THÁI HỒ SƠ
              </span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#c4c6d2]/60 bg-[#f7f9fc] px-3 text-xs font-semibold text-slate-800 outline-none transition focus:border-[#002b6b] focus:bg-white"
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="SUBMITTED">Đã nộp</option>
                <option value="UNDER_REVIEW">Đang thẩm định</option>
                <option value="NEEDS_SUPPLEMENT">Cần bổ sung</option>
                <option value="APPROVED">Đã duyệt đạt</option>
                <option value="REJECTED">Không đạt</option>
              </select>
            </label>

            {/* Filter: Search Input */}
            <div className="block min-w-0">
              <span className="mb-1.5 block text-[11px] font-semibold tracking-[0.04em] text-[#434651] uppercase">
                TÌM KIẾM SINH VIÊN
              </span>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm MSSV, Họ tên..."
                  className="h-10 w-full rounded-xl border border-[#c4c6d2]/60 bg-[#f7f9fc] pl-9 pr-3 text-xs outline-none transition focus:border-[#002b6b] focus:bg-white"
                />
              </div>
            </div>
          </section>

          {/* Data Table */}
          <section
            aria-label="Bảng hồ sơ"
            className="overflow-hidden rounded-2xl border border-[#c4c6d2]/40 bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
          >
            {isPending ? (
              <TableSkeleton label="Đang tải danh sách hồ sơ" rows={5} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse text-left">
                  <thead className="bg-[#f7f9fc] text-[11px] font-bold tracking-[0.05em] text-[#434651] uppercase border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3.5 text-center w-12">STT</th>
                      <th className="px-4 py-3.5 w-44">Sinh viên</th>
                      <th className="px-4 py-3.5 min-w-[200px]">Chương trình KSTN & Khoa</th>
                      <th className="px-4 py-3.5 w-48">Đợt xét tuyển</th>
                      <th className="px-4 py-3.5 text-center w-28">Điểm tổng kết</th>
                      <th className="px-4 py-3.5 text-center w-36">Trạng thái</th>
                      <th className="px-4 py-3.5 text-center w-40">Hành động</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#c4c6d2]/20 text-xs">
                    {filteredApps.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                          Không có hồ sơ nào phù hợp với bộ lọc hiện tại.
                        </td>
                      </tr>
                    ) : (
                      filteredApps.map((app: any, idx: number) => {
                        const appEvaluated = app.status === 'APPROVED' || app.status === 'REJECTED';

                        return (
                          <tr key={app.id} className="hover:bg-slate-50 transition-colors">
                            <td className="px-4 py-3.5 text-center text-slate-500">{idx + 1}</td>
                            <td className="px-4 py-3.5">
                              <div className="font-semibold text-[#002b6b] text-sm">
                                {app.studentName}
                              </div>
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
                                <span className="inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 mt-0.5">
                                  Năm học: {app.academicYear}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              <span className="inline-block rounded-lg bg-[#edf3ff] px-2.5 py-1 font-mono text-xs font-bold text-[#002b6b] border border-[#c6d7fe]">
                                {app.totalScore !== undefined ? Number(app.totalScore).toFixed(2) : '0.00'}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              <span
                                className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusClassNames[app.status] || 'bg-slate-100'
                                  }`}
                              >
                                {statusDisplayNames[app.status] || app.status}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setSelectedAppId(app.id)}
                                className={`h-8 text-xs font-semibold px-3 shadow-2xs ${appEvaluated
                                  ? 'border-slate-300 text-slate-700 hover:bg-slate-100'
                                  : 'border-[#002b6b]/30 text-[#002b6b] hover:bg-[#002b6b] hover:text-white'
                                  }`}
                              >
                                {appEvaluated ? (
                                  <>
                                    <Eye className="mr-1.5 size-3.5" /> Xem hồ sơ
                                  </>
                                ) : (
                                  <>
                                    <Eye className="mr-1.5 size-3.5" /> Thẩm định & Chấm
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
            )}
          </section>
        </section>
      </div>

      {/* FULL-SCREEN EVALUATION & SCORING WORKSPACE */}
      {selectedAppId && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[#f8fafc] text-slate-900 select-none animate-in fade-in duration-150">
          {/* Top Header */}
          <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6 shadow-xs">
            <div className="flex items-center gap-4 min-w-0">
              <button
                type="button"
                onClick={() => setSelectedAppId(null)}
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <ArrowLeft className="size-4" /> Quay lại
              </button>
              <div className="h-6 w-px bg-slate-200" />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${isEvaluated ? 'bg-slate-100 text-slate-700' : 'bg-[#edf3ff] text-[#002b6b]'
                      }`}
                  >
                    {isEvaluated ? 'HỒ SƠ ĐÃ ĐÁNH GIÁ (CHỈ XEM)' : 'THẨM ĐỊNH & CHẤM ĐIỂM'}
                  </span>
                  <span className="text-xs font-bold text-slate-800 truncate">
                    {detail?.studentName} · MSSV: {detail?.studentCode}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 truncate mt-0.5">
                  {detail?.cycleName || 'Đợt xét tuyển KSTN'}
                </p>
              </div>
            </div>

            {/* Header Right Action Area */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-1.5 border border-slate-200">
                <span className="text-xs font-medium text-slate-600">Điểm tổng kết:</span>
                <span className="font-mono text-sm font-bold text-[#002b6b]">
                  {scoringDetails.totalScore.toFixed(2)}
                </span>
              </div>

              {!isReadOnly ? (
                <Button
                  onClick={handleSaveEvaluation}
                  disabled={updateAppStatusMutation.isPending}
                  className="bg-[#002b6b] hover:bg-[#1a428a] text-white font-semibold text-xs h-10 px-5 shadow-sm"
                >
                  <CheckCircle2 className="mr-1.5 size-4" />
                  {updateAppStatusMutation.isPending ? 'Đang lưu...' : 'Lưu đánh giá & Điểm'}
                </Button>
              ) : (
                <div className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-600 border border-slate-200">
                  <Lock className="size-3.5" /> Đã hoàn tất phê duyệt
                </div>
              )}

              <button
                type="button"
                onClick={() => setSelectedAppId(null)}
                className="grid size-9 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors ml-2"
                title="Đóng giao diện"
              >
                <X className="size-5" />
              </button>
            </div>
          </header>

          {/* Workspace Body */}
          {isPendingDetail ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="flex flex-col items-center gap-3">
                <Clock className="size-10 text-[#002b6b] animate-spin" />
                <span className="text-sm font-semibold text-slate-600">
                  Đang tải hồ sơ và minh chứng sinh viên...
                </span>
              </div>
            </div>
          ) : (
            <div className="flex-1 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_380px] overflow-hidden">
              {/* LEFT COLUMN: Criteria and Achievements (Collapsible) */}
              <div className="overflow-y-auto p-6 space-y-6 scrollbar-thin">
                <div className="flex items-center justify-between border-b pb-3">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                      <FileCheck2 className="size-5 text-[#002b6b]" />
                      Hệ thống tiêu chí & Minh chứng xét tuyển ({scoringDetails.items.length || 0})
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Xem chi tiết từng trường thông tin của thành tích, mở rộng/thu nhỏ và thẩm định tiêu chí.
                    </p>
                  </div>
                </div>

                {scoringDetails.items.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-400">
                    <FileText className="size-10 mx-auto mb-2 text-slate-300" />
                    <p className="text-sm font-medium">Không tìm thấy tiêu chí nào trong đợt xét tuyển này.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {scoringDetails.items.map(({ criterion, matchedAch, autoScore, activeScore, isAuto }: any) => {
                      const snap = matchedAch?.snapshot || {};
                      const currentStatus =
                        localReviewStatuses[matchedAch?.sourceAchievementId] ||
                        matchedAch?.reviewStatus ||
                        'PENDING';
                      const isSupplementRequested = currentStatus === 'NEEDS_SUPPLEMENT';
                      const isCollapsed = Boolean(collapsedCards[criterion.code]);

                      return (
                        <article
                          key={criterion.code}
                          className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden transition-all duration-200 hover:shadow-md"
                        >
                          {/* Card Header (Clickable for Expand / Collapse) */}
                          <div
                            onClick={() => toggleCardCollapse(criterion.code)}
                            className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-[#f8fafc] px-5 py-3.5 cursor-pointer hover:bg-slate-100/80 transition-colors"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="rounded-md bg-[#002b6b] px-2.5 py-1 font-mono text-xs font-bold text-white uppercase">
                                Tiêu chí: {criterion.code}
                              </span>
                              <span className="font-bold text-sm text-slate-900 truncate">
                                {criterion.name}
                              </span>
                              {criterion.isMandatory && (
                                <span className="rounded bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700 uppercase">
                                  Bắt buộc
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-3">
                              <span className="text-xs text-slate-500 font-semibold">
                                Điểm: <strong className="text-[#002b6b] font-mono">{activeScore.toFixed(2)}</strong> / {criterion.maxScore}đ
                              </span>

                              {matchedAch ? (
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${statusClassNames[matchedAch.reviewStatus] || 'bg-slate-100'
                                    }`}
                                >
                                  <span
                                    className={`size-1.5 rounded-full ${matchedAch.reviewStatus === 'APPROVED'
                                      ? 'bg-emerald-500'
                                      : matchedAch.reviewStatus === 'REJECTED'
                                        ? 'bg-rose-500'
                                        : 'bg-amber-500'
                                      }`}
                                  />
                                  {statusDisplayNames[matchedAch.reviewStatus] || matchedAch.reviewStatus}
                                </span>
                              ) : (
                                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500 italic">
                                  Chưa nộp minh chứng
                                </span>
                              )}

                              <button
                                type="button"
                                className="grid size-7 place-items-center rounded-lg text-slate-400 hover:bg-white hover:text-slate-700 transition-colors"
                                title={isCollapsed ? 'Mở rộng' : 'Thu nhỏ'}
                              >
                                {isCollapsed ? (
                                  <ChevronDown className="size-4" />
                                ) : (
                                  <ChevronUp className="size-4" />
                                )}
                              </button>
                            </div>
                          </div>

                          {/* Card Body (Collapsible) */}
                          {!isCollapsed && (
                            <div className="p-5 space-y-5 animate-in fade-in duration-150">
                              {matchedAch ? (
                                <div className="space-y-4">
                                  {/* List each individual field of the submitted achievement */}
                                  <div className="space-y-2">
                                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                                      Thông tin chi tiết minh chứng đã nộp
                                    </span>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-xl border border-slate-200/70 bg-slate-50/50 p-3.5 text-xs">
                                      <div>
                                        <span className="text-[11px] font-medium text-slate-500 block">
                                          Tên minh chứng / Thành tích:
                                        </span>
                                        <span className="font-semibold text-slate-800 block mt-0.5">
                                          {snap.title || '—'}
                                        </span>
                                      </div>

                                      {snap.issuer && (
                                        <div>
                                          <span className="text-[11px] font-medium text-slate-500 block">
                                            Đơn vị cấp / Tổ chức:
                                          </span>
                                          <span className="font-semibold text-slate-800 block mt-0.5">
                                            {snap.issuer}
                                          </span>
                                        </div>
                                      )}

                                      {snap.issuedDate && (
                                        <div>
                                          <span className="text-[11px] font-medium text-slate-500 block">
                                            Ngày cấp:
                                          </span>
                                          <span className="font-semibold text-slate-800 block mt-0.5">
                                            {snap.issuedDate.slice(0, 10)}
                                          </span>
                                        </div>
                                      )}

                                      {snap.level && (
                                        <div>
                                          <span className="text-[11px] font-medium text-slate-500 block">
                                            Cấp độ / Hạng:
                                          </span>
                                          <span className="font-semibold text-[#002b6b] block mt-0.5">
                                            {snap.level}
                                          </span>
                                        </div>
                                      )}

                                      {snap.numericValue !== undefined && snap.numericValue !== null && (
                                        <div>
                                          <span className="text-[11px] font-medium text-slate-500 block">
                                            Giá trị số (Điểm / Số lượng):
                                          </span>
                                          <span className="font-mono text-sm font-bold text-[#002b6b] block mt-0.5">
                                            {snap.numericValue}
                                          </span>
                                        </div>
                                      )}

                                      {snap.textValue && (
                                        <div>
                                          <span className="text-[11px] font-medium text-slate-500 block">
                                            Xếp loại / Giá trị chữ:
                                          </span>
                                          <span className="font-semibold text-slate-800 block mt-0.5">
                                            {snap.textValue}
                                          </span>
                                        </div>
                                      )}

                                      {/* Render all custom dynamic attributes field by field */}
                                      {snap.attributes &&
                                        Object.entries(snap.attributes).map(([attrKey, attrVal]) => (
                                          <div key={attrKey}>
                                            <span className="text-[11px] font-medium text-slate-500 block">
                                              {attrKey}:
                                            </span>
                                            <span className="font-semibold text-slate-800 block mt-0.5">
                                              {String(attrVal)}
                                            </span>
                                          </div>
                                        ))}
                                    </div>
                                  </div>

                                  {/* Attached Files with Preview & Download */}
                                  <div className="space-y-2">
                                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                                      Tệp tài liệu minh chứng đính kèm
                                    </span>

                                    {!snap.files || snap.files.length === 0 ? (
                                      <p className="text-xs text-slate-400 italic">
                                        Không có tệp minh chứng đính kèm.
                                      </p>
                                    ) : (
                                      <div className="grid gap-2 sm:grid-cols-2">
                                        {snap.files.map((file: any) => {
                                          const fileUrl = `/api/achievements/files/${file.fileId}`;

                                          return (
                                            <div
                                              key={file.fileId}
                                              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 text-xs transition-colors hover:bg-slate-100"
                                            >
                                              <div className="flex items-center gap-2 min-w-0">
                                                <FileText className="size-4 shrink-0 text-[#002b6b]" />
                                                <span className="font-medium text-slate-800 truncate" title={file.originalName}>
                                                  {file.originalName}
                                                </span>
                                              </div>

                                              <div className="flex items-center gap-1 shrink-0">
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    setPreviewFile({
                                                      fileId: file.fileId,
                                                      originalName: file.originalName,
                                                      url: fileUrl,
                                                    })
                                                  }
                                                  className="grid size-7 place-items-center rounded-lg bg-white border border-slate-200 text-[#002b6b] hover:bg-[#edf3ff] hover:border-[#b6ceff] transition-colors"
                                                  title="Xem trực tiếp tệp"
                                                >
                                                  <Eye className="size-3.5" />
                                                </button>

                                                <a
                                                  href={fileUrl}
                                                  download={file.originalName}
                                                  className="grid size-7 place-items-center rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                                                  title="Tải về"
                                                >
                                                  <Download className="size-3.5" />
                                                </a>
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>

                                  {/* Appraisal Section */}
                                  <div className="pt-3 border-t border-slate-100 space-y-3">
                                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                                      Thẩm định minh chứng
                                    </span>

                                    {!isReadOnly ? (
                                      <div className="flex flex-col gap-2">
                                        <div className="flex items-center gap-3">
                                          <select
                                            value={currentStatus}
                                            onChange={(e) => {
                                              const newStatus = e.target.value;
                                              setLocalReviewStatuses((prev) => ({
                                                ...prev,
                                                [matchedAch.sourceAchievementId]: newStatus,
                                              }));

                                              if (newStatus !== 'NEEDS_SUPPLEMENT') {
                                                reviewAchievementMutation.mutate({
                                                  appId: detail.id,
                                                  achId: matchedAch.sourceAchievementId,
                                                  status: newStatus,
                                                  comment: localComments[matchedAch.sourceAchievementId],
                                                });
                                              }
                                            }}
                                            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold outline-none focus:border-[#002b6b]"
                                          >
                                            <option value="PENDING">Chờ duyệt</option>
                                            <option value="APPROVED">Duyệt đạt</option>
                                            <option value="NEEDS_SUPPLEMENT">Yêu cầu bổ sung</option>
                                            <option value="REJECTED">Không đạt</option>
                                          </select>

                                          {!isSupplementRequested && (
                                            <span className="text-xs text-slate-500">
                                              {currentStatus === 'APPROVED' ? 'Minh chứng đã được xác nhận hợp lệ.' : ''}
                                            </span>
                                          )}
                                        </div>

                                        {isSupplementRequested && (
                                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1 animate-in fade-in duration-150">
                                            <input
                                              type="text"
                                              placeholder="Ghi chú lý do / yêu cầu bổ sung minh chứng cho sinh viên..."
                                              value={localComments[matchedAch.sourceAchievementId] ?? ''}
                                              onChange={(e) =>
                                                setLocalComments((prev) => ({
                                                  ...prev,
                                                  [matchedAch.sourceAchievementId]: e.target.value,
                                                }))
                                              }
                                              className="h-9 flex-1 rounded-lg border border-amber-300 bg-amber-50/40 px-3 text-xs outline-none focus:border-[#002b6b]"
                                            />

                                            <Button
                                              type="button"
                                              size="sm"
                                              onClick={() =>
                                                reviewAchievementMutation.mutate({
                                                  appId: detail.id,
                                                  achId: matchedAch.sourceAchievementId,
                                                  status: 'NEEDS_SUPPLEMENT',
                                                  comment: localComments[matchedAch.sourceAchievementId],
                                                })
                                              }
                                              disabled={reviewAchievementMutation.isPending}
                                              className="h-9 bg-amber-600 text-white hover:bg-amber-700 text-xs px-3 font-semibold shrink-0"
                                            >
                                              Lưu ghi chú bổ sung
                                            </Button>
                                          </div>
                                        )}
                                      </div>
                                    ) : (
                                      <div className="flex items-center gap-2 text-xs font-semibold">
                                        <span className="text-slate-500">Kết quả thẩm định:</span>
                                        <span
                                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${statusClassNames[matchedAch.reviewStatus] || 'bg-slate-100'
                                            }`}
                                        >
                                          {statusDisplayNames[matchedAch.reviewStatus] || matchedAch.reviewStatus}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-400">
                                  Sinh viên chưa nộp minh chứng cho tiêu chí này.
                                </div>
                              )}

                              {/* Criterion Scoring Controls */}
                              <div className="rounded-xl border border-slate-200 bg-gradient-to-r from-slate-50 to-[#edf3ff]/30 p-3.5 space-y-2">
                                <div className="flex items-center justify-between gap-3">
                                  <div className="flex items-center gap-2">
                                    <Calculator className="size-4 text-[#002b6b]" />
                                    <span className="text-xs font-bold text-slate-800">
                                      Chấm điểm tiêu chí {criterion.code}:
                                    </span>

                                    {!isReadOnly && (
                                      <label className="flex items-center gap-1.5 cursor-pointer text-xs font-semibold text-slate-600 ml-2">
                                        <input
                                          type="checkbox"
                                          checked={isAuto}
                                          onChange={(e) =>
                                            setAutoScoring((prev) => ({
                                              ...prev,
                                              [criterion.code]: e.target.checked,
                                            }))
                                          }
                                          className="size-4 rounded border-slate-300 text-[#002b6b] focus:ring-[#002b6b] cursor-pointer"
                                        />
                                        <span>Tự động tính điểm</span>
                                      </label>
                                    )}
                                  </div>

                                  {/* Score display / input */}
                                  <div className="flex items-center gap-1.5">
                                    {isAuto || isReadOnly ? (
                                      <div className="flex items-center gap-1.5 rounded-lg bg-[#edf3ff] px-3 py-1.5 text-xs font-bold text-[#002b6b] border border-[#b6ceff]/60">
                                        <Sparkles className="size-3.5 text-[#002b6b]" />
                                        <span className="font-mono text-sm">{activeScore.toFixed(2)}</span>
                                        <span className="text-[11px] text-slate-500 font-normal">/ {criterion.maxScore}đ</span>
                                      </div>
                                    ) : (
                                      <div className="flex items-center gap-1">
                                        <input
                                          type="number"
                                          step="0.05"
                                          min="0"
                                          max={criterion.maxScore}
                                          value={manualScores[criterion.code] ?? 0}
                                          onChange={(e) =>
                                            setManualScores((prev) => ({
                                              ...prev,
                                              [criterion.code]: Number(e.target.value),
                                            }))
                                          }
                                          className="h-8 w-20 rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs font-bold text-slate-900 outline-none focus:border-[#002b6b]"
                                        />
                                        <span className="text-xs text-slate-500 font-semibold">/ {criterion.maxScore}đ</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* RIGHT COLUMN: Application Summary */}
              <aside className="border-l border-slate-200 bg-white p-6 overflow-y-auto space-y-6 shadow-sm scrollbar-thin flex flex-col justify-between">
                <div className="space-y-6">
                  <div className="border-b pb-3">
                    <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <Award className="size-5 text-[#002b6b]" />
                      Tổng kết đánh giá hồ sơ
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Tổng hợp điểm các tiêu chí và phê duyệt hồ sơ.
                    </p>
                  </div>

                  {/* Big Total Score Card */}
                  <div className="rounded-2xl bg-gradient-to-br from-[#002b6b] to-[#1a428a] p-5 text-white shadow-md">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#d9e2ff] block">
                      TỔNG ĐIỂM XÉT TUYỂN
                    </span>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="font-mono text-3xl font-bold text-white">
                        {scoringDetails.totalScore.toFixed(2)}
                      </span>
                      <span className="text-sm font-medium text-[#d9e2ff]">điểm</span>
                    </div>
                  </div>

                  {/* Criteria Breakdown Summary */}
                  <div className="space-y-2 rounded-2xl border border-slate-100 bg-slate-50/60 p-4">
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                      Chi tiết điểm từng tiêu chí
                    </h4>
                    <div className="space-y-2">
                      {scoringDetails.items.map(({ criterion, activeScore }: any) => (
                        <div key={criterion.code} className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-1.5 min-w-0 pr-2">
                            <span className="font-mono font-bold text-[#002b6b]">{criterion.name}</span>
                          </div>
                          <div className="shrink-0 font-mono font-bold text-slate-900">
                            {activeScore.toFixed(2)} / {criterion.maxScore}đ
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Approval Decision */}
                  <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Quyết định phê duyệt hồ sơ
                    </h4>

                    {!isReadOnly ? (
                      <div className="space-y-3">
                        <label className="block">
                          <span className="text-[11px] font-semibold text-slate-500 mb-1 block">
                            Kết quả phê duyệt hồ sơ:
                          </span>
                          <select
                            value={appStatus}
                            onChange={(e) => setAppStatus(e.target.value)}
                            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold outline-none focus:border-[#002b6b]"
                          >
                            <option value="APPROVED">Duyệt đạt hồ sơ</option>
                            <option value="REJECTED">Không đạt</option>
                            <option value="NEEDS_SUPPLEMENT">Yêu cầu bổ sung hồ sơ</option>
                            <option value="UNDER_REVIEW">Đang thẩm định</option>
                            <option value="SUBMITTED">Đã nộp</option>
                          </select>
                        </label>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-500">Trạng thái:</span>
                          <span
                            className={`inline-flex rounded-full px-3 py-0.5 text-xs font-bold ${statusClassNames[detail?.status] || 'bg-slate-100'
                              }`}
                          >
                            {statusDisplayNames[detail?.status] || detail?.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 italic">
                          Hồ sơ này đã hoàn tất thẩm định và phê duyệt. Bạn đang ở chế độ xem thông tin.
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom Action Button */}
                {!isReadOnly && (
                  <div className="pt-4 border-t border-slate-100">
                    <Button
                      onClick={handleSaveEvaluation}
                      disabled={updateAppStatusMutation.isPending}
                      className="w-full h-11 bg-[#002b6b] hover:bg-[#1a428a] text-white font-bold text-sm shadow-md"
                    >
                      <CheckCircle2 className="mr-2 size-4" />
                      {updateAppStatusMutation.isPending ? 'Đang lưu kết quả...' : 'Lưu kết quả & Chấm điểm'}
                    </Button>
                  </div>
                )}
              </aside>
            </div>
          )}
        </div>
      )}

      {/* FILE PREVIEW LIGHTBOX / MODAL */}
      {previewFile && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setPreviewFile(null)}
        >
          <div
            className="relative flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 px-5 bg-slate-50">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="size-5 text-[#002b6b]" />
                <span className="text-sm font-bold text-slate-800 truncate">
                  {previewFile.originalName}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={previewFile.url}
                  download={previewFile.originalName}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  <Download className="size-3.5" /> Tải về
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewFile(null)}
                  className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition-colors"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-4 flex items-center justify-center bg-slate-900/5 min-h-[400px]">
              {/\.(png|jpe?g|webp|svg)$/i.test(previewFile.originalName) ? (
                <img
                  src={previewFile.url}
                  alt={previewFile.originalName}
                  className="max-h-[75vh] w-auto max-w-full rounded-lg object-contain shadow-md"
                />
              ) : /\.pdf$/i.test(previewFile.originalName) ? (
                <iframe
                  src={previewFile.url}
                  title={previewFile.originalName}
                  className="h-[75vh] w-full rounded-lg border-0 bg-white shadow-md"
                />
              ) : (
                <div className="text-center p-8">
                  <FileText className="size-16 mx-auto text-slate-400 mb-3" />
                  <p className="text-sm font-semibold text-slate-700">
                    Định dạng tệp này không hỗ trợ xem trước trực tiếp.
                  </p>
                  <a
                    href={previewFile.url}
                    download={previewFile.originalName}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#002b6b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1a428a]"
                  >
                    <Download className="size-4" /> Tải về để xem
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function formatDate(dateStr?: string | null) {
  if (!dateStr) return '--';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '--';
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function StudentApplicationsView() {
  const { user } = useRbac();
  const [selectedApp, setSelectedApp] = useState<any | null>(null);

  // File Preview Lightbox State
  const [previewFile, setPreviewFile] = useState<{
    fileId: string;
    originalName: string;
    url: string;
  } | null>(null);

  // Queries for student applications, cycles, achievements
  const { data: applications = [], isPending: isPendingApps } = useQuery({
    queryKey: ['student-applications'],
    queryFn: getMyApplications,
  });

  const { data: cycles = [] } = useQuery({
    queryKey: ['student-admission-cycles'],
    queryFn: getAdmissionCycles,
  });

  const { data: achievements = [] } = useQuery({
    ...myAchievementsQueryOptions(true),
  });

  const achievementsMap = useMemo(
    () => new Map(achievements.map((ach) => [ach.id, ach])),
    [achievements],
  );

  const approvedApps = applications.filter((a) => a.status === 'APPROVED');
  const underReviewApps = applications.filter((a) => a.status === 'UNDER_REVIEW' || a.status === 'SUBMITTED');
  const supplementApps = applications.filter((a) => a.status === 'NEEDS_SUPPLEMENT');

  // Selected application cycle criteria
  const matchingCycle = useMemo(() => {
    if (!selectedApp) return null;
    return cycles.find((c) => c.id === selectedApp.cycleId) || null;
  }, [selectedApp, cycles]);

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] lg:pb-8 lg:pl-[var(--sidebar-width)] transition-[padding-left] duration-200">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8 space-y-6">
        {/* Page Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-[#edf3ff] px-3 py-1 text-xs font-semibold text-[#002b6b] mb-1">
              <Sparkles className="size-3.5" />
              <span>Hồ sơ xét tuyển của tôi</span>
            </div>
            <h1 className="font-[family-name:var(--font-hanken)] text-2xl sm:text-3xl font-bold tracking-tight text-[#002b6b]">
              Hồ sơ xét tuyển KSTN
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Theo dõi chi tiết các hồ sơ đăng ký chương trình Kỹ sư Tài năng, tiến độ thẩm định minh chứng và điểm số đánh giá từ Hội đồng.
            </p>
          </div>

          <Link href="/dashboard/cycles">
            <Button className="bg-[#002b6b] hover:bg-[#1a428a] text-white font-semibold text-xs h-10 px-5 shadow-xs">
              <FileCheck2 className="mr-1.5 size-4" /> Nộp hồ sơ xét tuyển mới
            </Button>
          </Link>
        </div>

        {/* Stats Summary Cards */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
              Tổng số hồ sơ
            </span>
            <span className="text-2xl font-bold font-[family-name:var(--font-hanken)] text-[#002b6b] mt-1 block">
              {applications.length}
            </span>
          </div>

          <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 shadow-xs">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-blue-700 block">
              Đang thẩm định
            </span>
            <span className="text-2xl font-bold font-[family-name:var(--font-hanken)] text-blue-700 mt-1 block">
              {underReviewApps.length}
            </span>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-xs">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 block">
              Đã duyệt đạt
            </span>
            <span className="text-2xl font-bold font-[family-name:var(--font-hanken)] text-emerald-700 mt-1 block">
              {approvedApps.length}
            </span>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 shadow-xs">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 block">
              Cần bổ sung minh chứng
            </span>
            <span className="text-2xl font-bold font-[family-name:var(--font-hanken)] text-amber-700 mt-1 block">
              {supplementApps.length}
            </span>
          </div>
        </section>

        {/* Applications List Table */}
        <section className="overflow-hidden rounded-2xl border border-[#c4c6d2]/40 bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
          {isPendingApps ? (
            <TableSkeleton label="Đang tải danh sách hồ sơ" rows={4} />
          ) : applications.length === 0 ? (
            <div className="p-12 text-center">
              <FileText className="mx-auto size-12 text-slate-400 mb-3" />
              <h3 className="text-base font-bold text-slate-800">Bạn chưa có hồ sơ xét tuyển nào</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Hiện tại bạn chưa nộp hồ sơ đăng ký xét tuyển lớp Kỹ sư Tài năng. Hãy truy cập trang Đợt xét tuyển để bắt đầu nộp hồ sơ.
              </p>
              <div className="mt-5">
                <Link href="/dashboard/cycles">
                  <Button className="bg-[#002b6b] hover:bg-[#1a428a] text-white font-semibold text-xs h-10 px-5">
                    Xem các đợt xét tuyển đang mở
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] border-collapse text-left">
                <thead className="bg-[#f7f9fc] text-[11px] font-bold tracking-[0.05em] text-[#434651] uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3.5 text-center w-12">STT</th>
                    <th className="px-4 py-3.5 min-w-[240px]">Đợt xét tuyển & Chương trình</th>
                    <th className="px-4 py-3.5 w-44">Hình thức & Ngày nộp</th>
                    <th className="px-4 py-3.5 text-center w-32">Điểm đánh giá</th>
                    <th className="px-4 py-3.5 text-center w-36">Trạng thái hồ sơ</th>
                    <th className="px-4 py-3.5 text-center w-40">Hành động</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#c4c6d2]/20 text-xs">
                  {applications.map((app, idx) => {
                    const cycleInfo = cycles.find((c) => c.id === app.cycleId);
                    const cycleTitle =
                      app.cycleName && app.cycleName !== 'Đợt xét tuyển KSTN'
                        ? app.cycleName
                        : cycleInfo?.name || app.cycleName || 'Đợt xét tuyển KSTN';
                    const progTitle =
                      app.programName && app.programName !== 'Chương trình KSTN'
                        ? app.programName
                        : cycleInfo?.programName || app.programName || 'Chương trình Kỹ sư Tài năng';
                    const facultyTitle = app.facultyName || cycleInfo?.facultyName || '';

                    const st = statusDisplayNames[app.status] || app.status;
                    const stClass = statusClassNames[app.status] || 'bg-slate-100 text-slate-700';

                    const hasScore =
                      app.totalScore !== undefined &&
                      app.totalScore !== null &&
                      !isNaN(Number(app.totalScore));

                    return (
                      <tr key={app.id || app.cycleId || idx} className="hover:bg-slate-50 transition-colors">
                        <td className="px-4 py-3.5 text-center text-slate-500">{idx + 1}</td>
                        <td className="px-4 py-3.5">
                          <div className="font-bold text-slate-900 text-sm">
                            {cycleTitle}
                          </div>
                          <span className="text-[11px] text-[#002b6b] font-medium block mt-0.5">
                            {progTitle} {facultyTitle ? `• ${facultyTitle}` : ''}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="font-medium text-slate-700 block">
                            {app.submissionMethod === 'PAPER' ? 'Nộp hồ sơ giấy' : 'Nộp trực tuyến'}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {app.submittedAt ? formatDate(app.submittedAt) : 'Bản nháp (chưa nộp)'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          {hasScore ? (
                            <span className="inline-block rounded-lg bg-[#edf3ff] px-2.5 py-1 font-mono text-xs font-bold text-[#002b6b] border border-[#c6d7fe]">
                              {Number(app.totalScore).toFixed(2)}
                            </span>
                          ) : (
                            <span className="text-slate-400 font-mono">--</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${stClass}`}>
                            {st}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedApp(app)}
                            className="h-8 text-xs font-semibold px-3 border-[#002b6b]/30 text-[#002b6b] hover:bg-[#002b6b] hover:text-white shadow-2xs"
                          >
                            <Eye className="mr-1.5 size-3.5" /> Xem chi tiết hồ sơ
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* STUDENT APPLICATION DETAIL MODAL */}
      {selectedApp && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
        >
          <div className="relative flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#f7f9fc] px-6 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusClassNames[selectedApp.status] || 'bg-slate-100'
                      }`}
                  >
                    {statusDisplayNames[selectedApp.status] || selectedApp.status}
                  </span>
                  <span className="font-mono text-xs text-slate-500">
                    Mã hồ sơ: #{selectedApp.id ? selectedApp.id.slice(-6).toUpperCase() : 'N/A'}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-[#002b6b] mt-1">
                  {selectedApp.cycleName || matchingCycle?.name || 'Chi tiết Hồ sơ xét tuyển'}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedApp.programName || matchingCycle?.programName || 'Chương trình KSTN'}
                  {selectedApp.facultyName ? ` • ${selectedApp.facultyName}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 rounded-xl bg-[#edf3ff] px-3.5 py-1.5 border border-[#c6d7fe]">
                  <span className="text-xs font-semibold text-slate-600">Điểm tổng kết:</span>
                  <span className="font-mono text-base font-bold text-[#002b6b]">
                    {selectedApp.totalScore !== undefined && selectedApp.totalScore !== null
                      ? Number(selectedApp.totalScore).toFixed(2)
                      : '--'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedApp(null)}
                  className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>

            {/* Modal Content Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Application Form Info Snapshot */}
              {selectedApp.applicationForm && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Thông tin đăng ký xét tuyển
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-slate-500 block">Điểm TB tích lũy (GPA):</span>
                      <span className="font-bold text-slate-900">
                        {String(selectedApp.applicationForm?.academicResult || '--')}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Điểm rèn luyện:</span>
                      <span className="font-bold text-slate-900">
                        {String(selectedApp.applicationForm?.conductResult || '--')}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Lớp sinh hoạt:</span>
                      <span className="font-bold text-slate-900">
                        {String(selectedApp.applicationForm?.className || '--')}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Chứng chỉ ngoại ngữ:</span>
                      <span className="font-bold text-slate-900">
                        {String(selectedApp.applicationForm?.languageCertificate || 'Chưa khai báo')}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Criteria & Attached Evidences */}
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <FileCheck2 className="size-4 text-[#002b6b]" />
                  Tiêu chí đánh giá & Minh chứng đã nộp
                </h3>

                {selectedApp.selections?.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-slate-400 text-xs">
                    Chưa có tiêu chí hoặc minh chứng nào được đính kèm vào hồ sơ này.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {selectedApp.selections?.map((sel: any, index: number) => {
                      const criterion = matchingCycle?.criteria?.find(
                        (c) => c.code === sel.criterionCode,
                      );
                      const breakdown = selectedApp.scoreBreakdown?.find(
                        (b: any) => b.criterionCode === sel.criterionCode,
                      );
                      const attachedAchs = sel.achievementIds
                        ?.map((id: string) => achievementsMap.get(id))
                        .filter(Boolean);

                      const critScore =
                        breakdown?.score ??
                        sel.score ??
                        (selectedApp.totalScore !== undefined && selectedApp.totalScore !== null
                          ? selectedApp.totalScore
                          : undefined);
                      const maxScore = (breakdown?.maxScore as number | undefined) ?? 100;

                      return (
                        <div
                          key={sel.criterionCode || index}
                          className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2">
                            <div>
                              <span className="font-mono text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                                {sel.criterionCode}
                              </span>
                              <h4 className="font-bold text-slate-900 text-sm">
                                {criterion?.name || sel.criterionCode}
                              </h4>
                              {criterion?.condition && (
                                <p className="text-xs text-slate-500 mt-0.5">
                                  {criterion.condition}
                                </p>
                              )}
                            </div>

                            {critScore !== undefined && (
                              <div className="flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 border border-emerald-200">
                                <span>Điểm được duyệt:</span>
                                <span className="font-bold text-[#002b6b]">
                                  {Number(critScore).toFixed(2)}
                                </span>
                                <span className="text-slate-400">/ {maxScore}</span>
                              </div>
                            )}
                          </div>

                          {/* Attached Achievements */}
                          <div className="space-y-2">
                            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                              Minh chứng đính kèm ({attachedAchs?.length || 0}):
                            </span>

                            {(!attachedAchs || attachedAchs.length === 0) ? (
                              <p className="text-xs text-slate-400 italic">
                                Không có minh chứng nào được chọn cho tiêu chí này.
                              </p>
                            ) : (
                              attachedAchs.map((ach: any) => {
                                const linkItem = sel.items?.find(
                                  (i: any) => i.sourceAchievementId === ach.id,
                                );
                                const achStatus = linkItem?.reviewStatus || ach.status;
                                const achComment = linkItem?.reviewerComment || ach.reviewerComment;
                                const achScore = linkItem?.score ?? critScore;

                                return (
                                  <div
                                    key={ach.id}
                                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg bg-slate-50 p-3 border border-slate-200/60"
                                  >
                                    <div>
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <span className="font-bold text-slate-900 text-xs">
                                          {ach.title}
                                        </span>
                                        <span
                                          className={`rounded-full px-2 py-0.2 text-[10px] font-bold ${statusClassNames[achStatus] || 'bg-slate-100'
                                            }`}
                                        >
                                          {statusDisplayNames[achStatus] || achStatus}
                                        </span>
                                        {achScore !== undefined && (
                                          <span className="rounded-full bg-[#edf3ff] px-2 py-0.2 text-[10px] font-bold text-[#002b6b] border border-[#c6d7fe]">
                                            +{Number(achScore).toFixed(2)} điểm
                                          </span>
                                        )}
                                      </div>
                                      <p className="text-[11px] text-slate-500 mt-0.5">
                                        {ach.issuer ? `Cấp bởi: ${ach.issuer}` : ''}
                                        {ach.issuedDate ? ` • Ngày cấp: ${formatDate(ach.issuedDate)}` : ''}
                                      </p>
                                      {achComment && (
                                        <div className="mt-1.5 rounded-md bg-amber-50 p-2 text-[11px] text-amber-800 border border-amber-200">
                                          <strong>Nhận xét từ hội đồng:</strong> {achComment}
                                        </div>
                                      )}
                                    </div>

                                    {/* Evidence Files */}
                                    {ach.evidence?.length > 0 && (
                                      <div className="flex flex-wrap gap-1.5">
                                        {ach.evidence.map((ev: any) => (
                                          <Button
                                            key={ev.fileId}
                                            size="sm"
                                            variant="outline"
                                            onClick={() =>
                                              setPreviewFile({
                                                fileId: ev.fileId,
                                                originalName: ev.originalName,
                                                url: ev.url,
                                              })
                                            }
                                            className="h-7 text-[11px] font-semibold px-2 border-slate-300"
                                          >
                                            <Eye className="mr-1 size-3" /> {ev.originalName}
                                          </Button>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t border-slate-200 bg-[#f7f9fc] px-6 py-3.5">
              <span className="text-xs text-slate-500">
                Ngày nộp: {selectedApp.submittedAt ? formatDate(selectedApp.submittedAt) : 'Chưa nộp'}
              </span>

              <div className="flex items-center gap-2">
                {selectedApp.status === 'NEEDS_SUPPLEMENT' && (
                  <Link href="/dashboard/cycles">
                    <Button className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold h-9 px-4">
                      Bổ sung minh chứng ngay
                    </Button>
                  </Link>
                )}
                <Button
                  variant="outline"
                  onClick={() => setSelectedApp(null)}
                  className="h-9 px-4 text-xs font-semibold"
                >
                  Đóng
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* File Preview Lightbox Modal */}
      {previewFile && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="relative flex max-h-[92vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
              <div className="flex items-center gap-2 truncate">
                <FileText className="size-4 text-[#002b6b] shrink-0" />
                <span className="text-xs font-bold text-slate-800 truncate">
                  {previewFile.originalName}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewFile.url}
                  download={previewFile.originalName}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="size-3.5" /> Tải về
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewFile(null)}
                  className="grid size-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-auto p-4 bg-slate-100/50">
              {/\.(png|jpe?g|webp|svg)$/i.test(previewFile.originalName) ? (
                <img
                  src={previewFile.url}
                  alt={previewFile.originalName}
                  className="max-h-[75vh] w-auto max-w-full rounded-lg object-contain shadow-md"
                />
              ) : /\.pdf$/i.test(previewFile.originalName) ? (
                <iframe
                  src={previewFile.url}
                  title={previewFile.originalName}
                  className="h-[75vh] w-full rounded-lg border-0 bg-white shadow-md"
                />
              ) : (
                <div className="text-center p-8">
                  <FileText className="size-16 mx-auto text-slate-400 mb-3" />
                  <p className="text-sm font-semibold text-slate-700">
                    Định dạng tệp này không hỗ trợ xem trước trực tiếp.
                  </p>
                  <a
                    href={previewFile.url}
                    download={previewFile.originalName}
                    className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#002b6b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1a428a]"
                  >
                    <Download className="size-4" /> Tải về để xem
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export function ApplicationsView() {
  const { user } = useRbac();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;

  return (
    <DashboardSession>
      {() => (isStudent ? <StudentApplicationsView /> : <ApplicationsContent />)}
    </DashboardSession>
  );
}
