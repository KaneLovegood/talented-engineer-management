'use client';

import {
  CheckCircle2,
  Copy,
  Eye,
  MoreVertical,
  PauseCircle,
  Pencil,
  RotateCcw,
  Share2,
  Trash2,
} from 'lucide-react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SimpleTooltip } from '@/components/ui/tooltip';
import {
  isVersionEditableInPlace,
  type ScoringRuleSet,
} from '@/features/scoring/types/scoring.types';

import { getRuleSetCardStatus, type RuleSetCardStatus } from './scoring-criteria-labels';

const STATUS_ACTION_META: Record<
  RuleSetCardStatus,
  {
    Icon: typeof PauseCircle;
    btnClass: string;
    label: string;
    menuIconClass: string;
    nextStatus: RuleSetCardStatus;
  }
> = {
  PUBLISHED: {
    Icon: PauseCircle,
    btnClass:
      'text-amber-600 hover:bg-amber-50 hover:text-amber-700 active:bg-amber-100 dark:text-amber-400 dark:hover:bg-amber-950/60',
    label: 'Dừng hoạt động phiên bản',
    menuIconClass: 'size-4 text-amber-600',
    nextStatus: 'INACTIVE',
  },
  DRAFT: {
    Icon: CheckCircle2,
    btnClass:
      'text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700 active:bg-emerald-100 dark:text-emerald-400 dark:hover:bg-emerald-950/60',
    label: 'Công bố phiên bản',
    menuIconClass: 'size-4 text-emerald-600',
    nextStatus: 'PUBLISHED',
  },
  EDITING_FOR_CYCLE: {
    Icon: CheckCircle2,
    btnClass:
      'text-amber-600 hover:bg-amber-50 hover:text-amber-700 active:bg-amber-100 dark:text-amber-400 dark:hover:bg-amber-950/60',
    label: 'Đang tạm khóa để sửa',
    menuIconClass: 'size-4 text-amber-600',
    nextStatus: 'PUBLISHED',
  },
  INACTIVE: {
    Icon: RotateCcw,
    btnClass:
      'text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700 active:bg-emerald-100 dark:text-emerald-400 dark:hover:bg-emerald-950/60',
    label: 'Kích hoạt lại phiên bản',
    menuIconClass: 'size-4 text-emerald-600',
    nextStatus: 'PUBLISHED',
  },
};

interface RuleSetRowActionsProps {
  canCreate?: boolean;
  canDeactivate: boolean;
  canDelete: boolean;
  canManage: boolean;
  isActionsVisible?: boolean;
  isDeleteVersionPending: boolean;
  isStatusChangePending: boolean;
  onCloneVersion: (ruleSet: ScoringRuleSet, versionId?: string) => void;
  onCopyRuleSet?: (ruleSet: ScoringRuleSet) => void;
  onDeleteVersion: (
    ruleSet: ScoringRuleSet,
    version: NonNullable<ScoringRuleSet['latestVersion']>,
  ) => void;
  onManage: (ruleSetId: string, versionId?: string) => void;
  onOpenChange?: (open: boolean) => void;
  onRequestStatusChange: (ruleSet: ScoringRuleSet, nextStatus: RuleSetCardStatus) => void;
  onShare?: (ruleSet: ScoringRuleSet) => void;
  onUnlockActiveEdit?: (
    ruleSet: ScoringRuleSet,
    version: NonNullable<ScoringRuleSet['latestVersion']>,
  ) => void;
  ruleSet: ScoringRuleSet;
  showQuickActions?: boolean;
}

export function RuleSetRowActions({
  canCreate = false,
  canDeactivate,
  canDelete,
  canManage,
  isActionsVisible = false,
  isDeleteVersionPending,
  isStatusChangePending,
  onCloneVersion,
  onCopyRuleSet,
  onDeleteVersion,
  onManage,
  onOpenChange,
  onRequestStatusChange,
  onShare,
  onUnlockActiveEdit,
  ruleSet,
  showQuickActions = true,
}: RuleSetRowActionsProps) {
  const latestVersion = ruleSet.latestVersion;
  const status = getRuleSetCardStatus(ruleSet);
  const canEditRuleSet = ruleSet.isManageable !== false && (canManage || ruleSet.isManageable);
  const canDeactivateRuleSet = canDeactivate && ruleSet.isManageable !== false;
  const canSwitchStatus = canDeactivateRuleSet && status !== 'EDITING_FOR_CYCLE';
  const canDeleteLatest =
    Boolean(latestVersion) && ruleSet.isManageable !== false && (canDelete || ruleSet.isManageable);
  const needsNewVersionToEdit =
    status === 'PUBLISHED' && !isVersionEditableInPlace(latestVersion ?? null);

  const handleEditClick = () => {
    if (needsNewVersionToEdit && latestVersion) {
      if (onUnlockActiveEdit) {
        onUnlockActiveEdit(ruleSet, latestVersion);
      } else {
        onCloneVersion(ruleSet, latestVersion.id);
      }
    } else {
      onManage(ruleSet.id, latestVersion?.id);
    }
  };

  const statusAction = STATUS_ACTION_META[status];
  const StatusIcon = statusAction.Icon;

  return (
    <div className="flex shrink-0 items-center gap-0.5">
      {showQuickActions && (
        <div
          className={`flex items-center gap-0.5 transition-opacity duration-150 ${
            isActionsVisible ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
          <SimpleTooltip content="Xem chi tiết">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onManage(ruleSet.id, latestVersion?.id);
              }}
              aria-label={`Xem chi tiết ${ruleSet.name}`}
              className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
            >
              <Eye className="size-4" aria-hidden="true" />
            </button>
          </SimpleTooltip>

          {onShare && (
            <SimpleTooltip content="Chia sẻ quyền truy cập">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onShare(ruleSet);
                }}
                aria-label={`Chia sẻ ${ruleSet.name}`}
                className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
              >
                <Share2 className="size-4" aria-hidden="true" />
              </button>
            </SimpleTooltip>
          )}

          {canEditRuleSet && (
            <SimpleTooltip content="Chỉnh sửa">
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  handleEditClick();
                }}
                aria-label={`Chỉnh sửa ${ruleSet.name}`}
                className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
              >
                <Pencil className="size-4" aria-hidden="true" />
              </button>
            </SimpleTooltip>
          )}

          {canSwitchStatus && (
            <SimpleTooltip content={statusAction.label}>
              <button
                type="button"
                disabled={isStatusChangePending}
                onClick={(event) => {
                  event.stopPropagation();
                  onRequestStatusChange(ruleSet, statusAction.nextStatus);
                }}
                aria-label={`${statusAction.label} ${ruleSet.name}`}
                className={`flex size-8 cursor-pointer items-center justify-center rounded-full transition-colors disabled:opacity-50 ${statusAction.btnClass}`}
              >
                <StatusIcon className="size-4" aria-hidden="true" />
              </button>
            </SimpleTooltip>
          )}

          {latestVersion && canDeleteLatest && (
            <SimpleTooltip content="Xóa vĩnh viễn">
              <button
                type="button"
                disabled={isDeleteVersionPending}
                onClick={(event) => {
                  event.stopPropagation();
                  onDeleteVersion(ruleSet, latestVersion);
                }}
                aria-label={`Xóa vĩnh viễn phiên bản ${latestVersion.versionNumber}`}
                className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-rose-100 hover:text-rose-600 active:bg-rose-200 disabled:opacity-50 dark:text-neutral-400 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </SimpleTooltip>
          )}
        </div>
      )}

      <DropdownMenu onOpenChange={onOpenChange}>
        <DropdownMenuTrigger
          aria-label={`Thao tác cho ${ruleSet.name}`}
          title="Thao tác"
          className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
        >
          <MoreVertical className="size-4" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent side="bottom" align="end">
          <DropdownMenuItem onClick={() => onManage(ruleSet.id, latestVersion?.id)}>
            <Eye className="size-4" aria-hidden="true" />
            Xem chi tiết
          </DropdownMenuItem>

          {onShare ? (
            <DropdownMenuItem onClick={() => onShare(ruleSet)}>
              <Share2 className="size-4" aria-hidden="true" />
              Chia sẻ
            </DropdownMenuItem>
          ) : null}

          {canEditRuleSet ? (
            <DropdownMenuItem onClick={handleEditClick}>
              <Pencil className="size-4" aria-hidden="true" />
              Chỉnh sửa
            </DropdownMenuItem>
          ) : null}

          {canEditRuleSet && needsNewVersionToEdit ? (
            <DropdownMenuItem onClick={() => onCloneVersion(ruleSet, latestVersion?.id)}>
              <Copy className="size-4" aria-hidden="true" />
              Tạo phiên bản mới
            </DropdownMenuItem>
          ) : null}

          {canCreate && onCopyRuleSet ? (
            <DropdownMenuItem onClick={() => onCopyRuleSet(ruleSet)}>
              <Copy className="size-4" aria-hidden="true" />
              Sao chép trọn bộ
            </DropdownMenuItem>
          ) : null}

          {canSwitchStatus ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                disabled={isStatusChangePending}
                onClick={() => onRequestStatusChange(ruleSet, statusAction.nextStatus)}
              >
                <StatusIcon className={statusAction.menuIconClass} aria-hidden="true" />
                {statusAction.label}
              </DropdownMenuItem>
            </>
          ) : null}

          {latestVersion && canDeleteLatest ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                destructive
                render={<button type="button" />}
                aria-label={`Xóa vĩnh viễn phiên bản ${latestVersion.versionNumber}`}
                disabled={isDeleteVersionPending}
                onClick={() => onDeleteVersion(ruleSet, latestVersion)}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Xóa vĩnh viễn
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
