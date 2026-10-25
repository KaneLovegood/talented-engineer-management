'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit, Eye, FileCheck2, FileText, FileUser, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { PageHeader } from '@/components/ui/page-header';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { withdrawApplication } from '@/features/achievements/api/achievements.api';
import { StudentApplicationStepper } from '@/features/achievements/components/student-application-stepper';
import {
  achievementQueryKeys,
  admissionCyclesQueryOptions,
  myAchievementsQueryOptions,
  myApplicationsQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import { resolveStudentApplicationTarget } from '@/features/achievements/lib/student-application-target';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';
import { formatDate } from '@/lib/utils';

const studentStatusDisplay: Record<string, { label: string; className: string }> = {
  PENDING: {
    label: 'Chờ duyệt',
    className: 'border-accent-line bg-accent-soft text-accent border',
  },
  APPROVED: {
    label: 'Đã duyệt',
    className: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  },
  CLASS_ASSIGNED: {
    label: 'Đã duyệt',
    className: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  },
  CONTINUED: {
    label: 'Đã duyệt',
    className: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  },
  COMPLETED: {
    label: 'Đã duyệt',
    className: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  },
  REJECTED: {
    label: 'Bị từ chối',
    className: 'bg-rose-50 text-rose-800 border border-rose-200',
  },
  NEEDS_SUPPLEMENT: {
    label: 'Cần bổ sung',
    className: 'bg-orange-50 text-orange-800 border border-orange-200',
  },
  DRAFT: {
    label: 'Bản nháp',
    className: 'bg-slate-100 text-slate-700 border border-slate-200',
  },
};

export function StudentApplicationsView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user } = useRbac();
  const cycleIdParam = searchParams.get('cycleId');
  const idParam = searchParams.get('id');

  // Queries for student applications, cycles, achievements
  const { data: applications = [], isPending: isPendingApps } = useQuery(
    myApplicationsQueryOptions(),
  );

  const { data: cycles = [] } = useQuery(admissionCyclesQueryOptions());

  const { data: achievements = [] } = useQuery({
    ...myAchievementsQueryOptions(true),
  });
  const target = resolveStudentApplicationTarget({
    applications,
    cycleId: cycleIdParam,
    id: idParam,
    isPending: isPendingApps,
  });

  const [withdrawTargetCycleId, setWithdrawTargetCycleId] = useState<string | null>(null);

  const withdrawDraftMutation = useMutation({
    mutationFn: (targetCycleId: string) => withdrawApplication(targetCycleId),
    onSuccess: async (_, targetCycleId) => {
      if (typeof window !== 'undefined') {
        try {
          if (user?.id) {
            localStorage.removeItem(`kstn_app_draft_${targetCycleId}_${user.id}`);
          }
          localStorage.removeItem(`kstn_app_draft_${targetCycleId}_anon`);
        } catch {}
      }
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: achievementQueryKeys.applications(),
        }),
        queryClient.invalidateQueries({
          queryKey: achievementQueryKeys.currentApplication(targetCycleId),
        }),
      ]);
      notification.success('Đã hủy bản nháp hồ sơ xét tuyển.');
      setWithdrawTargetCycleId(null);
    },
    onError: (error) => {
      notification.error(
        getApiErrorMessage(error, { fallback: 'Không thể hủy bản nháp. Vui lòng thử lại sau.' }),
      );
    },
  });

  const handleBackToList = () => {
    router.push('/dashboard/applications');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // IN-PAGE DETAILED VIEW FOR SELECTED APPLICATION
  if (target.kind === 'CURRENT' || target.kind === 'HISTORY') {
    return (
      <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-(--sidebar-width)">
        <div className="mx-auto max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
          <StudentApplicationStepper
            key={target.kind === 'HISTORY' ? target.applicationId : `current:${target.cycleId}`}
            applicationId={target.kind === 'HISTORY' ? target.applicationId : undefined}
            cycleId={target.cycleId}
            achievements={achievements}
            initialTab="APPLY_STEPPER"
            backButton={<BackButton onClick={handleBackToList} title="Quay lại danh sách hồ sơ" />}
            onApplicationChanged={async () => {
              await queryClient.invalidateQueries({
                queryKey: achievementQueryKeys.applications(),
              });
            }}
          />
        </div>
      </main>
    );
  }

  if (target.kind === 'NOT_FOUND') {
    return (
      <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-(--sidebar-width)">
        <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
          <div className="rounded-xl border border-rose-200 bg-white p-6 shadow-xs">
            <h1 className="font-[family-name:var(--font-hanken)] text-xl font-bold text-slate-900">
              Không tìm thấy hồ sơ
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Hồ sơ không tồn tại hoặc bạn không có quyền truy cập hồ sơ này.
            </p>
            <Button type="button" variant="outline" className="mt-4" onClick={handleBackToList}>
              Quay lại danh sách
            </Button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="bg-bg text-fg flex min-h-dvh flex-col pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-(--sidebar-width)">
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Page Header */}
        <PageHeader
          icon={FileUser}
          title="Hồ sơ xét tuyển"
          subtitle="Theo dõi chi tiết các hồ sơ đăng ký chương trình Kỹ sư tài năng, tiến độ thẩm định minh chứng và điểm số đánh giá từ Hội đồng."
          actions={
            <Link
              href="/dashboard/cycles"
              title="Nộp hồ sơ xét tuyển mới"
              aria-label="Nộp hồ sơ xét tuyển mới"
              className="text-accent hover:text-accent-strong inline-flex items-center gap-1.5 text-xs font-semibold transition-colors hover:underline"
            >
              <FileCheck2 className="size-4" />
              <span>Nộp hồ sơ xét tuyển mới</span>
            </Link>
          }
        />

        {/* Applications List Table */}
        <section className="border-line-strong/40 flex flex-1 flex-col overflow-hidden rounded-2xl border bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)]">
          <div className="flex flex-1 flex-col overflow-x-auto">
            <table className="h-full w-full min-w-[850px] border-collapse text-left">
              <thead className="bg-bg text-fg-muted border-b border-slate-200 text-[11px] font-bold tracking-[0.05em] uppercase">
                <tr>
                  <th className="w-12 px-4 py-3.5 text-center">STT</th>
                  <th className="min-w-[240px] px-4 py-3.5">Đợt xét tuyển & Chương trình</th>
                  <th className="w-40 px-4 py-3.5">Ngày nộp</th>
                  <th className="w-32 px-4 py-3.5 text-center">Điểm đánh giá</th>
                  <th className="w-36 px-4 py-3.5 text-center">Trạng thái</th>
                  <th className="w-36 px-4 py-3.5 text-center">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-line-strong/20 h-full divide-y text-xs">
                {isPendingApps ? (
                  <TableRowsSkeleton columns={6} rows={4} />
                ) : applications.length === 0 ? (
                  <tr className="h-full">
                    <td colSpan={6} className="h-full px-4 py-16 text-center align-middle">
                      <div className="mx-auto max-w-md">
                        <div className="text-accent mx-auto flex size-16 items-center justify-center rounded-2xl bg-blue-50 ring-8 ring-blue-50/50">
                          <FileText className="size-7" />
                        </div>
                        <h3 className="mt-4 text-base font-bold text-slate-800">
                          Bạn chưa có hồ sơ xét tuyển nào
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-slate-500">
                          Hiện tại bạn chưa nộp hồ sơ đăng ký xét tuyển lớp Kỹ sư Tài năng. Hãy truy
                          cập trang Đợt xét tuyển để theo dõi các đợt đang mở và nộp hồ sơ.
                        </p>
                        <div className="mt-5">
                          <Link href="/dashboard/cycles">
                            <Button className="bg-accent hover:bg-accent-strong h-9 px-4 text-xs font-semibold text-white shadow-xs">
                              <FileCheck2 className="mr-1.5 size-3.5" /> Xem các đợt xét tuyển đang
                              mở
                            </Button>
                          </Link>
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  applications.map((app, idx) => {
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

                    const statusInfo = studentStatusDisplay[app.status] || {
                      label: app.status,
                      className: 'bg-slate-100 text-slate-700 border border-slate-200',
                    };

                    const hasScore =
                      (app.status === 'APPROVED' ||
                        app.status === 'CLASS_ASSIGNED' ||
                        app.status === 'CONTINUED' ||
                        app.status === 'COMPLETED') &&
                      app.totalScore !== undefined &&
                      app.totalScore !== null &&
                      !isNaN(Number(app.totalScore));

                    return (
                      <tr key={app.id || `${app.cycleId}-${idx}`} className="bg-surface">
                        <td className="px-4 py-3.5 text-center text-slate-500">{idx + 1}</td>
                        <td className="px-4 py-3.5">
                          <div className="text-sm font-bold text-slate-900">{cycleTitle}</div>
                          <span className="text-accent mt-0.5 block text-[11px] font-medium">
                            {progTitle} {facultyTitle ? `• ${facultyTitle}` : ''}
                          </span>
                          {app.attemptNumber > 1 && (
                            <span className="mt-1 inline-block rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                              Lần xét tuyển {app.attemptNumber}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="text-xs font-semibold text-slate-500">
                            {app.submittedAt ? formatDate(app.submittedAt) : 'Bản nháp (chưa nộp)'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          {hasScore ? (
                            <span className="border-accent-line bg-accent-soft text-accent inline-block rounded-lg border px-2.5 py-1 font-mono text-xs font-bold">
                              {Number(app.totalScore).toFixed(2)}
                            </span>
                          ) : (
                            <span className="font-mono text-slate-400">--</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusInfo.className}`}
                          >
                            {statusInfo.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          {app.status === 'DRAFT' ? (
                            <div className="flex items-center justify-center gap-1">
                              <SimpleTooltip content="Tiếp tục nộp hồ sơ">
                                <button
                                  type="button"
                                  onClick={() => {
                                    router.push(`/dashboard/applications?cycleId=${app.cycleId}`);
                                    window.scrollTo({ top: 0, behavior: 'smooth' });
                                  }}
                                  title="Tiếp tục nộp hồ sơ"
                                  aria-label="Tiếp tục nộp hồ sơ"
                                  className="text-accent hover:bg-accent/10 hover:text-accent-strong grid size-8 cursor-pointer place-items-center rounded-lg transition-colors"
                                >
                                  <Edit className="size-4" />
                                </button>
                              </SimpleTooltip>
                              <SimpleTooltip content="Hủy bản nháp này">
                                <button
                                  type="button"
                                  onClick={() => setWithdrawTargetCycleId(app.cycleId)}
                                  disabled={withdrawDraftMutation.isPending}
                                  title="Hủy bản nháp này"
                                  aria-label="Hủy bản nháp này"
                                  className="grid size-8 cursor-pointer place-items-center rounded-lg text-rose-500 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:pointer-events-none disabled:opacity-50"
                                >
                                  <Trash2 className="size-4" />
                                </button>
                              </SimpleTooltip>
                            </div>
                          ) : app.status === 'NEEDS_SUPPLEMENT' ? (
                            <div className="flex items-center justify-center gap-1">
                              <SimpleTooltip content="Bổ sung hồ sơ">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const targetId = app.id ?? app.cycleId;
                                    router.push(
                                      `/dashboard/applications?id=${targetId}&cycleId=${app.cycleId}`,
                                    );
                                    window.scrollTo({ top: 0, behavior: 'smooth' });
                                  }}
                                  title="Bổ sung hồ sơ"
                                  aria-label="Bổ sung hồ sơ"
                                  className="grid size-8 cursor-pointer place-items-center rounded-lg text-amber-600 transition-colors hover:bg-amber-50 hover:text-amber-700"
                                >
                                  <FileText className="size-4" />
                                </button>
                              </SimpleTooltip>
                            </div>
                          ) : (
                            <div className="flex items-center justify-center gap-1">
                              <SimpleTooltip content="Xem hồ sơ">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const targetId = app.id ?? app.cycleId;
                                    router.push(
                                      `/dashboard/applications?id=${targetId}&cycleId=${app.cycleId}`,
                                    );
                                    window.scrollTo({ top: 0, behavior: 'smooth' });
                                  }}
                                  title="Xem hồ sơ"
                                  aria-label="Xem hồ sơ"
                                  className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100"
                                >
                                  <Eye className="size-4" />
                                </button>
                              </SimpleTooltip>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Confirmation Modal for Withdrawing Draft */}
        <ConfirmationModal
          isOpen={Boolean(withdrawTargetCycleId)}
          onClose={() => setWithdrawTargetCycleId(null)}
          onConfirm={() => {
            if (withdrawTargetCycleId) {
              withdrawDraftMutation.mutate(withdrawTargetCycleId);
            }
          }}
          isLoading={withdrawDraftMutation.isPending}
          variant="destructive"
          title="Xác nhận hủy bản nháp hồ sơ"
          description="Bạn có chắc chắn muốn hủy bản nháp hồ sơ xét tuyển này không? Dữ liệu bạn đang điền cho đợt tuyển sinh này sẽ bị xóa. Các thành tích và minh chứng cá nhân trong kho của bạn vẫn được giữ nguyên an toàn."
          confirmText="Hủy bản nháp"
          cancelText="Giữ lại"
        />
      </div>
    </main>
  );
}
