'use client';

import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Edit3,
  GraduationCap,
  LoaderCircle,
  PlusCircle,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { BackButton } from '@/components/ui/back-button';
import { BreadcrumbBack } from '@/components/ui/breadcrumb-back';
import { Button } from '@/components/ui/button';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { AdmissionCycleDetailVM } from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-admission-cycle-detail';
import type { CycleDetailStage } from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-cycle-detail-stage';

interface CycleDetailHeaderProps {
  vm: AdmissionCycleDetailVM;
  stage?: CycleDetailStage;
  onBackToOverview?: () => void;
}

// Header trang chi tiết đợt xét duyệt theo chuẩn Google Workspace / Drive M3
export function CycleDetailHeader({
  vm,
  stage = 'overview',
  onBackToOverview,
}: CycleDetailHeaderProps) {
  const router = useRouter();
  const {
    canDeleteCycle,
    canEditCycle,
    canManageCycle,
    cycle,
    editMutation,
    handleCancelEdit,
    handleSaveEdit,
    hasUpdatePermission,
    isEditing,
    primaryClass,
    proposalDetail,
    proposalStatus,
    setDeleteAdminReason,
    setIsDeleteModalOpen,
    setIsEditing,
  } = vm;

  if (!cycle) {
    return null;
  }

  const isEnded = cycle.status === 'ENDED' || cycle.status === 'PUBLISHED';
  const canDeleteNow = canDeleteCycle && cycle.status !== 'IN_PROGRESS';
  const canCreateSupplementary =
    canManageCycle && isEnded && (cycle.type === 'PROMOTION' || cycle.type === 'COMPLETION');

  const isApplicationsStage = stage === 'applications' && !isEditing;

  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 pb-3 sm:gap-3 dark:border-neutral-800">
      {isApplicationsStage && onBackToOverview ? (
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <BackButton
            onClick={onBackToOverview}
            title="Quay lại thông tin chi tiết đợt"
            className="size-10"
          />
          <nav
            aria-label="Breadcrumb"
            className="hidden min-w-0 items-center gap-2 text-sm font-medium text-slate-500 sm:flex"
          >
            <Link
              href="/dashboard/admission-cycles"
              className="hover:text-drive-blue focus-visible:outline-drive-blue shrink-0 rounded-sm px-1 py-0.5 transition-colors focus-visible:outline-2"
            >
              Đợt xét tuyển
            </Link>
            <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-slate-400" />
            <button
              type="button"
              onClick={onBackToOverview}
              title={`Quay lại chi tiết: ${cycle.name}`}
              className="hover:text-drive-blue focus-visible:outline-drive-blue shrink-0 cursor-pointer rounded-sm px-1 py-0.5 transition-colors focus-visible:outline-2"
            >
              Chi tiết
            </button>
            <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-slate-400" />
            <span
              aria-current="page"
              className="shrink-0 px-1 py-0.5 font-semibold text-slate-800 dark:text-neutral-100"
            >
              Hồ sơ xét tuyển
            </span>
          </nav>
        </div>
      ) : (
        <BreadcrumbBack
          href="/dashboard/admission-cycles"
          parentLabel="Đợt xét tuyển"
          currentLabel={isEditing ? 'Chỉnh sửa' : 'Chi tiết'}
          backLabel="Quay lại danh sách đợt xét tuyển"
        />
      )}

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

          {/* Các nút thao tác thiết yếu hiển thị trực tiếp */}
          {primaryClass && cycle.programId && (
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill"
              onClick={() =>
                router.push(`/dashboard/programs/${cycle.programId}/classes/${primaryClass.id}`)
              }
              title={`Xem lớp học KSTN (${primaryClass.code})`}
            >
              <GraduationCap className="size-3.5 sm:size-4" />
              <span>Lớp KSTN</span>
            </Button>
          )}

          {canCreateSupplementary && (
            <Button
              type="button"
              variant="drive-primary"
              shape="pill"
              size="pill"
              onClick={() =>
                router.push(
                  `/dashboard/admission-cycles/new?programId=${cycle.programId}&sourceCycleId=${cycle.id}&type=${cycle.type}`,
                )
              }
              title="Mở đợt xét bổ sung mới từ đợt đã kết thúc này"
            >
              <PlusCircle className="size-3.5 sm:size-4" />
              <span>Tạo đợt xét bổ sung</span>
            </Button>
          )}

          {hasUpdatePermission &&
            (canEditCycle ? (
              <Button
                type="button"
                variant="drive-outline-accent"
                shape="pill"
                size="pill"
                onClick={() => setIsEditing(true)}
                title={
                  cycle.status === 'IN_PROGRESS'
                    ? 'Chỉnh sửa mô tả đợt xét tuyển'
                    : 'Chỉnh sửa thông tin đợt xét tuyển'
                }
              >
                <Edit3 className="size-3.5 sm:size-4" />
                <span>Chỉnh sửa</span>
              </Button>
            ) : (
              <SimpleTooltip content="Không thể chỉnh sửa đợt đã kết thúc hoặc quá hạn">
                <span className="inline-flex">
                  <Button type="button" variant="drive-outline" shape="pill" size="pill" disabled>
                    <Edit3 className="size-3.5 sm:size-4" />
                    <span>Chỉnh sửa</span>
                  </Button>
                </span>
              </SimpleTooltip>
            ))}

          {!isApplicationsStage &&
            canDeleteCycle &&
            (canDeleteNow ? (
              <Button
                type="button"
                variant="destructive"
                shape="pill"
                size="pill"
                onClick={() => {
                  setDeleteAdminReason('');
                  setIsDeleteModalOpen(true);
                }}
                title="Xóa đợt xét tuyển"
              >
                <Trash2 className="size-3.5 sm:size-4" />
                <span>Xóa</span>
              </Button>
            ) : (
              <SimpleTooltip content="Kết thúc đợt trước khi xóa">
                <span className="inline-flex">
                  <Button type="button" variant="destructive" shape="pill" size="pill" disabled>
                    <Trash2 className="size-3.5 sm:size-4" />
                    <span>Xóa</span>
                  </Button>
                </span>
              </SimpleTooltip>
            ))}
        </div>
      )}
    </div>
  );
}
