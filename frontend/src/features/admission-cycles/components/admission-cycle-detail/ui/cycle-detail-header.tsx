'use client';

import {
  CheckCircle2,
  Clock,
  Edit3,
  GraduationCap,
  LoaderCircle,
  PlusCircle,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useRouter } from 'next/navigation';

import { BreadcrumbBack } from '@/components/ui/breadcrumb-back';
import { Button } from '@/components/ui/button';
import { SimpleTooltip } from '@/components/ui/tooltip';
import type { AdmissionCycleDetailVM } from '@/features/admission-cycles/components/admission-cycle-detail/hooks/use-admission-cycle-detail';
import { cn } from '@/lib/utils';

interface CycleDetailHeaderProps {
  vm: AdmissionCycleDetailVM;
}

interface ProposalStatusBadgeProps {
  className?: string;
  proposalDetail: AdmissionCycleDetailVM['proposalDetail'];
  proposalStatus: string;
}

function ProposalStatusBadge({
  className,
  proposalDetail,
  proposalStatus,
}: ProposalStatusBadgeProps) {
  if (proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS') {
    return (
      <span
        className={cn(
          'inline-flex h-8 items-center gap-1.5 rounded-full border border-amber-200/90 bg-amber-50 px-3 text-xs font-semibold text-amber-800 sm:h-9 sm:px-3.5',
          className,
        )}
      >
        <Clock className="size-3.5 text-amber-600" aria-hidden="true" />
        <span>Đã trình P. Đào tạo</span>
      </span>
    );
  }
  if (proposalStatus === 'SUBMITTED_TO_RECTOR') {
    return (
      <span
        className={cn(
          'inline-flex h-8 items-center gap-1.5 rounded-full border border-indigo-200/90 bg-indigo-50 px-3 text-xs font-semibold text-indigo-800 sm:h-9 sm:px-3.5 dark:border-indigo-800/70 dark:bg-indigo-950/50 dark:text-indigo-200',
          className,
        )}
      >
        <Clock className="size-3.5 text-indigo-600 dark:text-indigo-300" aria-hidden="true" />
        <span>Đã trình BGH</span>
      </span>
    );
  }
  if (proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN') {
    return (
      <span
        className={cn(
          'inline-flex h-8 items-center gap-1.5 rounded-full border border-purple-200/90 bg-purple-50 px-3 text-xs font-semibold text-purple-800 sm:h-9 sm:px-3.5 dark:border-purple-800/70 dark:bg-purple-950/50 dark:text-purple-200',
          className,
        )}
      >
        <Clock className="size-3.5 text-purple-600 dark:text-purple-300" aria-hidden="true" />
        <span>Chờ PĐT trả kết quả</span>
      </span>
    );
  }
  if (
    proposalStatus === 'APPROVED_BY_RECTOR' &&
    !proposalDetail?.proposal?.publishedAt &&
    proposalDetail?.proposal?.rectorDecisionNo
  ) {
    return (
      <span
        className={cn(
          'inline-flex h-8 items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 sm:h-9 sm:px-3.5',
          className,
        )}
      >
        <ShieldCheck className="size-3.5 text-emerald-600" aria-hidden="true" />
        <span>BGH đã duyệt ({proposalDetail.proposal.rectorDecisionNo})</span>
      </span>
    );
  }
  if (proposalDetail?.proposal?.publishedAt) {
    return (
      <span
        className={cn(
          'inline-flex h-8 items-center gap-1.5 rounded-full border border-emerald-200/90 bg-emerald-100 px-3 text-xs font-bold text-emerald-900 sm:h-9 sm:px-3.5',
          className,
        )}
      >
        <CheckCircle2 className="size-3.5 text-emerald-700" aria-hidden="true" />
        <span>Đã công bố trúng tuyển</span>
      </span>
    );
  }
  return null;
}

// Header trang chi tiết đợt xét duyệt theo chuẩn Google Workspace / Drive M3
export function CycleDetailHeader({ vm }: CycleDetailHeaderProps) {
  const router = useRouter();
  const {
    canDeleteCycle,
    canEditCycle,
    canManageCycle,
    cycle,
    editMutation,
    handleCancelEdit,
    handleOpenDeleteCycle,
    handleSaveEdit,
    hasUpdatePermission,
    isEditing,
    primaryClass,
    proposalDetail,
    proposalStatus,
    setIsEditing,
  } = vm;

  if (!cycle) {
    return null;
  }

  const isEnded = cycle.status === 'ENDED' || cycle.status === 'PUBLISHED';
  const mustEndBeforeDelete =
    cycle.status === 'IN_PROGRESS' && cycle.type !== 'PROMOTION' && cycle.type !== 'ADMISSION';
  const canDeleteNow = canDeleteCycle && (!mustEndBeforeDelete || hasUpdatePermission);
  const canCreateSupplementary =
    canManageCycle && isEnded && (cycle.type === 'PROMOTION' || cycle.type === 'COMPLETION');
  const deleteTitle = mustEndBeforeDelete ? 'Dừng và xóa đợt xét tuyển' : 'Xóa đợt xét tuyển';
  const hasProposalBadge =
    proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' ||
    proposalStatus === 'SUBMITTED_TO_RECTOR' ||
    proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN' ||
    (proposalStatus === 'APPROVED_BY_RECTOR' &&
      !proposalDetail?.proposal?.publishedAt &&
      Boolean(proposalDetail?.proposal?.rectorDecisionNo)) ||
    Boolean(proposalDetail?.proposal?.publishedAt);

  const editButtonLabel = canCreateSupplementary ? (
    <>
      <span className="sm:hidden">Sửa</span>
      <span className="hidden sm:inline">Chỉnh sửa</span>
    </>
  ) : (
    <>
      <span className="min-[360px]:hidden">Sửa</span>
      <span className="hidden min-[360px]:inline">Chỉnh sửa</span>
    </>
  );

  return (
    <div className="shrink-0 space-y-2 border-b border-slate-200/70 pb-3 sm:pb-3.5 dark:border-neutral-800">
      <div className="flex items-center justify-between gap-2 sm:gap-3">
        <BreadcrumbBack
          href="/dashboard/admission-cycles"
          parentLabel="Đợt xét tuyển"
          currentLabel={isEditing ? 'Chỉnh sửa' : cycle.name}
          currentClassName={
            isEditing ? undefined : 'font-bold text-slate-900 dark:text-neutral-100'
          }
          backLabel="Quay lại danh sách đợt xét tuyển"
        />

        {isEditing ? (
          <div key="edit-mode-actions" className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <Button
              type="button"
              variant="drive-outline"
              shape="pill"
              size="pill"
              disabled={editMutation.isPending}
              onClick={handleCancelEdit}
              className="px-3.5 sm:px-5"
            >
              Hủy
            </Button>
            <Button
              variant="drive-primary"
              shape="pill"
              size="pill"
              type="button"
              disabled={editMutation.isPending}
              onClick={() => {
                const formEl = document.getElementById(
                  'detail-cycle-form',
                ) as HTMLFormElement | null;
                if (formEl && !formEl.reportValidity()) {
                  return;
                }
                handleSaveEdit();
              }}
              className="px-4 shadow-xs sm:px-6"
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
            className="flex min-w-0 flex-wrap items-center justify-end gap-1.5 sm:gap-2.5"
          >
            {/* Huy hiệu trạng thái quy trình đề xuất trúng tuyển (desktop/tablet inline) */}
            <ProposalStatusBadge
              className="hidden sm:inline-flex"
              proposalDetail={proposalDetail}
              proposalStatus={proposalStatus}
            />

            {/* Các nút thao tác thiết yếu giữ chung 1 hàng với nút Back trên mobile */}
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
                className="gap-1 px-2.5 sm:gap-1.5 sm:px-5"
              >
                <GraduationCap className="size-4" aria-hidden="true" />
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
                className="gap-1 px-2.5 sm:gap-1.5 sm:px-5"
              >
                <PlusCircle className="size-4" aria-hidden="true" />
                <span className="sm:hidden">Bổ sung</span>
                <span className="hidden sm:inline">Tạo đợt xét bổ sung</span>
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
                  title="Chỉnh sửa thông tin đợt xét tuyển"
                  className="gap-1 px-2.5 sm:gap-1.5 sm:px-5"
                >
                  <Edit3 className="size-3.5 sm:size-4" aria-hidden="true" />
                  {editButtonLabel}
                </Button>
              ) : (
                <SimpleTooltip content="Không thể chỉnh sửa đợt đã kết thúc hoặc quá hạn">
                  <span className="inline-flex">
                    <Button
                      type="button"
                      variant="drive-outline"
                      shape="pill"
                      size="pill"
                      disabled
                      aria-label="Chỉnh sửa"
                      className="gap-1 px-2.5 sm:gap-1.5 sm:px-5"
                    >
                      <Edit3 className="size-3.5 sm:size-4" aria-hidden="true" />
                      {editButtonLabel}
                    </Button>
                  </span>
                </SimpleTooltip>
              ))}

            {canDeleteCycle &&
              (canDeleteNow ? (
                <Button
                  type="button"
                  variant="destructive"
                  shape="pill"
                  size="pill"
                  onClick={handleOpenDeleteCycle}
                  title={deleteTitle}
                  aria-label={deleteTitle}
                  className="w-9 px-0 sm:w-auto sm:px-5"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Xóa</span>
                </Button>
              ) : (
                <SimpleTooltip content="Bạn cần quyền cập nhật để dừng đợt trước khi xóa">
                  <span className="inline-flex">
                    <Button
                      type="button"
                      variant="destructive"
                      shape="pill"
                      size="pill"
                      disabled
                      aria-label="Xóa đợt xét tuyển"
                      className="w-9 px-0 sm:w-auto sm:px-5"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                      <span className="hidden sm:inline">Xóa</span>
                    </Button>
                  </span>
                </SimpleTooltip>
              ))}
          </div>
        )}
      </div>

      {/* Trên điện thoại, hiển thị badge trạng thái đề xuất ở hàng riêng để thanh nút luôn gọn 1 dòng */}
      {!isEditing && hasProposalBadge && (
        <div className="flex flex-wrap items-center gap-2 sm:hidden">
          <ProposalStatusBadge proposalDetail={proposalDetail} proposalStatus={proposalStatus} />
        </div>
      )}
    </div>
  );
}
