'use client';

import {
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Edit3,
  GraduationCap,
  LoaderCircle,
  MoreHorizontal,
  Pause,
  Play,
  PlusCircle,
  ShieldCheck,
  StopCircle,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { BreadcrumbBack } from '@/components/ui/breadcrumb-back';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { AdmissionCycleDetailVM } from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-admission-cycle-detail';

interface CycleDetailHeaderProps {
  vm: AdmissionCycleDetailVM;
}

// Header trang chi tiết đợt xét duyệt theo chuẩn Google Workspace / Drive M3
export function CycleDetailHeader({ vm }: CycleDetailHeaderProps) {
  const router = useRouter();
  const {
    activeCriteriaVersion,
    canDeleteCycle,
    canEditCycle,
    canManageCycle,
    cycle,
    editMutation,
    handleCancelEdit,
    handleSaveEdit,
    hasUpdatePermission,
    intakePausedMutation,
    isEditing,
    primaryClass,
    proposalDetail,
    proposalStatus,
    setDeleteAdminReason,
    setIsDeleteModalOpen,
    setIsEditing,
    setIsEndModalOpen,
    setStatusTarget,
  } = vm;

  if (!cycle) {
    return null;
  }

  const scoringHref =
    cycle.scoringRuleSetId || activeCriteriaVersion?.scoringRuleSetId
      ? `/dashboard/scoring?ruleSetId=${cycle.scoringRuleSetId || activeCriteriaVersion?.scoringRuleSetId}${
          cycle.scoringRuleSetVersionId || activeCriteriaVersion?.id
            ? `&versionId=${cycle.scoringRuleSetVersionId || activeCriteriaVersion?.id}`
            : ''
        }`
      : '/dashboard/scoring';

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-4 sm:gap-3 sm:pb-5 dark:border-neutral-800">
      <BreadcrumbBack
        href="/dashboard/admission-cycles"
        parentLabel="Đợt xét tuyển"
        currentLabel={isEditing ? 'Chỉnh sửa' : 'Chi tiết'}
        backLabel="Quay lại danh sách đợt xét tuyển"
      />

      {isEditing ? (
        <div key="edit-mode-actions" className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          <Button
            type="button"
            variant="drive-outline"
            shape="pill"
            disabled={editMutation.isPending}
            onClick={handleCancelEdit}
            className="h-9 px-3 text-xs font-semibold sm:h-10 sm:px-5 sm:text-sm"
          >
            Hủy
          </Button>
          <Button
            variant="drive-primary"
            shape="pill"
            type="button"
            disabled={editMutation.isPending}
            onClick={() => {
              const formEl = document.getElementById('detail-cycle-form') as HTMLFormElement | null;
              if (formEl && !formEl.reportValidity()) {
                return;
              }
              handleSaveEdit();
            }}
            className="h-9 px-3.5 text-xs font-medium shadow-xs sm:h-10 sm:px-6 sm:text-sm"
          >
            {editMutation.isPending && (
              <LoaderCircle className="mr-1.5 size-3.5 animate-spin sm:mr-2 sm:size-4" />
            )}
            {editMutation.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}
          </Button>
        </div>
      ) : (
        <div
          key="view-mode-actions"
          className="flex shrink-0 flex-wrap items-center gap-2 sm:gap-2.5"
        >
          {/* Huy hiệu trạng thái quy trình đề xuất trúng tuyển */}
          {proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' && (
            <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-amber-200/90 bg-amber-50 px-3.5 text-xs font-semibold text-amber-800">
              <Clock className="size-3.5 text-amber-600" />
              Đã trình P. Đào tạo
            </span>
          )}
          {proposalStatus === 'SUBMITTED_TO_RECTOR' && (
            <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-indigo-200/90 bg-indigo-50 px-3.5 text-xs font-semibold text-indigo-800 dark:border-indigo-800/70 dark:bg-indigo-950/50 dark:text-indigo-200">
              <Clock className="size-3.5 text-indigo-600 dark:text-indigo-300" />
              Đã trình BGH
            </span>
          )}
          {proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN' && (
            <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-purple-200/90 bg-purple-50 px-3.5 text-xs font-semibold text-purple-800 dark:border-purple-800/70 dark:bg-purple-950/50 dark:text-purple-200">
              <Clock className="size-3.5 text-purple-600 dark:text-purple-300" />
              Chờ PĐT trả kết quả
            </span>
          )}
          {proposalStatus === 'APPROVED_BY_RECTOR' &&
            !proposalDetail?.proposal?.publishedAt &&
            proposalDetail?.proposal?.rectorDecisionNo && (
              <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-800">
                <ShieldCheck className="size-3.5 text-emerald-600" />
                BGH đã duyệt ({proposalDetail.proposal.rectorDecisionNo})
              </span>
            )}
          {proposalDetail?.proposal?.publishedAt && (
            <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-100 px-3.5 text-xs font-bold text-emerald-900">
              <CheckCircle2 className="size-3.5 text-emerald-700" />
              Đã công bố trúng tuyển
            </span>
          )}

          {/* Nút hành động chính theo vòng đời đợt */}
          {hasUpdatePermission && cycle.status === 'DRAFT' && (
            <Button
              type="button"
              variant="drive-primary"
              shape="pill"
              size="pill-sm"
              onClick={() => setStatusTarget('IN_PROGRESS')}
              className="h-9 px-3.5 shadow-xs sm:h-10 sm:px-5 sm:text-sm"
            >
              <Play className="size-3.5 fill-current sm:size-4" />
              <span>Bắt đầu đợt</span>
            </Button>
          )}

          {canManageCycle && cycle.status === 'IN_PROGRESS' && (
            <Button
              type="button"
              variant="outline"
              shape="pill"
              size="pill-sm"
              onClick={() => setIsEndModalOpen(true)}
              className="h-9 border-rose-200/90 bg-rose-50/70 px-3.5 text-rose-700 shadow-2xs hover:bg-rose-100 hover:text-rose-800 sm:h-10 sm:px-4 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
            >
              <StopCircle className="size-3.5 text-rose-600 sm:size-4 dark:text-rose-400" />
              <span>Kết thúc đợt</span>
            </Button>
          )}

          {/* Nút Chỉnh sửa (chỉ khi DRAFT) */}
          {canEditCycle && (
            <Button
              type="button"
              variant="drive-outline-accent"
              shape="pill"
              onClick={() => setIsEditing(true)}
              className="h-9 px-3 text-xs font-semibold sm:h-10 sm:px-5 sm:text-sm"
              title="Chỉnh sửa thông tin đợt xét tuyển"
            >
              <Edit3 className="mr-1.5 size-3.5 sm:mr-2 sm:size-4" />
              <span>Chỉnh sửa</span>
            </Button>
          )}

          {/* Nút Đi đến lớp học */}
          {primaryClass && cycle.programId && (
            <Button
              nativeButton={false}
              render={
                <Link href={`/dashboard/programs/${cycle.programId}/classes/${primaryClass.id}`} />
              }
              variant="drive-outline"
              shape="pill"
              size="pill-sm"
              className="h-9 px-3.5 shadow-2xs sm:h-10 sm:px-4 sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
            >
              <GraduationCap className="size-3.5 text-slate-600 sm:size-4 dark:text-neutral-300" />
              <span>Đi đến lớp học</span>
            </Button>
          )}

          {/* Menu Thao tác */}
          <DropdownMenu>
            <DropdownMenuTrigger
              type="button"
              aria-label="Menu thao tác"
              title="Menu thao tác"
              className="flex h-9 cursor-pointer items-center gap-1 rounded-full border border-slate-300/80 bg-white px-2.5 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 focus:outline-none sm:h-10 sm:gap-1.5 sm:px-4 sm:text-sm dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-700"
            >
              <MoreHorizontal className="size-4 text-slate-500 dark:text-neutral-400" />
              <span className="hidden min-[380px]:inline">Thao tác</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              side="bottom"
              align="end"
              className="w-60 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-md dark:border-neutral-700 dark:bg-[#1e1f20]"
            >
              {canManageCycle && cycle.status === 'IN_PROGRESS' && (
                <DropdownMenuItem
                  disabled={intakePausedMutation.isPending}
                  onClick={() => intakePausedMutation.mutate(!cycle.intakePaused)}
                  className="rounded-xl px-3 py-2 text-sm"
                >
                  {cycle.intakePaused ? (
                    <>
                      <Play className="size-4 text-blue-600" aria-hidden="true" />
                      <span className="font-medium text-blue-700 dark:text-blue-400">
                        Tiếp tục nhận hồ sơ
                      </span>
                    </>
                  ) : (
                    <>
                      <Pause className="size-4 text-amber-600" aria-hidden="true" />
                      <span className="font-medium text-amber-700 dark:text-amber-400">
                        Tạm dừng nhận hồ sơ
                      </span>
                    </>
                  )}
                </DropdownMenuItem>
              )}

              {cycle.programId && (
                <DropdownMenuItem
                  onClick={() => router.push(`/dashboard/programs/${cycle.programId}`)}
                  className="rounded-xl px-3 py-2 text-sm"
                >
                  <GraduationCap className="size-4 text-slate-500" aria-hidden="true" />
                  <span>Xem chương trình KSTN</span>
                </DropdownMenuItem>
              )}

              <DropdownMenuItem
                onClick={() => router.push(scoringHref)}
                className="rounded-xl px-3 py-2 text-sm"
              >
                <BookOpenCheck className="text-drive-blue size-4" aria-hidden="true" />
                <span>Quản lý bộ tiêu chí</span>
              </DropdownMenuItem>

              {canManageCycle &&
                cycle.status === 'ENDED' &&
                (cycle.type === 'PROMOTION' || cycle.type === 'COMPLETION') && (
                  <DropdownMenuItem
                    onClick={() =>
                      router.push(
                        `/dashboard/admission-cycles/new?programId=${cycle.programId}&sourceCycleId=${cycle.id}&type=${cycle.type}`,
                      )
                    }
                    className="rounded-xl px-3 py-2 text-sm"
                  >
                    <PlusCircle className="size-4 text-blue-600" aria-hidden="true" />
                    <span>Tạo đợt xét bổ sung</span>
                  </DropdownMenuItem>
                )}

              {canDeleteCycle && cycle.status !== 'IN_PROGRESS' && (
                <>
                  <DropdownMenuSeparator className="my-1 border-slate-100 dark:border-neutral-800" />
                  <DropdownMenuItem
                    destructive
                    onClick={() => {
                      setDeleteAdminReason('');
                      setIsDeleteModalOpen(true);
                    }}
                    className="rounded-xl px-3 py-2 text-sm text-rose-600"
                  >
                    <Trash2 className="size-4 shrink-0 text-rose-600" aria-hidden="true" />
                    <span>Xóa đợt xét tuyển</span>
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </div>
  );
}
