'use client';

import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  GraduationCap,
  MoreHorizontal,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { memo } from 'react';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export type CycleTab = 'APPLICATIONS' | 'CRITERIA_APPRAISAL';

interface CycleApplicationsHeaderProps {
  cycle: any;
  cycleId: string;
  hasUpdatePermission: boolean;
  onOpenPaperDialog: () => void;
  primaryClass?: { id: string; name?: string } | null;
  program?: { name?: string } | null;
  proposalDetail: any;
  proposalStatus: string;
  totalCount?: number;
  onEndCycle?: () => void;
}

// Header trang đợt xét tuyển theo phong cách Google Drive Material 3
export const CycleApplicationsHeader = memo(function CycleApplicationsHeader({
  cycle,
  cycleId,
  hasUpdatePermission,
  onOpenPaperDialog,
  primaryClass,
  program,
  proposalDetail,
  proposalStatus,
  totalCount,
  onEndCycle,
}: CycleApplicationsHeaderProps) {
  const router = useRouter();

  return (
    <>
      {/* Page Header liền mạch chuẩn Google Drive */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <BackButton
            fallbackUrl="/dashboard/admission-cycles"
            title="Quay lại danh sách đợt xét tuyển"
          />
          <div
            aria-hidden="true"
            className="text-accent bg-accent-soft/60 flex size-9 shrink-0 items-center justify-center rounded-xl shadow-2xs"
          >
            <Users className="size-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-neutral-100">
                Hồ sơ xét tuyển
              </h1>
              {typeof totalCount === 'number' && (
                <span
                  title={`${totalCount} hồ sơ`}
                  className="bg-accent-soft text-accent inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-2 font-mono text-xs font-bold"
                >
                  {totalCount}
                </span>
              )}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-neutral-400">
              <span>{cycle.name}</span>
              {cycle.programId && (
                <>
                  <span className="text-slate-300 dark:text-neutral-600">•</span>
                  <Link
                    href={`/dashboard/programs/${cycle.programId}`}
                    className="text-accent hover:text-accent-strong inline-flex items-center gap-1 font-semibold hover:underline"
                  >
                    <GraduationCap className="size-3.5" />
                    <span>
                      {program?.name ? `Chương trình ${program.name}` : 'Xem chương trình KSTN'}
                    </span>
                    <ExternalLink className="size-3" />
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {/* Workflow: Trình Phòng Đào tạo / Trạng thái duyệt */}
          {proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/90 bg-amber-50 px-3.5 py-1 text-xs font-semibold text-amber-800">
              <Clock className="size-3.5 text-amber-600" />
              Đã trình P. Đào tạo
            </span>
          )}

          {proposalStatus === 'SUBMITTED_TO_RECTOR' && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/90 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-800">
              <Clock className="size-3.5 text-indigo-600" />
              Đã trình BGH
            </span>
          )}

          {proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN' && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-200/90 bg-purple-50 px-3.5 py-1 text-xs font-semibold text-purple-800">
              <Clock className="size-3.5 text-purple-600" />
              Chờ PĐT trả kết quả
            </span>
          )}

          {proposalStatus === 'APPROVED_BY_RECTOR' &&
            !proposalDetail?.proposal?.publishedAt &&
            proposalDetail?.proposal?.rectorDecisionNo && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-800">
                <ShieldCheck className="size-3.5 text-emerald-600" />
                BGH đã duyệt ({proposalDetail.proposal.rectorDecisionNo})
              </span>
            )}

          {proposalDetail?.proposal?.publishedAt && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-100 px-3.5 py-1 text-xs font-bold text-emerald-900">
              <CheckCircle2 className="size-3.5 text-emerald-700" />
              Đã công bố trúng tuyển
            </span>
          )}

          {hasUpdatePermission && cycle?.status !== 'ENDED' && onEndCycle && (
            <Button
              type="button"
              variant="outline"
              shape="pill"
              size="pill-sm"
              onClick={onEndCycle}
              className="border-rose-200/90 bg-rose-50/70 px-3.5 text-rose-700 shadow-2xs hover:bg-rose-100 hover:text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
            >
              <CheckCircle2 className="size-3.5 text-rose-600 dark:text-rose-400" />
              <span>Kết thúc đợt</span>
            </Button>
          )}

          {primaryClass && cycle?.programId && (
            <Button
              nativeButton={false}
              render={
                <Link href={`/dashboard/programs/${cycle.programId}/classes/${primaryClass.id}`} />
              }
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              className="px-3.5 shadow-2xs dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
            >
              <GraduationCap className="size-3.5 text-slate-600 dark:text-neutral-300" />
              <span>Đi đến lớp học</span>
            </Button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger
              type="button"
              aria-label="Menu thao tác"
              title="Menu thao tác"
              className="flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-slate-300/80 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 focus:outline-none sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
            >
              <MoreHorizontal className="size-4 text-slate-500 dark:text-neutral-400" />
              <span>Thao tác</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              side="bottom"
              align="end"
              className="min-w-[220px] rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl dark:border-neutral-700 dark:bg-[#1e1f20]"
            >
              <DropdownMenuItem
                onClick={() => router.push(`/dashboard/admission-cycles/${cycleId}`)}
                className="rounded-xl px-3 py-2 text-xs sm:text-sm"
              >
                <Eye className="size-4" aria-hidden="true" />
                <span>Chi tiết đợt</span>
              </DropdownMenuItem>

              {primaryClass && cycle?.programId && (
                <DropdownMenuItem
                  onClick={() =>
                    router.push(`/dashboard/programs/${cycle.programId}/classes/${primaryClass.id}`)
                  }
                  className="rounded-xl px-3 py-2 text-xs sm:text-sm"
                >
                  <GraduationCap className="size-4" aria-hidden="true" />
                  <span>Đi đến lớp học</span>
                </DropdownMenuItem>
              )}

              {cycle.programId && (
                <DropdownMenuItem
                  onClick={() => router.push(`/dashboard/programs/${cycle.programId}`)}
                  className="rounded-xl px-3 py-2 text-xs sm:text-sm"
                >
                  <GraduationCap className="size-4" aria-hidden="true" />
                  <span>Xem chương trình KSTN</span>
                </DropdownMenuItem>
              )}

              {cycle.allowPaperSubmission && hasUpdatePermission && (
                <DropdownMenuItem
                  onClick={() => onOpenPaperDialog()}
                  className="rounded-xl px-3 py-2 text-xs sm:text-sm"
                >
                  <UserPlus className="size-4" aria-hidden="true" />
                  <span>Tiếp nhận hồ sơ giấy</span>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Banner chỉ đạo điều chỉnh của BGH khi bị từ chối */}
      {proposalStatus === 'REJECTED' && proposalDetail?.proposal?.rectorNotes && (
        <DismissibleNotice
          role="alert"
          dismissKey={proposalDetail.cycle?.id}
          className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <AlertCircle className="size-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <div>
            <strong>Ban Giám hiệu yêu cầu điều chỉnh danh sách:</strong>{' '}
            <span>&quot;{proposalDetail.proposal.rectorNotes}&quot;</span>
          </div>
        </DismissibleNotice>
      )}
    </>
  );
});
