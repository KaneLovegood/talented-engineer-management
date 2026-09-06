'use client';

import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileCheck2,
  FileText,
  LoaderCircle,
  X,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { TableSkeleton } from '@/components/ui/skeleton';
import {
  getAchievementTypes,
  getAdmissionCycle,
  getAdmissionCycles,
  getMyApplications,
} from '@/features/achievements/api/achievements.api';
import { myAchievementsQueryOptions } from '@/features/achievements/hooks/achievements.queries';
import type { AchievementType } from '@/features/achievements/types/achievement.types';
import { APPLICATION_STATUS_LABELS } from '@/features/applications/components/application-status-badge';
import { apiClient } from '@/features/auth/api/auth.api';
import { DashboardSession } from '@/features/auth/components/dashboard-session';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { notification } from '@/lib/notification';

const statusDisplayNames: Record<string, string> = APPLICATION_STATUS_LABELS;

const statusClassNames: Record<string, string> = {
  SUBMITTED: 'bg-amber-50 text-amber-800 border border-amber-200',
  PENDING: 'bg-amber-50 text-amber-800 border border-amber-200',
  UNDER_REVIEW: 'bg-blue-50 text-blue-800 border border-blue-200',
  NEEDS_SUPPLEMENT: 'bg-orange-50 text-orange-800 border border-orange-200',
  RESUBMITTED: 'bg-indigo-50 text-indigo-800 border border-indigo-200',
  APPROVED: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  REJECTED: 'bg-rose-50 text-rose-800 border border-rose-200',
  DRAFT: 'bg-slate-100 text-slate-700',
  SCORED: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  PUBLISHED: 'bg-[#edf3ff] text-[#002b6b] border border-[#c6d7fe]',
  CANCELLED: 'bg-slate-100 text-slate-500 border border-slate-200',
};

const standardFieldLabels: Record<string, string> = {
  ACCUMULATED_CREDITS: 'Số tín chỉ tích lũy',
  SCORE_AVG_4: 'Điểm trung bình hệ 4 (GPA)',
  OUTSTANDING_CREDITS: 'Số tín chỉ nợ / chưa đạt',
  SEMESTER_ACADEMIC_PERFORMANCE: 'Xếp loại học lực',
  CERTIFICATECODE: 'Số hiệu / Mã chứng chỉ',
  CERTIFICATE_CODE: 'Số hiệu / Mã chứng chỉ',
  DATE_OF_ISSUE: 'Ngày cấp chứng chỉ',
  EXPIRYDATE: 'Ngày hết hạn',
  EXPIRY_DATE: 'Ngày hết hạn',
  GPA: 'Điểm trung bình tích lũy (GPA)',
  CUMULATIVE_GPA_4: 'Điểm GPA tích lũy hệ 4',
  CREDITS: 'Số tín chỉ',
  TOTAL_CREDITS: 'Tổng số tín chỉ',
  RESEARCH_TOPIC: 'Tên đề tài nghiên cứu',
  AWARD_LEVEL: 'Cấp độ giải thưởng',
  AWARD_RANK: 'Hạng / Giải thưởng',
  JOURNAL_NAME: 'Tên tạp chí / Hội nghị',
  VOLUNTEER_HOURS: 'Số giờ hoạt động tình nguyện',
  TRAINING_HOURS: 'Số giờ bồi dưỡng',
  ORGANIZER: 'Đơn vị tổ chức',
  PROJECT_NAME: 'Tên dự án',
  ROLE: 'Vai trò tham gia',
};

function getFieldLabel(key: string, typeDefinitions?: AchievementType[]): string {
  const upper = key.trim().toUpperCase();
  if (typeDefinitions) {
    for (const t of typeDefinitions) {
      const field = t.attributesSchema?.find((f) => f.key.toUpperCase() === upper);
      if (field?.label) {
        return field.label;
      }
      if (t.schemas) {
        for (const s of t.schemas) {
          const sf = s.fields?.find((f) => f.key.toUpperCase() === upper);
          if (sf?.label) {
            return sf.label;
          }
        }
      }
    }
  }
  if (standardFieldLabels[upper]) {
    return standardFieldLabels[upper];
  }
  return key
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatDate(dateStr?: string | null) {
  if (!dateStr) {
    return '--';
  }
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) {
    return '--';
  }
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function ApplicationsView() {
  const { user } = useRbac();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;

  return (
    <DashboardSession>
      {() => (isStudent ? <StudentApplicationsView /> : <AccessDeniedView />)}
    </DashboardSession>
  );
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
  const [loadingPreviewId, setLoadingPreviewId] = useState<string | null>(null);

  // Queries for student applications, cycles, achievements, achievement types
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

  const { data: achievementTypes = [] } = useQuery({
    queryKey: ['achievement-types'],
    queryFn: getAchievementTypes,
  });

  const handlePreviewFile = async (file: { fileId: string; originalName: string }) => {
    try {
      setLoadingPreviewId(file.fileId);
      const response = await apiClient.get<Blob>(`/achievement-evidence/${file.fileId}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data);
      setPreviewFile({
        fileId: file.fileId,
        originalName: file.originalName,
        url,
      });
    } catch {
      notification.error('Không thể tải tệp minh chứng để xem trước. Vui lòng thử lại.');
    } finally {
      setLoadingPreviewId(null);
    }
  };

  const handleDownloadFile = async (file: { fileId: string; originalName: string }) => {
    try {
      const response = await apiClient.get<Blob>(`/achievement-evidence/${file.fileId}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.originalName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      notification.error('Không thể tải tệp minh chứng xuống. Vui lòng thử lại.');
    }
  };

  const closePreview = () => {
    if (previewFile?.url) {
      URL.revokeObjectURL(previewFile.url);
    }
    setPreviewFile(null);
  };

  const achievementsMap = useMemo(
    () => new Map(achievements.map((ach) => [ach.id, ach])),
    [achievements],
  );

  const approvedApps = applications.filter((a) => a.status === 'APPROVED');
  const underReviewApps = applications.filter(
    (a) => a.status === 'UNDER_REVIEW' || a.status === 'SUBMITTED',
  );
  const supplementApps = applications.filter((a) => a.status === 'NEEDS_SUPPLEMENT');

  const { data: cycleDetail } = useQuery({
    queryKey: ['student-admission-cycle-detail', selectedApp?.cycleId],
    queryFn: () => getAdmissionCycle(selectedApp.cycleId),
    enabled: !!selectedApp?.cycleId,
  });

  // Selected application cycle criteria
  const matchingCycle = useMemo(() => {
    if (!selectedApp) {
      return null;
    }
    return cycleDetail || cycles.find((c) => c.id === selectedApp.cycleId) || null;
  }, [selectedApp, cycleDetail, cycles]);

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-8 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="font-[family-name:var(--font-hanken)] text-2xl font-bold tracking-tight text-[#002b6b] sm:text-3xl">
              Hồ sơ xét tuyển KSTN
            </h1>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm">
              Theo dõi chi tiết các hồ sơ đăng ký chương trình Kỹ sư Tài năng, tiến độ thẩm định
              minh chứng và điểm số đánh giá từ Hội đồng.
            </p>
          </div>

          <Link href="/dashboard/cycles">
            <Button className="h-10 bg-[#002b6b] px-5 text-xs font-semibold text-white shadow-xs hover:bg-[#1a428a]">
              <FileCheck2 className="mr-1.5 size-4" /> Nộp hồ sơ xét tuyển mới
            </Button>
          </Link>
        </div>

        {/* Stats Summary Cards */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <span className="block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Tổng số hồ sơ
            </span>
            <span className="mt-1 block font-[family-name:var(--font-hanken)] text-2xl font-bold text-[#002b6b]">
              {applications.length}
            </span>
          </div>

          <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 shadow-xs">
            <span className="block text-[11px] font-semibold tracking-wider text-blue-700 uppercase">
              Đang chờ duyệt
            </span>
            <span className="mt-1 block font-[family-name:var(--font-hanken)] text-2xl font-bold text-blue-700">
              {underReviewApps.length}
            </span>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-xs">
            <span className="block text-[11px] font-semibold tracking-wider text-emerald-700 uppercase">
              Đã duyệt đạt
            </span>
            <span className="mt-1 block font-[family-name:var(--font-hanken)] text-2xl font-bold text-emerald-700">
              {approvedApps.length}
            </span>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 shadow-xs">
            <span className="block text-[11px] font-semibold tracking-wider text-amber-700 uppercase">
              Cần bổ sung minh chứng
            </span>
            <span className="mt-1 block font-[family-name:var(--font-hanken)] text-2xl font-bold text-amber-700">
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
              <FileText className="mx-auto mb-3 size-12 text-slate-400" />
              <h3 className="text-base font-bold text-slate-800">
                Bạn chưa có hồ sơ xét tuyển nào
              </h3>
              <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
                Hiện tại bạn chưa nộp hồ sơ đăng ký xét tuyển lớp Kỹ sư Tài năng. Hãy truy cập trang
                Đợt xét tuyển để bắt đầu nộp hồ sơ.
              </p>
              <div className="mt-5">
                <Link href="/dashboard/cycles">
                  <Button className="h-10 bg-[#002b6b] px-5 text-xs font-semibold text-white hover:bg-[#1a428a]">
                    Xem các đợt xét tuyển đang mở
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] border-collapse text-left">
                <thead className="border-b border-slate-200 bg-[#f7f9fc] text-[11px] font-bold tracking-[0.05em] text-[#434651] uppercase">
                  <tr>
                    <th className="w-12 px-4 py-3.5 text-center">STT</th>
                    <th className="min-w-[240px] px-4 py-3.5">Đợt xét tuyển & Chương trình</th>
                    <th className="w-44 px-4 py-3.5">Hình thức & Ngày nộp</th>
                    <th className="w-32 px-4 py-3.5 text-center">Điểm đánh giá</th>
                    <th className="w-36 px-4 py-3.5 text-center">Trạng thái hồ sơ</th>
                    <th className="w-40 px-4 py-3.5 text-center">Hành động</th>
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
                        : cycleInfo?.programName ||
                          app.programName ||
                          'Chương trình Kỹ sư Tài năng';
                    const facultyTitle = app.facultyName || cycleInfo?.facultyName || '';

                    const st = statusDisplayNames[app.status] || app.status;
                    const stClass = statusClassNames[app.status] || 'bg-slate-100 text-slate-700';

                    const hasScore =
                      (app.status === 'APPROVED' ||
                        app.status === 'SCORED' ||
                        app.status === 'PUBLISHED') &&
                      app.totalScore !== undefined &&
                      app.totalScore !== null &&
                      !isNaN(Number(app.totalScore));

                    return (
                      <tr
                        key={app.id || app.cycleId || idx}
                        className="transition-colors hover:bg-slate-50"
                      >
                        <td className="px-4 py-3.5 text-center text-slate-500">{idx + 1}</td>
                        <td className="px-4 py-3.5">
                          <div className="text-sm font-bold text-slate-900">{cycleTitle}</div>
                          <span className="mt-0.5 block text-[11px] font-medium text-[#002b6b]">
                            {progTitle} {facultyTitle ? `• ${facultyTitle}` : ''}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="block font-medium text-slate-700">
                            {app.submissionMethod === 'PAPER' ? 'Nộp hồ sơ giấy' : 'Nộp trực tuyến'}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {app.submittedAt ? formatDate(app.submittedAt) : 'Bản nháp (chưa nộp)'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          {hasScore ? (
                            <span className="inline-block rounded-lg border border-[#c6d7fe] bg-[#edf3ff] px-2.5 py-1 font-mono text-xs font-bold text-[#002b6b]">
                              {Number(app.totalScore).toFixed(2)}
                            </span>
                          ) : (
                            <span className="font-mono text-slate-400">--</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${stClass}`}
                          >
                            {st}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedApp(app)}
                            className="h-8 border-[#002b6b]/30 px-3 text-xs font-semibold text-[#002b6b] shadow-2xs hover:bg-[#002b6b] hover:text-white"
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
          <div className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#f7f9fc] px-6 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      statusClassNames[selectedApp.status] || 'bg-slate-100'
                    }`}
                  >
                    {statusDisplayNames[selectedApp.status] || selectedApp.status}
                  </span>
                  <span className="font-mono text-xs text-slate-500">
                    Mã hồ sơ: #{selectedApp.id ? selectedApp.id.slice(-6).toUpperCase() : 'N/A'}
                  </span>
                </div>
                <h2 className="mt-1 text-lg font-bold text-[#002b6b]">
                  {selectedApp.cycleName || matchingCycle?.name || 'Chi tiết Hồ sơ xét tuyển'}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedApp.programName || matchingCycle?.programName || 'Chương trình KSTN'}
                  {selectedApp.facultyName ? ` • ${selectedApp.facultyName}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-3">
                {(selectedApp.status === 'APPROVED' ||
                  selectedApp.status === 'SCORED' ||
                  selectedApp.status === 'PUBLISHED') &&
                selectedApp.totalScore !== undefined &&
                selectedApp.totalScore !== null ? (
                  <div className="flex items-center gap-2 rounded-xl border border-[#c6d7fe] bg-[#edf3ff] px-3.5 py-1.5">
                    <span className="text-xs font-semibold text-slate-600">Điểm tổng kết:</span>
                    <span className="font-mono text-base font-bold text-[#002b6b]">
                      {Number(selectedApp.totalScore).toFixed(2)}
                    </span>
                  </div>
                ) : (
                  <div
                    className={`flex items-center gap-2 rounded-xl px-3.5 py-1.5 ${
                      selectedApp.status === 'REJECTED'
                        ? 'border border-rose-200 bg-rose-50'
                        : selectedApp.status === 'NEEDS_SUPPLEMENT'
                          ? 'border border-amber-200 bg-amber-50'
                          : selectedApp.status === 'APPROVED'
                            ? 'border border-emerald-200 bg-emerald-50'
                            : 'border border-blue-200 bg-blue-50'
                    }`}
                  >
                    <span
                      className={`text-xs font-semibold ${
                        selectedApp.status === 'REJECTED'
                          ? 'text-rose-700'
                          : selectedApp.status === 'NEEDS_SUPPLEMENT'
                            ? 'text-amber-700'
                            : selectedApp.status === 'APPROVED'
                              ? 'text-emerald-700'
                              : 'text-blue-700'
                      }`}
                    >
                      Trạng thái:
                    </span>
                    <span
                      className={`text-xs font-bold ${
                        selectedApp.status === 'REJECTED'
                          ? 'text-rose-900'
                          : selectedApp.status === 'NEEDS_SUPPLEMENT'
                            ? 'text-amber-900'
                            : selectedApp.status === 'APPROVED'
                              ? 'text-emerald-900'
                              : 'text-blue-900'
                      }`}
                    >
                      {statusDisplayNames[selectedApp.status] || selectedApp.status}
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedApp(null)}
                  className="grid size-8 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>

            {/* Modal Content Body */}
            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              {/* Overall Evaluation Notice */}
              {selectedApp.status === 'REJECTED' && (
                <div className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-xs text-rose-800">
                  <XCircle className="size-4 shrink-0 text-rose-600" />
                  <div>
                    <span className="font-bold">Kết quả: Hồ sơ không đạt xét tuyển KSTN</span>
                    <p className="mt-0.5 text-slate-600">
                      Hội đồng tuyển sinh đã hoàn tất đánh giá đợt xét tuyển này. Bạn có thể xem chi
                      tiết đánh giá từng tiêu chí bên dưới.
                    </p>
                  </div>
                </div>
              )}
              {selectedApp.status === 'NEEDS_SUPPLEMENT' && (
                <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-800">
                  <AlertCircle className="size-4 shrink-0 text-amber-600" />
                  <div>
                    <span className="font-bold">Yêu cầu bổ sung minh chứng</span>
                    <p className="mt-0.5 text-slate-600">
                      Hồ sơ cần được cập nhật hoặc bổ sung tài liệu theo nhận xét của Hội đồng thẩm
                      định bên dưới.
                    </p>
                  </div>
                </div>
              )}

              {/* Application Form Info Snapshot */}
              {(selectedApp.applicationForm || selectedApp.studentProfileSnapshot) && (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <h3 className="text-xs font-bold tracking-wider text-slate-800 uppercase">
                    Thông tin sinh viên đăng ký (Phụ lục 1)
                  </h3>
                  <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3 lg:grid-cols-6">
                    <div>
                      <span className="block text-slate-500">Họ và tên:</span>
                      <span className="font-bold text-slate-900">
                        {String(
                          selectedApp.applicationForm?.fullName ||
                            selectedApp.studentProfileSnapshot?.fullName ||
                            selectedApp.student?.fullName ||
                            '--',
                        )}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">MSSV:</span>
                      <span className="font-bold text-slate-900">
                        {String(
                          selectedApp.applicationForm?.studentCode ||
                            selectedApp.student?.studentCode ||
                            '--',
                        )}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">Lớp sinh hoạt:</span>
                      <span className="font-bold text-slate-900">
                        {String(selectedApp.applicationForm?.className || '--')}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">Ngành / Khoa:</span>
                      <span className="font-bold text-slate-900">
                        {String(
                          selectedApp.applicationForm?.majorName ||
                            selectedApp.applicationForm?.facultyName ||
                            '--',
                        )}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">Ngày sinh:</span>
                      <span className="font-bold text-slate-900">
                        {String(selectedApp.applicationForm?.dateOfBirth || '--')}
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-500">Số điện thoại:</span>
                      <span className="font-bold text-slate-900">
                        {String(selectedApp.applicationForm?.phone || '--')}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Criteria & Attached Evidences */}
              <div className="space-y-4">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <FileCheck2 className="size-4 text-[#002b6b]" />
                  Tiêu chí đánh giá & Minh chứng đã nộp
                </h3>

                {selectedApp.selections?.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-400">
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
                        ?.map((id: string) => {
                          const fromMap = achievementsMap.get(id);
                          if (fromMap) {
                            return fromMap;
                          }
                          const item = sel.items?.find(
                            (i: any) => i.sourceAchievementId === id || i.id === id,
                          );
                          if (item?.snapshot) {
                            return {
                              id,
                              ...item.snapshot,
                              evidence: item.snapshot.files || item.snapshot.evidence || [],
                            };
                          }
                          return null;
                        })
                        .filter(Boolean);

                      const critScore =
                        breakdown?.score ??
                        sel.score ??
                        (selectedApp.totalScore !== undefined && selectedApp.totalScore !== null
                          ? selectedApp.totalScore
                          : undefined);
                      const maxScore = (breakdown?.maxScore as number | undefined) ?? 100;

                      const itemStatuses: string[] =
                        sel.items?.map((i: any) => i.reviewStatus).filter(Boolean) || [];
                      const isAppFinalized =
                        selectedApp.status === 'APPROVED' ||
                        selectedApp.status === 'REJECTED' ||
                        selectedApp.status === 'SCORED' ||
                        selectedApp.status === 'PUBLISHED';

                      const hasRejectedItem = itemStatuses.includes('REJECTED');
                      const hasSupplementItem = itemStatuses.includes('NEEDS_SUPPLEMENT');
                      const isCritApproved =
                        (itemStatuses.length > 0 &&
                          itemStatuses.every((s: string) => s === 'APPROVED')) ||
                        ((selectedApp.status === 'APPROVED' ||
                          selectedApp.status === 'SCORED' ||
                          selectedApp.status === 'PUBLISHED') &&
                          critScore !== undefined &&
                          critScore !== null &&
                          Number(critScore) > 0);

                      return (
                        <div
                          key={sel.criterionCode || index}
                          className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
                        >
                          <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-2 sm:flex-row sm:items-center">
                            <div>
                              <span className="font-mono text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                {sel.criterionCode}
                              </span>
                              <h4 className="text-sm font-bold text-slate-900">
                                {criterion?.name || sel.criterionCode}
                              </h4>
                              {criterion?.condition && (
                                <p className="mt-0.5 text-xs text-slate-500">
                                  {criterion.condition}
                                </p>
                              )}
                            </div>

                            {/* Criterion status badge */}
                            {isCritApproved ? (
                              <div className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                                <CheckCircle2 className="size-3.5 text-emerald-600" />
                                <span>Đã duyệt đạt</span>
                                {critScore !== undefined &&
                                  critScore !== null &&
                                  Number(critScore) > 0 && (
                                    <>
                                      <span className="text-emerald-300">•</span>
                                      <span className="font-bold text-[#002b6b]">
                                        {Number(critScore).toFixed(2)}
                                      </span>
                                      <span className="text-slate-400">/ {maxScore}</span>
                                    </>
                                  )}
                              </div>
                            ) : hasRejectedItem ? (
                              <div className="flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-800">
                                <XCircle className="size-3.5 text-rose-600" />
                                <span>Không đạt</span>
                              </div>
                            ) : hasSupplementItem ? (
                              <div className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
                                <AlertCircle className="size-3.5 text-amber-600" />
                                <span>Cần bổ sung</span>
                              </div>
                            ) : isAppFinalized ? (
                              <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                                <Clock className="size-3.5 text-slate-400" />
                                <span>Chưa thẩm định</span>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">
                                <Clock className="size-3.5 text-blue-600" />
                                <span>Đang chờ duyệt</span>
                              </div>
                            )}
                          </div>

                          {/* Attached Achievements */}
                          <div className="space-y-2">
                            <span className="block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                              Minh chứng đính kèm ({attachedAchs?.length || 0}):
                            </span>

                            {!attachedAchs || attachedAchs.length === 0 ? (
                              <p className="text-xs text-slate-400 italic">
                                Không có minh chứng nào được chọn cho tiêu chí này.
                              </p>
                            ) : (
                              attachedAchs.map((ach: any) => {
                                const linkItem = sel.items?.find(
                                  (i: any) => i.sourceAchievementId === ach.id || i.id === ach.id,
                                );
                                const snapshot = linkItem?.snapshot || {};
                                const attributes = ach.attributes || snapshot.attributes || {};
                                const files = ach.evidence?.length
                                  ? ach.evidence
                                  : snapshot.files || snapshot.evidence || [];
                                const level = ach.level || snapshot.level;
                                const numericValue = ach.numericValue ?? snapshot.numericValue;
                                const textValue = ach.textValue ?? snapshot.textValue;
                                const achStatus = linkItem?.reviewStatus || ach.status;
                                const achComment = linkItem?.reviewerComment || ach.reviewerComment;
                                const achScore = linkItem?.score ?? critScore;

                                return (
                                  <div
                                    key={ach.id}
                                    className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5"
                                  >
                                    <div>
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-xs font-bold text-slate-900">
                                          {ach.title}
                                        </span>

                                        {/* Review Status Badge for the Achievement */}
                                        {achStatus === 'APPROVED' ? (
                                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                            <CheckCircle2 className="size-3 text-emerald-600" />
                                            Đạt
                                            {achScore !== undefined &&
                                              achScore !== null &&
                                              Number(achScore) > 0 && (
                                                <span className="text-[#002b6b]">
                                                  (+{Number(achScore).toFixed(2)}đ)
                                                </span>
                                              )}
                                          </span>
                                        ) : achStatus === 'REJECTED' ? (
                                          <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                            <XCircle className="size-3 text-rose-600" />
                                            Không đạt
                                          </span>
                                        ) : achStatus === 'NEEDS_SUPPLEMENT' ? (
                                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                                            <AlertCircle className="size-3 text-amber-600" />
                                            Cần bổ sung
                                          </span>
                                        ) : isAppFinalized ? (
                                          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                                            Chưa thẩm định
                                          </span>
                                        ) : (
                                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                                            <Clock className="size-3 text-amber-600" />
                                            Đang chờ duyệt
                                          </span>
                                        )}
                                      </div>

                                      <p className="mt-1 text-[11px] text-slate-500">
                                        {ach.issuer ? `Cấp bởi: ${ach.issuer}` : ''}
                                        {ach.issuedDate
                                          ? ` • Ngày cấp: ${formatDate(ach.issuedDate)}`
                                          : ''}
                                      </p>

                                      {/* Key Attributes & Values */}
                                      {(level ||
                                        numericValue !== undefined ||
                                        textValue ||
                                        Object.keys(attributes).length > 0) && (
                                        <div className="mt-2 flex flex-wrap gap-1.5">
                                          {level && (
                                            <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                              <span className="text-slate-400">
                                                Xếp loại / Cấp:
                                              </span>{' '}
                                              {level}
                                            </span>
                                          )}
                                          {numericValue !== undefined && numericValue !== null && (
                                            <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                              <span className="text-slate-400">Giá trị:</span>{' '}
                                              {String(numericValue)}
                                            </span>
                                          )}
                                          {Object.entries(attributes).map(([k, v]) => {
                                            if (v === null || v === undefined || v === '') {
                                              return null;
                                            }
                                            return (
                                              <span
                                                key={k}
                                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700"
                                              >
                                                <span className="text-slate-400">
                                                  {getFieldLabel(k, achievementTypes)}:
                                                </span>{' '}
                                                {String(v)}
                                              </span>
                                            );
                                          })}
                                        </div>
                                      )}

                                      {/* Reviewer Comment */}
                                      {achComment && (
                                        <div className="mt-2 rounded-lg border border-amber-200/80 bg-amber-50/70 p-2.5 text-xs text-amber-900">
                                          <span className="font-semibold text-amber-800">
                                            Nhận xét từ Hội đồng:
                                          </span>{' '}
                                          {achComment}
                                        </div>
                                      )}
                                    </div>

                                    {/* Evidence Files with Preview & Download */}
                                    {files?.length > 0 && (
                                      <div className="mt-1 flex flex-wrap items-center gap-2">
                                        <span className="text-[11px] font-semibold text-slate-500">
                                          Tệp minh chứng:
                                        </span>
                                        {files.map((file: any) => {
                                          const fileId = file.fileId || file.id || file._id;
                                          const fileName =
                                            file.originalName || file.name || 'Tệp minh chứng';
                                          const isLoading = loadingPreviewId === fileId;

                                          return (
                                            <div
                                              key={fileId}
                                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 shadow-2xs transition-colors hover:bg-slate-50"
                                            >
                                              <FileText className="size-3.5 text-[#002b6b]" />
                                              <span
                                                className="max-w-[180px] truncate text-[11px] font-medium sm:max-w-xs"
                                                title={fileName}
                                              >
                                                {fileName}
                                              </span>
                                              <button
                                                type="button"
                                                disabled={isLoading}
                                                onClick={() =>
                                                  void handlePreviewFile({
                                                    fileId,
                                                    originalName: fileName,
                                                  })
                                                }
                                                className="ml-1 grid size-6 cursor-pointer place-items-center rounded hover:bg-[#edf3ff] hover:text-[#002b6b] disabled:opacity-50"
                                                title="Xem trực tiếp tệp"
                                              >
                                                {isLoading ? (
                                                  <LoaderCircle className="size-3 animate-spin text-[#002b6b]" />
                                                ) : (
                                                  <Eye className="size-3" />
                                                )}
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  void handleDownloadFile({
                                                    fileId,
                                                    originalName: fileName,
                                                  })
                                                }
                                                className="grid size-6 cursor-pointer place-items-center rounded hover:bg-slate-100 hover:text-slate-900"
                                                title="Tải về"
                                              >
                                                <Download className="size-3" />
                                              </button>
                                            </div>
                                          );
                                        })}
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
                Ngày nộp:{' '}
                {selectedApp.submittedAt ? formatDate(selectedApp.submittedAt) : 'Chưa nộp'}
              </span>

              <div className="flex items-center gap-2">
                {selectedApp.status === 'NEEDS_SUPPLEMENT' && (
                  <Link href="/dashboard/cycles">
                    <Button className="h-9 bg-amber-600 px-4 text-xs font-semibold text-white hover:bg-amber-700">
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
          onClick={closePreview}
        >
          <div
            className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
              <div className="flex items-center gap-2 truncate">
                <FileText className="size-4 shrink-0 text-[#002b6b]" />
                <span className="truncate text-xs font-bold text-slate-800">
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
                  onClick={closePreview}
                  className="grid size-7 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-auto bg-slate-100/50 p-4">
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
                <div className="p-8 text-center">
                  <FileText className="mx-auto mb-3 size-16 text-slate-400" />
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
