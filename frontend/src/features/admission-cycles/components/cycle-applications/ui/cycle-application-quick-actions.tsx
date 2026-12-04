'use client';

import {
  CheckCircle2,
  Eye,
  FileCheck,
  FileText,
  GraduationCap,
  LoaderCircle,
  Mail,
  PenTool,
  RotateCcw,
  UserPlus,
} from 'lucide-react';
import type { ReactNode } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';

interface CycleApplicationQuickActionsProps {
  app: any;
  canApprove: boolean;
  canConfirmApp: (app: any) => boolean;
  canOpenDetail: boolean;
  confirmActionLabel: string;
  hasUpdatePermission: boolean;
  isClassAssigned: boolean;
  isCycleEnded: boolean;
  isFinishing: boolean;
  isPaper: boolean;
  isPaperReceived: boolean;
  isReadyForClass: boolean;
  isReopening: boolean;
  isUnsubmitted: boolean;
  loadingDocId: string | null;
  onConfirmOutcome: (app: any) => void;
  onOpenDetail: () => void;
  onOpenLetter: (app: any) => void;
  onOpenPaperDialog: (studentCode: string) => void;
  onOpenPlan: (app: any) => void;
  onOpenRemindModal?: (app: any) => void;
  onQuickFinish?: (appId: string) => void;
  onQuickReopen?: (appId: string) => void;
  onReceiptConfirm: (app: any) => void;
  visible: boolean;
}

interface QuickActionItem {
  ariaLabel: string;
  disabled?: boolean;
  icon: ReactNode;
  key: string;
  onClick: () => void;
  tooltip: string;
}

/** Các nút thao tác nhanh hiện ra khi trỏ chuột vào dòng hồ sơ (tương ứng menu 3 chấm). */
export function CycleApplicationQuickActions({
  app,
  canApprove,
  canConfirmApp,
  canOpenDetail,
  confirmActionLabel,
  hasUpdatePermission,
  isClassAssigned,
  isCycleEnded,
  isFinishing,
  isPaper,
  isPaperReceived,
  isReadyForClass,
  isReopening,
  isUnsubmitted,
  loadingDocId,
  onConfirmOutcome,
  onOpenDetail,
  onOpenLetter,
  onOpenPaperDialog,
  onOpenPlan,
  onOpenRemindModal,
  onQuickFinish,
  onQuickReopen,
  onReceiptConfirm,
  visible,
}: CycleApplicationQuickActionsProps) {
  const studentLabel = app.studentName ? ` ${app.studentName}` : '';
  const actions: QuickActionItem[] = [];

  if (onOpenRemindModal && !isCycleEnded && isUnsubmitted) {
    actions.push({
      ariaLabel: `Gửi email nhắc nộp${studentLabel}`,
      icon: <Mail className="size-4 text-blue-600 dark:text-blue-400" />,
      key: 'remind',
      onClick: () => onOpenRemindModal(app),
      tooltip: 'Gửi email nhắc nộp',
    });
  }

  if (
    canApprove &&
    isReadyForClass &&
    (app.status === 'PENDING' || app.status === 'SUBMITTED') &&
    onQuickFinish
  ) {
    actions.push({
      ariaLabel: `Hoàn tất duyệt (Xong)${studentLabel}`,
      disabled: isFinishing,
      icon: isFinishing ? (
        <LoaderCircle className="size-4 animate-spin text-emerald-600" />
      ) : (
        <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
      ),
      key: 'quick-finish',
      onClick: () => onQuickFinish(app.id),
      tooltip: isFinishing ? 'Đang duyệt...' : 'Hoàn tất duyệt (Xong)',
    });
  }

  if (canApprove && app.status === 'APPROVED' && !isClassAssigned && onQuickReopen) {
    actions.push({
      ariaLabel: `Mở lại để chấm điểm lại${studentLabel}`,
      disabled: isReopening,
      icon: isReopening ? (
        <LoaderCircle className="size-4 animate-spin text-slate-500" />
      ) : (
        <RotateCcw className="size-4" />
      ),
      key: 'quick-reopen',
      onClick: () => onQuickReopen(app.id),
      tooltip: isReopening ? 'Đang mở lại...' : 'Mở lại để chấm điểm lại',
    });
  }

  if (canOpenDetail) {
    actions.push({
      ariaLabel: `Xem chi tiết hồ sơ${studentLabel}`,
      icon: <Eye className="size-4" />,
      key: 'detail',
      onClick: onOpenDetail,
      tooltip: 'Xem chi tiết hồ sơ',
    });
  }

  if (!isUnsubmitted) {
    const docLoading = loadingDocId === app.id;
    actions.push(
      {
        ariaLabel: `Xem đơn xét tuyển${studentLabel}`,
        disabled: docLoading,
        icon: <FileText className="text-accent size-4" />,
        key: 'letter',
        onClick: () => void onOpenLetter(app),
        tooltip: 'Xem đơn xét tuyển',
      },
      {
        ariaLabel: `Xem kế hoạch học tập${studentLabel}`,
        disabled: docLoading,
        icon: <GraduationCap className="size-4 text-emerald-600 dark:text-emerald-400" />,
        key: 'plan',
        onClick: () => void onOpenPlan(app),
        tooltip: 'Xem kế hoạch học tập',
      },
    );
  }

  if (canConfirmApp(app) && !isClassAssigned) {
    actions.push({
      ariaLabel: `${confirmActionLabel}${studentLabel}`,
      icon: <UserPlus className="size-4 text-emerald-600 dark:text-emerald-400" />,
      key: 'confirm-outcome',
      onClick: () => onConfirmOutcome(app),
      tooltip: confirmActionLabel,
    });
  }

  if (isPaper && !isPaperReceived && hasUpdatePermission) {
    actions.push({
      ariaLabel: `Xác nhận tiếp nhận đơn giấy${studentLabel}`,
      icon: <FileCheck className="size-4 text-amber-600 dark:text-amber-400" />,
      key: 'receipt',
      onClick: () => onReceiptConfirm(app),
      tooltip: 'Xác nhận tiếp nhận đơn giấy',
    });
  }

  if (app.requiresCriteriaResubmission && hasUpdatePermission) {
    actions.push({
      ariaLabel: `Cập nhật đơn giấy${studentLabel}`,
      icon: <PenTool className="size-4 text-orange-600 dark:text-orange-400" />,
      key: 'paper-update',
      onClick: () =>
        onOpenPaperDialog(app.studentCode && app.studentCode !== '—' ? app.studentCode : ''),
      tooltip: 'Cập nhật đơn giấy',
    });
  }

  if (actions.length === 0) {
    return null;
  }

  return (
    <div
      className={`flex items-center gap-0.5 transition-opacity duration-150 ${
        visible ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
      }`}
    >
      {actions.map((action) => (
        <SimpleTooltip key={action.key} content={action.tooltip}>
          <button
            type="button"
            disabled={action.disabled}
            onClick={(event) => {
              event.stopPropagation();
              action.onClick();
            }}
            aria-label={action.ariaLabel}
            className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 disabled:cursor-not-allowed disabled:opacity-45 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
          >
            {action.icon}
          </button>
        </SimpleTooltip>
      ))}
    </div>
  );
}
