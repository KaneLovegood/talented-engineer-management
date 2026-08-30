'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Calculator,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileCheck2,
  FileText,
  HelpCircle,
  Maximize2,
  Search,
  SlidersHorizontal,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { AccessDeniedView } from '@/components/layout/access-denied';
import { DashboardSession } from '@/features/auth/components/dashboard-session';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import {
  getReviewerApplicationDetails,
  getReviewerApplications,
  reviewApplicationAchievement,
  updateReviewerApplicationStatus,
} from '@/features/achievements/api/achievements.api';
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

const resultDisplayNames: Record<string, string> = {
  PENDING: 'Chờ duyệt',
  ADMITTED: 'Nhập học KSTN',
  NOT_ADMITTED: 'Không trúng tuyển',
  PROMOTED: 'Lên lớp KSTN',
  RETAINED: 'Lưu ban KSTN',
};

function ApplicationsContent() {
  const queryClient = useQueryClient();
  const { user } = useRbac();
  const canApprove =
    user?.roleCodes.includes('SYSTEM_ADMINISTRATOR') ||
    user?.roleCodes.includes('MAJOR_HEAD') ||
    user?.roleCodes.includes('KSTN_PROGRAM_COORDINATOR');

  const [cycleFilter, setCycleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);

  // File Preview Lightbox State
  const [previewFile, setPreviewFile] = useState<{
    fileId: string;
    originalName: string;
    url: string;
  } | null>(null);

  // Load all applications
  const { data: apps = [], isPending } = useQuery({
    queryKey: ['reviewer', 'applications', cycleFilter, statusFilter],
    queryFn: () =>
      getReviewerApplications(
        cycleFilter === 'ALL' ? undefined : cycleFilter,
        statusFilter === 'ALL' ? undefined : statusFilter,
      ),
  });

  // Load detail of selected application
  const { data: detail = null, isPending: isPendingDetail } = useQuery({
    queryKey: ['reviewer', 'application-detail', selectedAppId],
    queryFn: () => getReviewerApplicationDetails(selectedAppId!),
    enabled: Boolean(selectedAppId),
  });

  // Local state for Evaluation Form
  const [localComments, setLocalComments] = useState<Record<string, string>>({});
  const [appStatus, setAppStatus] = useState('SUBMITTED');
  const [appResult, setAppResult] = useState('PENDING');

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
      result,
      score,
      scoreBreakdown,
    }: {
      appId: string;
      status: string;
      result?: string;
      score?: number;
      scoreBreakdown?: any[];
    }) => updateReviewerApplicationStatus(appId, status, result, score, scoreBreakdown),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'application-detail', selectedAppId],
      });
      void queryClient.invalidateQueries({ queryKey: ['reviewer', 'applications'] });
      notification.success('Đã lưu kết quả đánh giá và chấm điểm thành công!');
    },
  });

  // Sync state when detail loads
  useEffect(() => {
    if (detail) {
      setAppStatus(detail.status || 'SUBMITTED');
      setAppResult(detail.result || 'PENDING');

      const comments: Record<string, string> = {};
      detail.achievements?.forEach((ach: any) => {
        comments[ach.sourceAchievementId] = ach.reviewerComment ?? '';
      });
      setLocalComments(comments);

      // Initialize auto scoring states (default: all checked true)
      const autoMap: Record<string, boolean> = {};
      const scoreMap: Record<string, number> = {};

      detail.criteria?.forEach((crit: any) => {
        autoMap[crit.code] = true;
        // Check if existing score breakdown has this criterion
        const existing = detail.scoreBreakdown?.find((b: any) => b.criterionCode === crit.code);
        scoreMap[crit.code] = existing ? Number(existing.score) : 0;
      });

      setAutoScoring(autoMap);
      setManualScores(scoreMap);
    }
  }, [detail]);

  // Calculate dynamic scores per criterion
  const scoringDetails = useMemo(() => {
    if (!detail || !detail.criteria) return { items: [], totalScore: 0 };

    let totalScoreSum = 0;
    let totalWeightSum = 0;

    const items = detail.criteria.map((crit: any) => {
      // Find submitted achievement(s) matching this criterion code
      const matchedAch = detail.achievements?.find((a: any) => a.criterionCode === crit.code);
      const isAuto = autoScoring[crit.code] !== false; // Default true

      let computedAutoScore = 0;
      if (matchedAch) {
        const snap = matchedAch.snapshot || {};
        const numVal = Number(snap.numericValue);

        // 1. GPA Calculation
        if (crit.gpaConfig && !isNaN(numVal) && numVal > 0) {
          const cfg = crit.gpaConfig;
          if (numVal < (cfg.minimumGpa ?? 2.5)) {
            computedAutoScore = 0;
          } else {
            const inc = cfg.gpaIncrement || 0.1;
            const steps = Math.max(0, Math.floor((numVal - cfg.minimumGpa) / inc));
            computedAutoScore = Math.min(
              crit.maxScore,
              (cfg.baseScore ?? 5) + steps * (cfg.pointsPerIncrement ?? 0.5),
            );
          }
        }
        // 2. Credit Calculation
        else if (crit.creditConfig && !isNaN(numVal) && numVal > 0) {
          const cfg = crit.creditConfig;
          computedAutoScore =
            numVal >= (cfg.minimumPassedCredits ?? 30)
              ? cfg.baseBonusScore ?? crit.maxScore
              : 0;
        }
        // 3. General numeric scale
        else if (!isNaN(numVal) && numVal > 0) {
          computedAutoScore = Math.min(crit.maxScore, numVal);
        }
        // 4. Approved achievement without numeric scale
        else if (matchedAch.reviewStatus === 'APPROVED') {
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
    if (!detail) return;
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
      result: appResult,
      score: scoringDetails.totalScore,
      scoreBreakdown,
    });
  };

  // Quick stats
  const metrics = useMemo(() => {
    const total = apps.length;
    const approved = apps.filter((a) => a.status === 'APPROVED').length;
    const reviewing = apps.filter((a) => a.status === 'UNDER_REVIEW').length;
    const supplement = apps.filter((a) => a.status === 'NEEDS_SUPPLEMENT').length;
    const submitted = apps.filter((a) => a.status === 'SUBMITTED').length;

    return {
      total,
      approvedPercent: total ? Math.round((approved * 100) / total) : 0,
      reviewingPercent: total ? Math.round((reviewing * 100) / total) : 0,
      supplementPercent: total ? Math.round((supplement * 100) / total) : 0,
      submittedPercent: total ? Math.round((submitted * 100) / total) : 0,
      approved,
      reviewing,
      supplement,
      submitted,
    };
  }, [apps]);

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
            className="grid gap-3 rounded-2xl border border-[#c4c6d2]/40 bg-white p-4 shadow-[0_4px_20px_rgba(0,0,0,0.05)] sm:grid-cols-2 md:grid-cols-3 xl:items-end"
          >
            <label className="block min-w-0">
              <span className="mb-1 block text-[11px] font-semibold tracking-[0.04em] text-[#434651] uppercase">
                TRẠNG THÁI HỒ SƠ
              </span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-10 w-full appearance-none rounded-xl border border-[#c4c6d2]/60 bg-[#f7f9fc] px-3 text-xs outline-none focus:border-[#002b6b]"
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="SUBMITTED">Đã nộp</option>
                <option value="UNDER_REVIEW">Đang thẩm định</option>
                <option value="NEEDS_SUPPLEMENT">Cần bổ sung</option>
                <option value="APPROVED">Đã duyệt đạt</option>
                <option value="REJECTED">Không đạt</option>
              </select>
            </label>
          </section>

          {/* Data Table & Progress Sidebar */}
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(260px,1fr)]">
            <section
              aria-label="Bảng hồ sơ"
              className="overflow-hidden rounded-2xl border border-[#c4c6d2]/40 bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)]"
            >
              {isPending ? (
                <TableSkeleton label="Đang tải danh sách hồ sơ" rows={5} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px] border-collapse text-left">
                    <thead className="bg-[#f7f9fc] text-[11px] font-bold tracking-[0.05em] text-[#434651] uppercase">
                      <tr>
                        <th className="px-4 py-3.5">STT</th>
                        <th className="px-4 py-3.5">MSSV</th>
                        <th className="px-4 py-3.5">Họ tên</th>
                        <th className="px-4 py-3.5 text-center">Điểm đánh giá</th>
                        <th className="px-4 py-3.5 text-center">Trạng thái</th>
                        <th className="px-4 py-3.5 text-center">Kết quả</th>
                        <th className="px-4 py-3.5 text-center">Hành động</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#c4c6d2]/20 text-xs">
                      {apps.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                            Không có hồ sơ nào phù hợp với bộ lọc.
                          </td>
                        </tr>
                      ) : (
                        apps.map((app: any, idx: number) => (
                          <tr key={app.id} className="hover:bg-slate-50 transition-colors">
                            <td className="px-4 py-3.5 text-slate-500">{idx + 1}</td>
                            <td className="px-4 py-3.5 font-mono font-bold text-slate-800">
                              {app.studentCode || 'N/A'}
                            </td>
                            <td className="px-4 py-3.5 font-semibold text-[#002b6b]">
                              {app.studentName}
                            </td>
                            <td className="px-4 py-3.5 text-center font-bold text-slate-900">
                              <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs">
                                {app.totalScore !== undefined ? Number(app.totalScore).toFixed(2) : '0.00'}
                              </span>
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
                            <td className="px-4 py-3.5 text-center font-semibold">
                              {app.result === 'ADMITTED' ? (
                                <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                                  Nhập học KSTN
                                </span>
                              ) : app.result === 'NOT_ADMITTED' ? (
                                <span className="inline-flex rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-800">
                                  Không trúng tuyển
                                </span>
                              ) : app.result === 'PROMOTED' ? (
                                <span className="inline-flex rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-bold text-blue-800">
                                  Lên lớp KSTN
                                </span>
                              ) : (
                                <span className="text-slate-400 text-xs">
                                  {resultDisplayNames[app.result] || app.result || 'Chờ duyệt'}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setSelectedAppId(app.id)}
                                className="h-8 border-[#002b6b]/30 text-[#002b6b] hover:bg-[#002b6b] hover:text-white text-xs font-semibold px-3 shadow-2xs"
                              >
                                <Eye className="mr-1.5 size-3.5" /> Xem & Chấm điểm
                              </Button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Quick Metrics Sidebar */}
            <aside className="space-y-4 rounded-2xl border border-[#c4c6d2]/40 bg-white p-5 shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
              <h2 className="text-sm font-bold text-slate-800">Tiến độ xét duyệt</h2>

              <div className="space-y-3 pt-2">
                <div>
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span className="text-[#0b6b3e]">Đã duyệt đạt</span>
                    <span>{metrics.approvedPercent}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-[#0b6b3e] rounded-full transition-all"
                      style={{ width: `${metrics.approvedPercent}%` }}
                    />
                  </div>
                  <span className="text-[11px] text-slate-400">{metrics.approved} hồ sơ</span>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span className="text-[#002b6b]">Đang thẩm định</span>
                    <span>{metrics.reviewingPercent}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-[#002b6b] rounded-full transition-all"
                      style={{ width: `${metrics.reviewingPercent}%` }}
                    />
                  </div>
                  <span className="text-[11px] text-slate-400">{metrics.reviewing} hồ sơ</span>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span className="text-[#ba1a1a]">Cần bổ sung</span>
                    <span>{metrics.supplementPercent}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-[#ba1a1a] rounded-full transition-all"
                      style={{ width: `${metrics.supplementPercent}%` }}
                    />
                  </div>
                  <span className="text-[11px] text-slate-400">{metrics.supplement} hồ sơ</span>
                </div>
              </div>

              <div className="rounded-xl bg-[#edf3ff] p-4 text-center border border-[#b6ceff]/40 mt-4">
                <span className="text-2xl font-bold text-[#002b6b] block">{metrics.total}</span>
                <span className="text-xs text-[#395ca5] font-semibold">Tổng số hồ sơ ứng tuyển</span>
              </div>
            </aside>
          </div>
        </section>
      </div>

      {/* FULL-SCREEN EVALUATION & SCORING WORKSPACE */}
      {selectedAppId && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[#f8fafc] text-slate-900 select-none animate-in fade-in duration-150">
          {/* Top Navigation Bar */}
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
                  <span className="rounded bg-[#edf3ff] px-2 py-0.5 text-[10px] font-bold text-[#002b6b] uppercase tracking-wider">
                    THẨM ĐỊNH & CHẤM ĐIỂM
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
              <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-1.5 border border-slate-200">
                <span className="text-xs font-semibold text-slate-500">Điểm tổng kết:</span>
                <span className="font-mono text-base font-bold text-[#002b6b]">
                  {scoringDetails.totalScore.toFixed(2)}
                </span>
                <span className="text-xs text-slate-400">/ 10</span>
              </div>

              {canApprove && (
                <Button
                  onClick={handleSaveEvaluation}
                  disabled={updateAppStatusMutation.isPending}
                  className="bg-[#002b6b] hover:bg-[#1a428a] text-white font-semibold text-xs h-10 px-5 shadow-sm"
                >
                  <CheckCircle2 className="mr-1.5 size-4" />
                  {updateAppStatusMutation.isPending ? 'Đang lưu...' : 'Lưu đánh giá & Điểm'}
                </Button>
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

          {/* Workspace Body - 2 Columns Layout */}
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
            <div className="flex-1 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_440px] overflow-hidden">
              {/* LEFT COLUMN: Student Profile & Achievements Details */}
              <div className="overflow-y-auto p-6 space-y-6 scrollbar-thin">
                {/* Section Header */}
                <div className="flex items-center justify-between border-b pb-3">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                      <FileCheck2 className="size-5 text-[#002b6b]" />
                      Danh sách minh chứng thành tích đã nộp ({detail?.achievements?.length || 0})
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Kiểm tra toàn bộ thuộc tính dữ liệu, xem trực tiếp tài liệu đính kèm và thẩm định từng minh chứng.
                    </p>
                  </div>
                </div>

                {/* Achievements List */}
                {detail?.achievements?.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-400">
                    <FileText className="size-10 mx-auto mb-2 text-slate-300" />
                    <p className="text-sm font-medium">Hồ sơ này không đính kèm thành tích nào.</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {detail?.achievements?.map((ach: any, achIdx: number) => {
                      const snap = ach.snapshot || {};
                      const matchedCrit = detail.criteria?.find((c: any) => c.code === ach.criterionCode);

                      return (
                        <article
                          key={ach.id || achIdx}
                          className="rounded-2xl border border-slate-200/90 bg-white shadow-xs overflow-hidden transition-all duration-200 hover:shadow-md"
                        >
                          {/* Card Header */}
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-[#f8fafc] px-5 py-3.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="rounded-md bg-[#002b6b] px-2 py-0.5 font-mono text-[11px] font-bold text-white uppercase">
                                Tiêu chí: {ach.criterionCode}
                              </span>
                              <span className="rounded-md bg-slate-200/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                                {ach.achievementTypeName || 'Loại thành tích'}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-bold ${
                                  statusClassNames[ach.reviewStatus] || 'bg-slate-100'
                                }`}
                              >
                                <span
                                  className={`size-1.5 rounded-full ${
                                    ach.reviewStatus === 'APPROVED'
                                      ? 'bg-emerald-500'
                                      : ach.reviewStatus === 'REJECTED'
                                      ? 'bg-rose-500'
                                      : 'bg-blue-500'
                                  }`}
                                />
                                {statusDisplayNames[ach.reviewStatus] || ach.reviewStatus}
                              </span>
                            </div>
                          </div>

                          {/* Card Body */}
                          <div className="p-5 space-y-5">
                            {/* Title & Core Metadata */}
                            <div>
                              <h3 className="text-base font-bold text-slate-900">{snap.title}</h3>
                              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                                <span>
                                  Đơn vị ban hành:{' '}
                                  <strong className="text-slate-800">{snap.issuer || 'N/A'}</strong>
                                </span>
                                <span>•</span>
                                <span>
                                  Ngày cấp:{' '}
                                  <strong className="text-slate-800">
                                    {snap.issuedDate ? snap.issuedDate.slice(0, 10) : 'N/A'}
                                  </strong>
                                </span>
                                {snap.level && (
                                  <>
                                    <span>•</span>
                                    <span>
                                      Cấp độ / Hạng:{' '}
                                      <strong className="text-[#002b6b] font-semibold">{snap.level}</strong>
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>

                            {/* Prominent Values (GPA / Score / Text) */}
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-xl bg-slate-50/80 p-3.5 border border-slate-100 text-xs">
                              <div>
                                <span className="block text-[11px] font-medium text-slate-500">
                                  Giá trị số (Điểm / Số lượng):
                                </span>
                                <span className="font-mono text-sm font-bold text-[#002b6b]">
                                  {snap.numericValue !== undefined && snap.numericValue !== null
                                    ? snap.numericValue
                                    : '—'}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[11px] font-medium text-slate-500">
                                  Xếp loại / Giá trị chữ:
                                </span>
                                <span className="font-semibold text-slate-800">
                                  {snap.textValue || '—'}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[11px] font-medium text-slate-500">
                                  Áp dụng theo tiêu chí:
                                </span>
                                <span className="font-medium text-slate-800 truncate block">
                                  {matchedCrit?.name || ach.criterionCode}
                                </span>
                              </div>
                            </div>

                            {/* Dynamic Attributes Grid */}
                            {snap.attributes && Object.keys(snap.attributes).length > 0 && (
                              <div className="space-y-2">
                                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                                  Thuộc tính chi tiết của thành tích
                                </span>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 rounded-xl border border-slate-200/60 bg-white p-3 text-xs">
                                  {Object.entries(snap.attributes).map(([key, val]) => (
                                    <div key={key} className="min-w-0">
                                      <span className="text-[11px] font-medium text-slate-500 block truncate">
                                        {key}:
                                      </span>
                                      <span className="font-semibold text-slate-800 block truncate">
                                        {String(val)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Attached Files with Preview (Eye) & Download Buttons */}
                            <div className="space-y-2">
                              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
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
                                    const isImg = /\.(png|jpe?g|webp|svg)$/i.test(file.originalName);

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
                                          {/* Direct View (Eye icon) */}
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

                                          {/* Download Button */}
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

                            {/* Appraisal & Comment Section */}
                            {canApprove && (
                              <div className="pt-3 border-t border-slate-100 space-y-3">
                                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                                  Thẩm định minh chứng này
                                </span>

                                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                                  <select
                                    value={ach.reviewStatus}
                                    onChange={(e) => {
                                      reviewAchievementMutation.mutate({
                                        appId: detail.id,
                                        achId: ach.sourceAchievementId,
                                        status: e.target.value,
                                        comment: localComments[ach.sourceAchievementId],
                                      });
                                    }}
                                    className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold outline-none focus:border-[#002b6b]"
                                  >
                                    <option value="PENDING">Chờ duyệt</option>
                                    <option value="APPROVED">Duyệt đạt</option>
                                    <option value="NEEDS_SUPPLEMENT">Yêu cầu bổ sung</option>
                                    <option value="REJECTED">Không đạt</option>
                                  </select>

                                  <input
                                    type="text"
                                    placeholder="Ghi chú nhận xét của thẩm định viên..."
                                    value={localComments[ach.sourceAchievementId] ?? ''}
                                    onChange={(e) =>
                                      setLocalComments((prev) => ({
                                        ...prev,
                                        [ach.sourceAchievementId]: e.target.value,
                                      }))
                                    }
                                    className="h-9 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs outline-none focus:border-[#002b6b]"
                                  />

                                  <Button
                                    type="button"
                                    size="sm"
                                    onClick={() =>
                                      reviewAchievementMutation.mutate({
                                        appId: detail.id,
                                        achId: ach.sourceAchievementId,
                                        status: ach.reviewStatus,
                                        comment: localComments[ach.sourceAchievementId],
                                      })
                                    }
                                    disabled={reviewAchievementMutation.isPending}
                                    className="h-9 bg-slate-800 text-white hover:bg-slate-900 text-xs px-3 font-semibold shrink-0"
                                  >
                                    Lưu ghi chú
                                  </Button>
                                </div>
                              </div>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* RIGHT COLUMN: Scoring & Criteria Matrix (Dynamic Scoring) */}
              <aside className="border-l border-slate-200 bg-white p-6 overflow-y-auto space-y-6 shadow-sm scrollbar-thin flex flex-col justify-between">
                <div className="space-y-6">
                  {/* Title */}
                  <div className="border-b pb-3">
                    <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <Calculator className="size-5 text-[#002b6b]" />
                      Bảng chấm điểm theo hệ tiêu chí
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Tính điểm tự động theo quy chế hoặc điều chỉnh điểm thủ công.
                    </p>
                  </div>

                  {/* Criteria Scoring Items */}
                  <div className="space-y-3.5">
                    {scoringDetails.items.map(({ criterion, matchedAch, autoScore, activeScore, isAuto }: any) => (
                      <div
                        key={criterion.code}
                        className="rounded-xl border border-slate-200/90 bg-slate-50/60 p-3.5 space-y-3 transition-colors hover:bg-slate-50"
                      >
                        {/* Criterion Header */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono text-xs font-bold text-[#002b6b]">
                                {criterion.code}
                              </span>
                              {criterion.isMandatory && (
                                <span className="rounded bg-rose-100 px-1.5 py-0.2 text-[9px] font-bold text-rose-700 uppercase">
                                  Bắt buộc
                                </span>
                              )}
                            </div>
                            <h4 className="text-xs font-bold text-slate-800 mt-0.5 truncate" title={criterion.name}>
                              {criterion.name}
                            </h4>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="text-[11px] text-slate-400 font-medium block">
                              Tối đa: {criterion.maxScore}đ (x{criterion.weight})
                            </span>
                          </div>
                        </div>

                        {/* Automatic vs Manual Scoring Controls */}
                        <div className="flex items-center justify-between gap-3 pt-1 border-t border-slate-200/50">
                          {/* Checkbox Chấm điểm tự động */}
                          <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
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
                            <span>Chấm điểm tự động</span>
                          </label>

                          {/* Score Input / Display */}
                          <div className="flex items-center gap-1.5">
                            {isAuto ? (
                              <div className="flex items-center gap-1.5 rounded-lg bg-[#edf3ff] px-2.5 py-1 text-xs font-bold text-[#002b6b]">
                                <Sparkles className="size-3 text-[#395ca5]" />
                                <span className="font-mono">{activeScore.toFixed(2)}</span>
                                <span className="text-[10px] text-slate-400 font-normal">đ</span>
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
                                <span className="text-xs text-slate-500 font-semibold">/{criterion.maxScore}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Summary Total Score Box */}
                  <div className="rounded-2xl bg-gradient-to-br from-[#002b6b] to-[#1a428a] p-5 text-white shadow-md">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#d9e2ff] block">
                      TỔNG ĐIỂM XÉT TUYỂN
                    </span>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="font-mono text-3xl font-bold text-white">
                        {scoringDetails.totalScore.toFixed(2)}
                      </span>
                      <span className="text-sm font-semibold text-[#b6ceff]">/ 10.00 điểm</span>
                    </div>
                  </div>

                  {/* Admission Status & Decision */}
                  {canApprove && (
                    <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        Quyết định phê duyệt hồ sơ
                      </h4>

                      <div className="space-y-3">
                        <label className="block">
                          <span className="text-[11px] font-semibold text-slate-500 mb-1 block">
                            Trạng thái hồ sơ:
                          </span>
                          <select
                            value={appStatus}
                            onChange={(e) => setAppStatus(e.target.value)}
                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold outline-none focus:border-[#002b6b]"
                          >
                            <option value="SUBMITTED">Đã nộp</option>
                            <option value="UNDER_REVIEW">Đang thẩm định</option>
                            <option value="NEEDS_SUPPLEMENT">Cần bổ sung</option>
                            <option value="APPROVED">Duyệt đạt</option>
                            <option value="REJECTED">Không đạt</option>
                          </select>
                        </label>

                        <label className="block">
                          <span className="text-[11px] font-semibold text-slate-500 mb-1 block">
                            Kết quả xét tuyển:
                          </span>
                          <select
                            value={appResult}
                            onChange={(e) => setAppResult(e.target.value)}
                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold outline-none focus:border-[#002b6b]"
                          >
                            <option value="PENDING">Chờ duyệt</option>
                            <option value="ADMITTED">Nhập học KSTN (Trúng tuyển)</option>
                            <option value="NOT_ADMITTED">Không trúng tuyển</option>
                            <option value="PROMOTED">Được lên lớp KSTN</option>
                            <option value="RETAINED">Bị lưu ban KSTN</option>
                          </select>
                        </label>
                      </div>
                    </div>
                  )}
                </div>

                {/* Bottom Sticky Save Button */}
                {canApprove && (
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
            {/* Header */}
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

            {/* Viewer Content */}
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

export function ApplicationsView() {
  const { user } = useRbac();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;

  if (isStudent) {
    return <AccessDeniedView />;
  }

  return (
    <DashboardSession>
      {() => <ApplicationsContent />}
    </DashboardSession>
  );
}
