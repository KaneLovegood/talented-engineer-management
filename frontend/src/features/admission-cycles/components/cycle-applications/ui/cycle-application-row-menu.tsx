'use client';

import {
  CheckCircle2,
  Eye,
  FileCheck,
  FileText,
  GraduationCap,
  LoaderCircle,
  Mail,
  MoreVertical,
  PenTool,
  RotateCcw,
  UserPlus,
} from 'lucide-react';
import { useRouter } from 'next/navigation';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface CycleApplicationRowMenuProps {
  app: any;
  canApprove: boolean;
  canConfirmApp: (app: any) => boolean;
  confirmActionLabel: string;
  detailHref: string;
  hasUpdatePermission: boolean;
  isClassAssigned: boolean;
  isCycleEnded: boolean;
  isFinishing: boolean;
  isOpen?: boolean;
  isPaper: boolean;
  isPaperReceived: boolean;
  isReadyForClass: boolean;
  isReopening: boolean;
  isUnsubmitted: boolean;
  loadingDocId: string | null;
  onConfirmOutcome: (app: any) => void;
  onOpenDetail?: () => void;
  onOpenLetter: (app: any) => void;
  onOpenChange?: (open: boolean) => void;
  onOpenPaperDialog: (studentCode: string) => void;
  onOpenPlan: (app: any) => void;
  onOpenRemindModal?: (app: any) => void;
  onQuickFinish?: (appId: string) => void;
  onQuickReopen?: (appId: string) => void;
  onReceiptConfirm: (app: any) => void;
}

/** Menu 3 chấm thao tác trên từng dòng hồ sơ xét tuyển (phong cách Google Drive). */
export function CycleApplicationRowMenu({
  app,
  canApprove,
  canConfirmApp,
  confirmActionLabel,
  detailHref,
  hasUpdatePermission,
  isClassAssigned,
  isCycleEnded,
  isFinishing,
  isOpen,
  isPaper,
  isPaperReceived,
  isReadyForClass,
  isReopening,
  isUnsubmitted,
  loadingDocId,
  onConfirmOutcome,
  onOpenChange,
  onOpenDetail,
  onOpenLetter,
  onOpenPaperDialog,
  onOpenPlan,
  onOpenRemindModal,
  onQuickFinish,
  onQuickReopen,
  onReceiptConfirm,
}: CycleApplicationRowMenuProps) {
  const router = useRouter();

  return (
    <DropdownMenu open={isOpen} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          if (isOpen) {
            (e.currentTarget as HTMLElement)?.blur();
          }
        }}
        title="Thao tác khác"
        aria-label={`Thao tác khác với hồ sơ ${app.studentName || ''}`}
        className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 data-[popup-open]:bg-slate-200/80 data-[state=open]:bg-slate-200/80 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white dark:data-[popup-open]:bg-neutral-700 dark:data-[state=open]:bg-neutral-700"
      >
        <MoreVertical className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="bottom"
        align="end"
        className="w-56 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-xl dark:border-neutral-700 dark:bg-[#1e1f20]"
      >
        {onOpenRemindModal && !isCycleEnded && isUnsubmitted && (
          <>
            <DropdownMenuItem
              onClick={() => onOpenRemindModal(app)}
              className="rounded-xl px-3 py-2 text-xs sm:text-sm"
            >
              <Mail className="size-3.5 text-blue-600" />
              <span>Gửi email nhắc nộp</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        {canApprove &&
          isReadyForClass &&
          (app.status === 'PENDING' || app.status === 'SUBMITTED') &&
          onQuickFinish && (
            <>
              <DropdownMenuItem
                disabled={isFinishing}
                onClick={() => onQuickFinish(app.id)}
                className="rounded-xl px-3 py-2 text-xs sm:text-sm"
              >
                {isFinishing ? (
                  <LoaderCircle className="size-3.5 animate-spin text-emerald-600" />
                ) : (
                  <CheckCircle2 className="size-3.5 text-emerald-600" />
                )}
                <span>{isFinishing ? 'Đang duyệt...' : 'Hoàn tất duyệt (Xong)'}</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          )}
        {canApprove && app.status === 'APPROVED' && !isClassAssigned && onQuickReopen && (
          <>
            <DropdownMenuItem
              disabled={isReopening}
              onClick={() => onQuickReopen(app.id)}
              className="rounded-xl px-3 py-2 text-xs sm:text-sm"
            >
              {isReopening ? (
                <LoaderCircle className="size-3.5 animate-spin text-slate-600" />
              ) : (
                <RotateCcw className="size-3.5 text-slate-600" />
              )}
              <span>{isReopening ? 'Đang mở lại...' : 'Mở lại để chấm điểm lại'}</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        {app.status !== 'DRAFT' && (
          <DropdownMenuItem
            onClick={() => {
              if (onOpenDetail) {
                onOpenDetail();
              } else {
                router.push(detailHref);
              }
            }}
            className="rounded-xl px-3 py-2 text-xs sm:text-sm"
          >
            <Eye className="text-accent size-3.5" />
            <span>Xem chi tiết hồ sơ</span>
          </DropdownMenuItem>
        )}
        {!isUnsubmitted && (
          <>
            <DropdownMenuItem
              disabled={loadingDocId === app.id}
              onClick={() => void onOpenLetter(app)}
              className="rounded-xl px-3 py-2 text-xs sm:text-sm"
            >
              <FileText className="text-accent size-3.5" />
              <span>Xem đơn xét tuyển</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={loadingDocId === app.id}
              onClick={() => void onOpenPlan(app)}
              className="rounded-xl px-3 py-2 text-xs sm:text-sm"
            >
              <GraduationCap className="size-3.5 text-emerald-600" />
              <span>Xem kế hoạch học tập</span>
            </DropdownMenuItem>
          </>
        )}

        {canConfirmApp(app) && !isClassAssigned && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => onConfirmOutcome(app)}
              className="rounded-xl px-3 py-2 text-xs sm:text-sm"
            >
              <UserPlus className="size-3.5 text-emerald-600" />
              <span>{confirmActionLabel}</span>
            </DropdownMenuItem>
          </>
        )}

        {isPaper && !isPaperReceived && hasUpdatePermission && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => onReceiptConfirm(app)}
              className="rounded-xl px-3 py-2 text-xs sm:text-sm"
            >
              <FileCheck className="size-3.5 text-amber-600" />
              <span>Xác nhận tiếp nhận đơn giấy</span>
            </DropdownMenuItem>
          </>
        )}

        {app.requiresCriteriaResubmission && hasUpdatePermission && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => {
                onOpenPaperDialog(
                  app.studentCode && app.studentCode !== '—' ? app.studentCode : '',
                );
              }}
              className="rounded-xl px-3 py-2 text-xs sm:text-sm"
            >
              <PenTool className="size-3.5 text-orange-600" />
              <span>Cập nhật đơn giấy</span>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
