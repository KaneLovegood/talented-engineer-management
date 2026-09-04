'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Edit,
  FileCheck,
  FileText,
  GraduationCap,
  LoaderCircle,
  Play,
  RotateCcw,
  Trash2,
  UploadCloud,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import React, { useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import { uploadAchievementAttachment } from '@/features/achievements/api/achievements.api';
import {
  admissionCycleErrorMessage,
  confirmPaperApplication,
  deleteAdmissionCycle,
  updateAdmissionCycle,
  updateAdmissionCycleStatus,
} from '@/features/admission-cycles/api/admission-cycles.api';
import { AdmissionCycleStatusBadge } from '@/features/admission-cycles/components/admission-cycle-status-badge';
import { PaperApplicationDialog } from '@/features/admission-cycles/components/paper-application-dialog';
import {
  admissionCycleQueryKeys,
  admissionCycleQueryOptions,
  cycleApplicationsQueryOptions,
} from '@/features/admission-cycles/hooks/admission-cycles.queries';
import type {
  AdmissionCycleStatus,
  CycleApplicationSummary,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { programsQueryOptions } from '@/features/programs/hooks/programs.queries';
import { notification } from '@/lib/notification';

function formatDateTime(isoString?: string | null): string {
  if (!isoString) {
    return '—';
  }
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(isoString));
}

export function AdmissionCycleDetailView() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const cycleId = (params?.cycleId as string) || '';

  const { canRead, canUpdate, user, isSystemAdmin } = useRbac();
  const hasReadPermission = canRead('PROGRAM');
  const hasUpdatePermission = canUpdate('PROGRAM');

  const cycleQuery = useQuery(admissionCycleQueryOptions(cycleId, hasReadPermission));
  const applicationsQuery = useQuery(cycleApplicationsQueryOptions(cycleId, hasReadPermission));
  const programsQuery = useQuery(programsQueryOptions());

  const cycle = cycleQuery.data;
  const applications = applicationsQuery.data ?? [];
  const program = programsQuery.data?.find((p) => p.id === cycle?.programId);

  const isMajorHead = user?.roleCodes?.includes('MAJOR_HEAD') ?? false;
  const canFinalizeAndPublish = isMajorHead && hasUpdatePermission;
  const canDeleteCycle =
    isSystemAdmin ||
    (isMajorHead &&
      (!program?.majorCode ||
        !user?.majorCodes?.length ||
        user.majorCodes.includes(program.majorCode)));

  const unresolvedAppsCount = useMemo(() => {
    return applications.filter((app) => app.status !== 'APPROVED' && app.status !== 'REJECTED')
      .length;
  }, [applications]);

  const [isPaperDialogOpen, setIsPaperDialogOpen] = useState(false);
  const [confirmApp, setConfirmApp] = useState<CycleApplicationSummary | null>(null);
  const [confirmScanFile, setConfirmScanFile] = useState<File | null>(null);
  const [confirmAttachmentId, setConfirmAttachmentId] = useState<string | null>(null);
  const [isUploadingScan, setIsUploadingScan] = useState(false);
  const [confirmNote, setConfirmNote] = useState('');

  // Status confirmation modal state
  const [statusTarget, setStatusTarget] = useState<AdmissionCycleStatus | null>(null);
  const [capacityError, setCapacityError] = useState<{
    availableSeats?: number;
    code: string;
    message: string;
    requiredSeats?: number;
  } | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteAdminReason, setDeleteAdminReason] = useState('');

  // Edit / Extension dialog state
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editApplicationEndAt, setEditApplicationEndAt] = useState('');
  const [editQuota, setEditQuota] = useState('');
  const [editDescription, setEditDescription] = useState('');

  const statusMutation = useMutation({
    mutationFn: (status: AdmissionCycleStatus) => updateAdmissionCycleStatus(cycleId, status),
    onSuccess: (updated) => {
      queryClient.setQueryData(admissionCycleQueryKeys.detail(cycleId), updated);
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      notification.success('Đã cập nhật trạng thái đợt xét tuyển.');
      setStatusTarget(null);
      setCapacityError(null);
    },
    onError: (error: any) => {
      const code = error?.response?.data?.code;
      if (code === 'PROGRAM_CLASS_NOT_CONFIGURED' || code === 'PROGRAM_CLASS_CAPACITY_EXCEEDED') {
        setCapacityError({
          availableSeats: error.response?.data?.availableSeats,
          code,
          message: admissionCycleErrorMessage(error),
          requiredSeats: error.response?.data?.requiredSeats,
        });
      } else {
        notification.error(admissionCycleErrorMessage(error));
        setStatusTarget(null);
        setCapacityError(null);
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (reason?: string) => deleteAdmissionCycle(cycleId, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      notification.success('Đã xóa đợt xét tuyển thành công.');
      setIsDeleteModalOpen(false);
      setDeleteAdminReason('');
      router.push('/dashboard/cycles');
    },
    onError: (error) => {
      notification.error(admissionCycleErrorMessage(error));
      setIsDeleteModalOpen(false);
    },
  });

  const confirmPaperMutation = useMutation({
    mutationFn: async () => {
      if (!confirmApp) {
        return;
      }
      return confirmPaperApplication(cycleId, confirmApp.id, {
        note: confirmNote.trim() || undefined,
        paperFormAttachmentId: confirmAttachmentId ?? undefined,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
      notification.success('Đã xác nhận tiếp nhận hồ sơ giấy.');
      setConfirmApp(null);
      setConfirmScanFile(null);
      setConfirmAttachmentId(null);
      setConfirmNote('');
    },
    onError: (error) => {
      notification.error(admissionCycleErrorMessage(error));
    },
  });

  const editMutation = useMutation({
    mutationFn: (input: { applicationEndAt?: string; description?: string; quota?: number }) =>
      updateAdmissionCycle(cycleId, input),
    onSuccess: (updated) => {
      queryClient.setQueryData(admissionCycleQueryKeys.detail(cycleId), updated);
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      notification.success('Đã cập nhật thông tin đợt xét tuyển.');
      setIsEditDialogOpen(false);
    },
    onError: (error) => {
      notification.error(admissionCycleErrorMessage(error));
    },
  });

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  if (cycleQuery.isLoading) {
    return (
      <main className="min-h-dvh bg-[#f7f9fc] pt-24 pb-24 text-[#191c1e] lg:pb-10 lg:pl-[var(--sidebar-width)]">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <CardGridSkeleton count={2} label="Đang tải thông tin đợt xét tuyển" />
        </div>
      </main>
    );
  }

  if (!cycle) {
    return (
      <main className="min-h-dvh bg-[#f7f9fc] pt-24 pb-24 text-[#191c1e] lg:pb-10 lg:pl-[var(--sidebar-width)]">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <AlertCircle className="mx-auto size-8 text-rose-500" />
            <h2 className="mt-3 text-lg font-bold text-slate-900">Không tìm thấy đợt xét tuyển</h2>
            <p className="mt-1 text-xs text-slate-500">
              Đợt xét tuyển không tồn tại hoặc bạn không có quyền truy cập.
            </p>
            <div className="mt-4">
              <Link href="/dashboard/admission-cycles">
                <Button variant="outline">
                  <ArrowLeft className="mr-1.5 size-4" /> Quay lại danh sách
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const isExpired = Date.now() > new Date(cycle.applicationEndAt).getTime();
  const canReopen = cycle.status === 'CLOSED' && !isExpired;

  function openEditDialog() {
    setEditApplicationEndAt(cycle?.applicationEndAt ? cycle.applicationEndAt.slice(0, 16) : '');
    setEditQuota(cycle?.quota ? String(cycle.quota) : '');
    setEditDescription(cycle?.description ?? '');
    setIsEditDialogOpen(true);
  }

  async function handleConfirmScanUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }
    setConfirmScanFile(file);
    setIsUploadingScan(true);
    try {
      const res = await uploadAchievementAttachment(file);
      setConfirmAttachmentId(res.id);
      notification.success('Đã tải lên tệp scan đơn đã ký.');
    } catch {
      notification.error('Không thể tải tệp lên. Vui lòng thử lại.');
    } finally {
      setIsUploadingScan(false);
    }
  }

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pt-24 pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-10 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 sm:px-6 lg:px-8">
        {/* Navigation Breadcrumb */}
        <div>
          <Link
            href="/dashboard/admission-cycles"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#002b6b] hover:underline"
          >
            <ArrowLeft className="size-3.5" /> Quay lại danh sách đợt xét tuyển
          </Link>
        </div>

        {/* Top Header Card */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-7">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md border border-[#395ca5]/30 bg-[#e9efff] px-2.5 py-0.5 font-mono text-xs font-bold text-[#002b6b]">
                  {program?.code ?? 'PROGRAM'}
                </span>
                <span className="rounded-md border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  Năm học {cycle.academicYear}
                </span>
                <span className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-800">
                  Đợt số {cycle.roundNumber} {cycle.roundNumber > 1 ? '(Bổ sung)' : ''}
                </span>
                <AdmissionCycleStatusBadge status={cycle.status} />
              </div>

              <h1 className="font-[family-name:var(--font-hanken)] text-2xl font-bold text-slate-900 sm:text-3xl">
                {cycle.name}
              </h1>

              {cycle.description && (
                <p className="max-w-3xl text-sm leading-relaxed text-slate-600">
                  {cycle.description}
                </p>
              )}
            </div>

            {/* Action Buttons based on Status */}
            {(hasUpdatePermission || canDeleteCycle) && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {hasUpdatePermission && cycle.status === 'DRAFT' && (
                  <>
                    <Button
                      type="button"
                      onClick={() => setStatusTarget('OPEN')}
                      className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
                    >
                      <Play className="mr-1.5 size-4" /> Mở nhận hồ sơ
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setStatusTarget('SCHEDULED')}
                    >
                      <Calendar className="mr-1.5 size-4" /> Lên lịch mở
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setStatusTarget('CANCELLED')}
                      className="border-rose-200 text-rose-700 hover:bg-rose-50"
                    >
                      <XCircle className="mr-1.5 size-4" /> Hủy đợt
                    </Button>
                  </>
                )}

                {hasUpdatePermission && cycle.status === 'SCHEDULED' && (
                  <>
                    <Button
                      type="button"
                      onClick={() => setStatusTarget('OPEN')}
                      className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
                    >
                      <Play className="mr-1.5 size-4" /> Mở nhận hồ sơ ngay
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setStatusTarget('CANCELLED')}
                      className="border-rose-200 text-rose-700 hover:bg-rose-50"
                    >
                      <XCircle className="mr-1.5 size-4" /> Hủy đợt
                    </Button>
                  </>
                )}

                {hasUpdatePermission && cycle.status === 'OPEN' && (
                  <>
                    <Button type="button" variant="outline" onClick={openEditDialog}>
                      <Edit className="mr-1.5 size-4" /> Gia hạn / Chỉnh sửa
                    </Button>
                    <Button
                      type="button"
                      onClick={() => setStatusTarget('CLOSED')}
                      className="bg-slate-800 text-white hover:bg-slate-900"
                    >
                      <CheckCircle2 className="mr-1.5 size-4" /> Đóng nhận hồ sơ
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setStatusTarget('CANCELLED')}
                      className="border-rose-200 text-rose-700 hover:bg-rose-50"
                    >
                      <XCircle className="mr-1.5 size-4" /> Hủy đợt
                    </Button>
                  </>
                )}

                {hasUpdatePermission && cycle.status === 'CLOSED' && canReopen && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStatusTarget('OPEN')}
                  >
                    <RotateCcw className="mr-1.5 size-4" /> Mở lại nhận hồ sơ
                  </Button>
                )}

                {hasUpdatePermission && cycle.status === 'CLOSED' && (
                  <Button
                    type="button"
                    onClick={() => setStatusTarget('UNDER_REVIEW')}
                    className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
                  >
                    <FileCheck className="mr-1.5 size-4" /> Bắt đầu xét duyệt
                  </Button>
                )}

                {canFinalizeAndPublish && cycle.status === 'UNDER_REVIEW' && (
                  <Button
                    type="button"
                    onClick={() => {
                      setCapacityError(null);
                      setStatusTarget('RESULT_READY');
                    }}
                    className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
                  >
                    <CheckCircle2 className="mr-1.5 size-4" /> Chốt kết quả
                  </Button>
                )}

                {canFinalizeAndPublish && cycle.status === 'RESULT_READY' && (
                  <Button
                    type="button"
                    onClick={() => {
                      setCapacityError(null);
                      setStatusTarget('PUBLISHED');
                    }}
                    className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
                  >
                    <CheckCircle2 className="mr-1.5 size-4" /> Công bố kết quả
                  </Button>
                )}

                {canDeleteCycle && ['DRAFT', 'CLOSED', 'CANCELLED'].includes(cycle.status) && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setDeleteAdminReason('');
                      setIsDeleteModalOpen(true);
                    }}
                    className="text-rose-700 border-rose-200 hover:bg-rose-50"
                  >
                    <Trash2 className="mr-1.5 size-4" /> Xóa đợt
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Info Grid: Timeline & Parameters */}
        <div className="grid gap-6 md:grid-cols-2">
          {/* Timeline Card */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <h2 className="flex items-center gap-2 text-sm font-bold tracking-wider text-[#002b6b] uppercase">
              <Clock className="size-4" /> Tiến độ thời gian
            </h2>
            <div className="mt-4 space-y-3.5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 text-xs">
                <span className="text-slate-500">Bắt đầu nhận hồ sơ:</span>
                <span className="font-semibold text-slate-900">
                  {formatDateTime(cycle.applicationStartAt)}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 text-xs">
                <span className="text-slate-500">Kết thúc nhận hồ sơ:</span>
                <span className="font-semibold text-slate-900">
                  {formatDateTime(cycle.applicationEndAt)}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 text-xs">
                <span className="text-slate-500">Bắt đầu xét duyệt / chấm điểm:</span>
                <span className="font-semibold text-slate-900">
                  {formatDateTime(cycle.reviewStartAt)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Kết thúc xét duyệt:</span>
                <span className="font-semibold text-slate-900">
                  {formatDateTime(cycle.reviewEndAt)}
                </span>
              </div>
            </div>
          </div>

          {/* Configuration Card */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <h2 className="flex items-center gap-2 text-sm font-bold tracking-wider text-[#002b6b] uppercase">
              <GraduationCap className="size-4" /> Chỉ tiêu & Điều kiện
            </h2>
            <div className="mt-4 space-y-3.5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 text-xs">
                <span className="text-slate-500">Chỉ tiêu xét tuyển:</span>
                <span className="font-semibold text-slate-900">
                  {cycle.quota ? `${cycle.quota} sinh viên` : 'Không giới hạn'}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 text-xs">
                <span className="text-slate-500">Điểm sàn tối thiểu:</span>
                <span className="font-semibold text-slate-900">
                  {cycle.minimumRequiredScore
                    ? `${cycle.minimumRequiredScore} điểm`
                    : 'Không áp dụng'}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 text-xs">
                <span className="text-slate-500">Đối tượng sinh viên (Thông tin):</span>
                <span className="font-semibold text-slate-900">
                  Sinh viên năm thứ {cycle.eligibleUniversityYear ?? 1}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">Cho phép nộp hồ sơ giấy:</span>
                <span className="font-semibold text-slate-900">
                  {cycle.allowPaperSubmission ? (
                    <span className="font-bold text-emerald-700">✓ Có tiếp nhận tại Khoa</span>
                  ) : (
                    <span className="text-slate-500">✕ Chỉ nộp trực tuyến</span>
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Applications Section */}
        <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Users className="size-5 text-[#002b6b]" />
                Danh sách hồ sơ ứng tuyển ({applications.length})
              </h2>
              <p className="text-xs text-slate-500">
                Các hồ sơ sinh viên nộp trực tuyến hoặc nộp bản giấy tại Khoa trong đợt này
              </p>
            </div>

            {cycle.allowPaperSubmission && hasUpdatePermission && (
              <Button
                type="button"
                onClick={() => setIsPaperDialogOpen(true)}
                className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
              >
                <UserPlus className="mr-1.5 size-4" /> Tiếp nhận hồ sơ giấy (Nhập hộ)
              </Button>
            )}
          </div>

          {/* Applications Table */}
          {applicationsQuery.isLoading ? (
            <div className="py-8 text-center text-xs text-slate-500">
              Đang tải danh sách hồ sơ...
            </div>
          ) : applications.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center">
              <FileText className="mx-auto size-8 text-slate-400" />
              <p className="mt-2 text-sm font-semibold text-slate-700">
                Chưa có hồ sơ nào trong đợt này
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Khi sinh viên nộp đơn trực tuyến hoặc cán bộ ghi nhận đơn giấy, danh sách sẽ hiển
                thị tại đây.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-bold tracking-wider text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">STT</th>
                    <th className="px-4 py-3">Mã SV / Thí sinh</th>
                    <th className="px-4 py-3">Hình thức nộp</th>
                    <th className="px-4 py-3">Thời điểm nộp</th>
                    <th className="px-4 py-3">Trạng thái bản giấy</th>
                    <th className="px-4 py-3">Trạng thái hồ sơ</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {applications.map((app, idx) => (
                    <tr key={app.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-4 py-3 font-semibold text-slate-500">{idx + 1}</td>
                      <td className="px-4 py-3 font-mono font-bold text-slate-900">
                        {app.studentId}
                      </td>
                      <td className="px-4 py-3">
                        {app.submissionMethod === 'PAPER' ? (
                          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                            Hồ sơ giấy
                          </span>
                        ) : (
                          <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-800">
                            Trực tuyến
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {formatDateTime(app.submittedAt)}
                      </td>
                      <td className="px-4 py-3">
                        {app.submissionMethod === 'PAPER' ? (
                          app.paperReceivedAt ? (
                            <span className="flex items-center gap-1 font-bold text-emerald-700">
                              <CheckCircle2 className="size-3.5" /> Đã nhận (
                              {formatDateTime(app.paperReceivedAt)})
                            </span>
                          ) : (
                            <span className="font-bold text-amber-700">Chờ nộp bản giấy</span>
                          )
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 font-bold text-slate-700">
                          {app.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {app.submissionMethod === 'PAPER' &&
                          !app.paperReceivedAt &&
                          hasUpdatePermission && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setConfirmApp(app)}
                              className="h-8 border-amber-300 bg-amber-50 text-xs text-amber-900 hover:bg-amber-100"
                            >
                              <CheckCircle2 className="mr-1 size-3.5" /> Xác nhận nhận giấy
                            </Button>
                          )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Paper application recording dialog */}
        <PaperApplicationDialog
          cycleId={cycleId}
          cycleName={cycle.name}
          isOpen={isPaperDialogOpen}
          onClose={() => setIsPaperDialogOpen(false)}
        />

        {/* Paper Receipt Confirmation Modal */}
        {confirmApp && (
          <div
            role="dialog"
            aria-modal="true"
            className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-[#191c1e]/50 p-4 backdrop-blur-xs"
            onClick={() => setConfirmApp(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-in zoom-in-95 w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
            >
              <h3 className="text-base font-bold text-slate-900">
                Xác nhận đã nhận Đơn xin xét tuyển bản giấy
              </h3>
              <p className="text-xs leading-relaxed text-slate-600">
                Xác nhận thí sinh{' '}
                <strong className="font-mono text-slate-900">{confirmApp.studentId}</strong> đã nộp
                bản cứng đơn xin xét tuyển tại Văn phòng Khoa.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Tải lên bản scan đơn đã ký (Tùy chọn)
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50">
                    <UploadCloud className="size-3.5 text-[#002b6b]" />
                    <span>{confirmScanFile ? confirmScanFile.name : 'Chọn tệp scan'}</span>
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg"
                      onChange={handleConfirmScanUpload}
                      className="hidden"
                    />
                  </label>
                  {isUploadingScan && (
                    <LoaderCircle className="size-4 animate-spin text-[#002b6b]" />
                  )}
                  {confirmAttachmentId && (
                    <span className="text-xs font-semibold text-emerald-700">✓ Đã tải</span>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Ghi chú tiếp nhận
                </label>
                <input
                  type="text"
                  value={confirmNote}
                  onChange={(e) => setConfirmNote(e.target.value)}
                  placeholder="Ghi chú thêm..."
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#002b6b] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setConfirmApp(null)}
                  disabled={confirmPaperMutation.isPending || isUploadingScan}
                >
                  Hủy
                </Button>
                <Button
                  type="button"
                  onClick={() => void confirmPaperMutation.mutate()}
                  disabled={confirmPaperMutation.isPending || isUploadingScan}
                  className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
                >
                  {confirmPaperMutation.isPending ? 'Đang lưu...' : 'Xác nhận tiếp nhận'}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Status transition confirmation modal */}
        <ConfirmationModal
          isOpen={Boolean(statusTarget)}
          onClose={() => {
            setStatusTarget(null);
            setCapacityError(null);
          }}
          onConfirm={() => {
            if (statusTarget) {
              statusMutation.mutate(statusTarget);
            }
          }}
          isLoading={statusMutation.isPending}
          variant={statusTarget === 'CANCELLED' || capacityError ? 'danger' : 'warning'}
          title={
            statusTarget === 'OPEN'
              ? 'Mở nhận hồ sơ xét tuyển?'
              : statusTarget === 'CLOSED'
                ? 'Đóng nhận hồ sơ xét tuyển?'
                : statusTarget === 'UNDER_REVIEW'
                  ? 'Bắt đầu xét duyệt hồ sơ?'
                  : statusTarget === 'RESULT_READY'
                    ? 'Chốt kết quả xét tuyển?'
                    : statusTarget === 'PUBLISHED'
                      ? 'Công bố kết quả xét tuyển?'
                      : statusTarget === 'SCHEDULED'
                  ? 'Lên lịch mở đợt xét tuyển?'
                  : 'Hủy đợt xét tuyển này?'
          }
          description={
            statusTarget === 'OPEN'
              ? 'Khi mở đợt, sinh viên đủ điều kiện sẽ có thể đăng ký và nộp hồ sơ xét tuyển.'
              : statusTarget === 'CLOSED'
                ? 'Khi đóng đợt, sinh viên sẽ không thể nộp thêm hồ sơ hoặc chỉnh sửa hồ sơ nữa.'
              : statusTarget === 'UNDER_REVIEW'
                ? 'Hồ sơ đã duyệt có thể được chốt kết quả trúng tuyển.'
                : statusTarget === 'RESULT_READY'
                  ? 'Sau khi chốt, kết quả duyệt sẽ được khóa cố định. Bạn có thể công bố kết quả chính thức.'
                  : statusTarget === 'PUBLISHED'
                    ? 'Sinh viên trúng tuyển sẽ được ghi nhận và tự động xếp vào các lớp KSTN còn chỗ.'
                    : statusTarget === 'CANCELLED'
                  ? 'Đợt xét tuyển sẽ bị hủy bỏ và không thể mở lại.'
                  : 'Đợt xét tuyển sẽ chuyển sang trạng thái đã lên lịch.'
          }
          confirmText="Xác nhận thay đổi"
        >
          {capacityError && (
            <div className="mt-3 space-y-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
              <div className="flex items-start gap-2 font-semibold">
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
                <span>{capacityError.message}</span>
              </div>
              {cycle?.programId && (
                <div className="pt-1">
                  <Link
                    href={`/dashboard/programs/${cycle.programId}`}
                    className="inline-flex items-center gap-1.5 font-bold text-[#002b6b] hover:underline"
                  >
                    <span>Đi đến trang Chương trình để cấu hình lớp / sĩ số</span> &rarr;
                  </Link>
                </div>
              )}
            </div>
          )}

          {!capacityError && statusTarget === 'RESULT_READY' && unresolvedAppsCount > 0 && (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              <p>
                Hiện có <strong>{unresolvedAppsCount}</strong> hồ sơ chưa có quyết định Đạt hoặc Không đạt. Khi chốt kết quả, các hồ sơ này sẽ tự động chuyển thành <strong>Không đạt</strong>.
              </p>
            </div>
          )}
        </ConfirmationModal>

        {/* Delete cycle confirmation modal */}
        <ConfirmationModal
          isOpen={isDeleteModalOpen}
          onClose={() => {
            setIsDeleteModalOpen(false);
            setDeleteAdminReason('');
          }}
          onConfirm={() => {
            if (isSystemAdmin && !deleteAdminReason.trim()) {
              notification.error('Vui lòng nhập lý do xóa.');
              return;
            }
            deleteMutation.mutate(isSystemAdmin ? deleteAdminReason.trim() : undefined);
          }}
          isLoading={deleteMutation.isPending}
          variant="danger"
          title="Xóa đợt xét tuyển?"
          description={`Bạn có chắc chắn muốn xóa đợt xét tuyển "${cycle.name}"? Thao tác này không thể hoàn tác.`}
          confirmText="Xác nhận xóa"
        >
          <div className="space-y-3 pt-2">
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/80 p-3.5 text-xs text-amber-900">
              <p className="font-semibold">
                {applications.length > 0
                  ? `Đợt xét tuyển này hiện có ${applications.length} hồ sơ sẽ bị xóa cùng với đợt.`
                  : 'Đợt xét tuyển này hiện chưa có hồ sơ nào.'}
              </p>
              <p className="mt-1 leading-relaxed text-amber-800">
                Thành tích gốc và minh chứng của sinh viên vẫn được bảo lưu an toàn trong hệ thống, nhưng sinh viên sẽ phải nộp lại hồ sơ mới nếu tham gia xét tuyển đợt khác.
              </p>
            </div>

            {isSystemAdmin && (
              <div className="space-y-1.5">
                <label
                  htmlFor="delete-cycle-admin-reason"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Lý do xóa (bắt buộc đối với Quản trị hệ thống) <span className="text-rose-600">*</span>
                </label>
                <textarea
                  id="delete-cycle-admin-reason"
                  rows={3}
                  value={deleteAdminReason}
                  onChange={(e) => setDeleteAdminReason(e.target.value)}
                  placeholder="Nhập lý do xóa đợt xét tuyển..."
                  className="w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#002b6b] focus:outline-none focus:ring-1 focus:ring-[#002b6b]"
                />
              </div>
            )}
          </div>
        </ConfirmationModal>

        {/* Edit / Extension Modal */}
        {isEditDialogOpen && (
          <div
            role="dialog"
            aria-modal="true"
            className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-[#191c1e]/50 p-4 backdrop-blur-xs"
            onClick={() => setIsEditDialogOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-in zoom-in-95 w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
            >
              <h3 className="text-base font-bold text-slate-900">
                Gia hạn thời gian / Chỉnh sửa đợt xét tuyển
              </h3>
              <p className="text-xs text-slate-600">
                Đối với đợt đang mở, bạn có thể gia hạn thời gian nhận hồ sơ (muộn hơn hiện tại),
                cập nhật chỉ tiêu tuyển hoặc mô tả.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Thời hạn kết thúc nhận hồ sơ mới
                </label>
                <input
                  type="datetime-local"
                  value={editApplicationEndAt}
                  onChange={(e) => setEditApplicationEndAt(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#002b6b] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Chỉ tiêu (SV)</label>
                <input
                  type="number"
                  min={1}
                  value={editQuota}
                  onChange={(e) => setEditQuota(e.target.value)}
                  placeholder="Để trống nếu không giới hạn"
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#002b6b] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Mô tả / Ghi chú
                </label>
                <textarea
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  rows={3}
                  className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-xs focus:border-[#002b6b] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditDialogOpen(false)}
                  disabled={editMutation.isPending}
                >
                  Hủy
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    editMutation.mutate({
                      applicationEndAt: editApplicationEndAt
                        ? new Date(editApplicationEndAt).toISOString()
                        : undefined,
                      description: editDescription.trim() || undefined,
                      quota: editQuota ? Number(editQuota) : undefined,
                    });
                  }}
                  disabled={editMutation.isPending}
                  className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
                >
                  {editMutation.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
